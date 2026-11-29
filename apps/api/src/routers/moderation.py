"""Editorial moderation, curation queue, DMCA claims, and audit log endpoints."""

import json
import uuid
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field

from db.d1 import get_db
from env import get_env
from middleware.access import verify_cloudflare_access
from middleware.auth import require_editor
from models.common import SuccessResponse
from models.submission import ReviewActionRequest
from services.moderation_service import create_dmca_claim, log_editor_action
from utils.pagination import paginate

router = APIRouter()


class DMCAClaimCreateRequest(BaseModel):
    """Public DMCA takedown claim payload."""

    claimant_name: str = Field(..., min_length=2, max_length=200)
    claimant_email: str = Field(..., min_length=5, max_length=254)
    description: str = Field(..., min_length=10, max_length=4000)
    film_id: Optional[str] = None
    submission_id: Optional[str] = None


class DMCAUpdateRequest(BaseModel):
    """Admin update on a DMCA claim."""

    status: str = Field(
        ...,
        regex="^(received|reviewing|upheld|rejected|counter_notice)$",
    )


class ReportUpdateRequest(BaseModel):
    """Admin/editor update on a content report."""

    status: str = Field(
        ...,
        regex="^(pending|reviewing|resolved|dismissed)$",
    )
    action_taken: Optional[str] = Field(None, max_length=500)


@router.get("/submissions")
async def list_pending_submissions(
    request: Request,
    status_filter: str = Query("pending", alias="status"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    _access: Dict[str, Any] = Depends(verify_cloudflare_access),
    _editor: Dict[str, Any] = Depends(require_editor),
) -> Dict[str, Any]:
    """List IP submissions in the editorial curation queue."""
    db = get_db(get_env(request))
    offset, lim = paginate(page, limit)
    res = await db.execute(
        "SELECT s.*, u.display_name AS submitter_name, u.email AS submitter_email "
        "FROM ip_submissions s "
        "JOIN users u ON u.id = s.submitter_id "
        "WHERE s.status = ? "
        "ORDER BY s.created_at ASC LIMIT ? OFFSET ?",
        [status_filter, lim, offset],
    )
    return {"items": res.get("results", []), "page": page, "limit": lim}


@router.put("/submissions/{submission_id}/review", response_model=SuccessResponse)
async def start_submission_review(
    submission_id: str,
    request: Request,
    _access: Dict[str, Any] = Depends(verify_cloudflare_access),
    editor: Dict[str, Any] = Depends(require_editor),
) -> SuccessResponse:
    """Mark an IP submission as in_review and record an editor audit entry."""
    db = get_db(get_env(request))
    existing = await db.first(
        "SELECT id, status FROM ip_submissions WHERE id = ?",
        [submission_id],
    )
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Submission not found",
        )

    await db.run(
        "UPDATE ip_submissions SET status = 'in_review', reviewer_id = ?, "
        "updated_at = datetime('now') WHERE id = ?",
        [editor["id"], submission_id],
    )
    await log_editor_action(
        db,
        editor_id=editor["id"],
        action="start_review",
        target_type="submission",
        target_id=submission_id,
        ip_address=request.headers.get("CF-Connecting-IP"),
    )
    return SuccessResponse(message="Submission marked in_review")


@router.post("/submissions/{submission_id}/approve", response_model=SuccessResponse)
async def approve_submission(
    submission_id: str,
    payload: ReviewActionRequest,
    request: Request,
    _access: Dict[str, Any] = Depends(verify_cloudflare_access),
    editor: Dict[str, Any] = Depends(require_editor),
) -> SuccessResponse:
    """Approve an IP submission and promote it into the published film catalog."""
    db = get_db(get_env(request))
    sub = await db.first(
        "SELECT * FROM ip_submissions WHERE id = ?",
        [submission_id],
    )
    if not sub:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Submission not found",
        )
    if sub.get("status") == "approved" and sub.get("promoted_film_id"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Submission already approved",
        )

    film_id = str(uuid.uuid4())
    slug_base = "-".join(sub["title"].lower().split())[:60]
    slug = f"{slug_base}-{film_id[:8]}"
    provenance = (
        "creative_commons"
        if sub["ip_type"] == "creative_commons"
        else "public_domain"
        if sub["ip_type"] == "public_domain_curator"
        else "licensed"
        if sub["ip_type"] == "exclusive_license"
        else "uploader_claimed"
    )

    await db.batch([
        (
            "INSERT INTO films (id, title, slug, description, format, provenance, "
            "youtube_video_id, is_published, published_at, submitted_by, approved_by) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, 1, datetime('now'), ?, ?)",
            [
                film_id,
                sub["title"],
                slug,
                sub.get("description") or "",
                sub["format"],
                provenance,
                sub.get("youtube_video_id"),
                sub["submitter_id"],
                editor["id"],
            ],
        ),
        (
            "UPDATE ip_submissions SET status = 'approved', reviewer_id = ?, "
            "reviewer_notes = ?, reviewed_at = datetime('now'), promoted_film_id = ?, "
            "updated_at = datetime('now') WHERE id = ?",
            [editor["id"], payload.notes, film_id, submission_id],
        ),
    ])

    await log_editor_action(
        db,
        editor_id=editor["id"],
        action="approve",
        target_type="submission",
        target_id=submission_id,
        details=json.dumps({"promoted_film_id": film_id, "notes": payload.notes}),
        ip_address=request.headers.get("CF-Connecting-IP"),
    )
    return SuccessResponse(
        message="Submission approved and published",
        data={"film_id": film_id, "slug": slug},
    )


@router.post("/submissions/{submission_id}/reject", response_model=SuccessResponse)
async def reject_submission(
    submission_id: str,
    payload: ReviewActionRequest,
    request: Request,
    _access: Dict[str, Any] = Depends(verify_cloudflare_access),
    editor: Dict[str, Any] = Depends(require_editor),
) -> SuccessResponse:
    """Reject an IP submission with reviewer notes."""
    db = get_db(get_env(request))
    existing = await db.first(
        "SELECT id FROM ip_submissions WHERE id = ?",
        [submission_id],
    )
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Submission not found",
        )

    await db.run(
        "UPDATE ip_submissions SET status = 'rejected', reviewer_id = ?, "
        "reviewer_notes = ?, reviewed_at = datetime('now'), updated_at = datetime('now') "
        "WHERE id = ?",
        [editor["id"], payload.notes, submission_id],
    )
    await log_editor_action(
        db,
        editor_id=editor["id"],
        action="reject",
        target_type="submission",
        target_id=submission_id,
        details=json.dumps({"notes": payload.notes}),
        ip_address=request.headers.get("CF-Connecting-IP"),
    )
    return SuccessResponse(message="Submission rejected")


@router.post("/dmca/claims", response_model=SuccessResponse, status_code=status.HTTP_201_CREATED)
async def submit_dmca_claim(
    payload: DMCAClaimCreateRequest,
    request: Request,
) -> SuccessResponse:
    """Public endpoint to file a DMCA takedown claim (no auth required)."""
    if not payload.film_id and not payload.submission_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Either film_id or submission_id must be provided",
        )

    db = get_db(get_env(request))
    claim_id = await create_dmca_claim(
        db,
        claimant_name=payload.claimant_name,
        claimant_email=payload.claimant_email,
        description=payload.description,
        film_id=payload.film_id,
        submission_id=payload.submission_id,
    )
    return SuccessResponse(
        message="DMCA claim received",
        data={"claim_id": claim_id},
    )


@router.get("/dmca")
async def list_dmca_claims(
    request: Request,
    status_filter: str = Query("received", alias="status"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    _access: Dict[str, Any] = Depends(verify_cloudflare_access),
    _editor: Dict[str, Any] = Depends(require_editor),
) -> Dict[str, Any]:
    """List DMCA claims for editorial/admin review."""
    db = get_db(get_env(request))
    offset, lim = paginate(page, limit)
    res = await db.execute(
        "SELECT * FROM dmca_claims WHERE status = ? ORDER BY created_at ASC LIMIT ? OFFSET ?",
        [status_filter, lim, offset],
    )
    return {"items": res.get("results", []), "page": page, "limit": lim}


@router.put("/dmca/{claim_id}", response_model=SuccessResponse)
async def update_dmca_claim(
    claim_id: str,
    payload: DMCAUpdateRequest,
    request: Request,
    _access: Dict[str, Any] = Depends(verify_cloudflare_access),
    editor: Dict[str, Any] = Depends(require_editor),
) -> SuccessResponse:
    """Update a DMCA claim status; if upheld, unpublish the targeted film."""
    db = get_db(get_env(request))
    claim = await db.first("SELECT * FROM dmca_claims WHERE id = ?", [claim_id])
    if not claim:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="DMCA claim not found",
        )

    statements = [
        (
            "UPDATE dmca_claims SET status = ?, reviewer_id = ?, "
            "resolved_at = datetime('now'), updated_at = datetime('now') WHERE id = ?",
            [payload.status, editor["id"], claim_id],
        )
    ]
    if payload.status == "upheld":
        if claim.get("film_id"):
            statements.append(
                (
                    "UPDATE films SET is_published = 0, updated_at = datetime('now') WHERE id = ?",
                    [claim["film_id"]],
                )
            )
        if claim.get("submission_id"):
            statements.append(
                (
                    "UPDATE ip_submissions SET status = 'dmca_removed', "
                    "updated_at = datetime('now') WHERE id = ?",
                    [claim["submission_id"]],
                )
            )

    await db.batch(statements)
    await log_editor_action(
        db,
        editor_id=editor["id"],
        action=f"dmca_{payload.status}",
        target_type="dmca_claim",
        target_id=claim_id,
        details=json.dumps({"film_id": claim.get("film_id")}),
        ip_address=request.headers.get("CF-Connecting-IP"),
    )
    return SuccessResponse(message=f"DMCA claim updated to {payload.status}")


@router.get("/reports")
async def list_content_reports(
    request: Request,
    status_filter: str = Query("pending", alias="status"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    _access: Dict[str, Any] = Depends(verify_cloudflare_access),
    _editor: Dict[str, Any] = Depends(require_editor),
) -> Dict[str, Any]:
    """List community content reports for moderation."""
    db = get_db(get_env(request))
    offset, lim = paginate(page, limit)
    res = await db.execute(
        "SELECT * FROM content_reports WHERE status = ? ORDER BY created_at ASC LIMIT ? OFFSET ?",
        [status_filter, lim, offset],
    )
    return {"items": res.get("results", []), "page": page, "limit": lim}


@router.put("/reports/{report_id}", response_model=SuccessResponse)
async def update_content_report(
    report_id: str,
    payload: ReportUpdateRequest,
    request: Request,
    _access: Dict[str, Any] = Depends(verify_cloudflare_access),
    editor: Dict[str, Any] = Depends(require_editor),
) -> SuccessResponse:
    """Resolve or dismiss a content report."""
    db = get_db(get_env(request))
    existing = await db.first("SELECT id FROM content_reports WHERE id = ?", [report_id])
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Report not found",
        )

    await db.run(
        "UPDATE content_reports SET status = ?, reviewer_id = ?, action_taken = ?, "
        "resolved_at = datetime('now') WHERE id = ?",
        [payload.status, editor["id"], payload.action_taken, report_id],
    )
    await log_editor_action(
        db,
        editor_id=editor["id"],
        action=f"report_{payload.status}",
        target_type="content_report",
        target_id=report_id,
        details=json.dumps({"action_taken": payload.action_taken}),
        ip_address=request.headers.get("CF-Connecting-IP"),
    )
    return SuccessResponse(message="Report updated")


@router.get("/audit-log")
async def get_audit_log(
    request: Request,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=100),
    _access: Dict[str, Any] = Depends(verify_cloudflare_access),
    _editor: Dict[str, Any] = Depends(require_editor),
) -> Dict[str, Any]:
    """List editor/admin audit log entries."""
    db = get_db(get_env(request))
    offset, lim = paginate(page, limit)
    res = await db.execute(
        "SELECT e.*, u.display_name AS editor_name "
        "FROM editor_sessions e "
        "JOIN users u ON u.id = e.editor_id "
        "ORDER BY e.created_at DESC LIMIT ? OFFSET ?",
        [lim, offset],
    )
    return {"items": res.get("results", []), "page": page, "limit": lim}
