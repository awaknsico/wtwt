"""Filmmaker IP submissions router."""

from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from middleware.auth import require_auth
from models.submission import SubmissionCreateRequest, SubmissionResponse
from services.upload_service import get_presigned_upload_info

router = APIRouter()


@router.post("/", response_model=SubmissionResponse, status_code=status.HTTP_201_CREATED)
async def create_submission(
    payload: SubmissionCreateRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Submit a film with IP ownership/license attestation for editorial review."""
    # TODO: Extract YouTube video ID and insert into ip_submissions in D1
    raise HTTPException(status_code=status.HTTP_501_NOT_IMPLEMENTED, detail="Not implemented")


@router.get("/mine", response_model=List[SubmissionResponse])
async def list_my_submissions(
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """List IP submissions created by the authenticated user."""
    # TODO: Query ip_submissions where submitter_id = user['id']
    return []


@router.get("/{id}", response_model=SubmissionResponse)
async def get_submission(
    id: str,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Get details of a specific IP submission owned by the user."""
    # TODO: Query ip_submissions by id and verify submitter_id
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Submission not found")


@router.post("/{id}/proof")
async def get_proof_upload_url(
    id: str,
    request: Request,
    filename: str = Query(..., min_length=1),
    user: Dict[str, Any] = Depends(require_auth),
):
    """Generate an R2 presigned upload URL for IP proof documentation."""
    from env import get_env

    env = get_env(request)
    upload_info = get_presigned_upload_info(env, "proofs", user["id"], filename)
    # TODO: Verify submission ownership and store proof_document_r2 in D1
    return upload_info
