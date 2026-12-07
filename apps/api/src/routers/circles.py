"""Community circles, memberships, posts, replies, upvotes, and reports."""

import re
import uuid
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Body, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field

from config import FREE_MAX_CIRCLES
from db.d1 import get_db
from env import get_env
from middleware.auth import get_current_user, require_auth
from models.circle import (
    CircleCreateRequest,
    CircleResponse,
    PostCreateRequest,
    ReplyCreateRequest,
)
from models.common import SuccessResponse
from utils.pagination import paginate

router = APIRouter()


class ReportPostRequest(BaseModel):
    """Optional report reason payload."""

    reason: str = Field("other", regex="^(spam|harassment|hate_speech|copyright|nsfw|other)$")
    details: Optional[str] = Field(None, max_length=1000)


def _slugify(name: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:50] or "circle"
    return f"{base}-{uuid.uuid4().hex[:6]}"


@router.get("/", response_model=List[CircleResponse])
async def list_circles(
    request: Request,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
):
    """List community circles ordered by official status and member count."""
    db = get_db(get_env(request))
    offset, lim = paginate(page, limit)
    res = await db.execute(
        "SELECT * FROM circles ORDER BY is_official DESC, member_count DESC, created_at DESC LIMIT ? OFFSET ?",
        [lim, offset],
    )
    return [CircleResponse(**row) for row in res.get("results", [])]


@router.post("/", response_model=CircleResponse, status_code=status.HTTP_201_CREATED)
async def create_circle(
    payload: CircleCreateRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Create a new community circle and add the creator as its first member."""
    db = get_db(get_env(request))
    if user.get("sub_tier") == "free":
        count_row = await db.first(
            "SELECT COUNT(*) AS cnt FROM circle_members WHERE user_id = ?",
            [user["id"]],
        )
        if (int(count_row["cnt"]) if count_row else 0) >= FREE_MAX_CIRCLES:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Free tier is limited to {FREE_MAX_CIRCLES} circles",
            )

    circle_id = f"cir_{uuid.uuid4().hex[:12]}"
    slug = _slugify(payload.name)

    await db.batch([
        (
            "INSERT INTO circles (id, name, slug, description, theme_genre_id, member_count, created_by) "
            "VALUES (?, ?, ?, ?, ?, 1, ?)",
            [circle_id, payload.name, slug, payload.description, payload.theme_genre_id, user["id"]],
        ),
        (
            "INSERT INTO circle_members (circle_id, user_id, role) VALUES (?, ?, 'creator')",
            [circle_id, user["id"]],
        ),
    ])

    row = await db.first("SELECT * FROM circles WHERE id = ?", [circle_id])
    return CircleResponse(**row)


@router.get("/{slug_or_id}", response_model=CircleResponse)
async def get_circle(slug_or_id: str, request: Request):
    """Get circle details by slug or ID."""
    db = get_db(get_env(request))
    row = await db.first(
        "SELECT * FROM circles WHERE slug = ? OR id = ?",
        [slug_or_id, slug_or_id],
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Circle not found")
    return CircleResponse(**row)


@router.post("/{id}/join", response_model=SuccessResponse)
async def join_circle(
    id: str,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Join a community circle, enforcing the free-tier max circle limit."""
    db = get_db(get_env(request))
    circle = await db.first("SELECT id FROM circles WHERE id = ?", [id])
    if not circle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Circle not found")

    existing = await db.first(
        "SELECT 1 AS ok FROM circle_members WHERE circle_id = ? AND user_id = ?",
        [id, user["id"]],
    )
    if existing:
        return SuccessResponse(ok=True, message="Already a member")

    if user.get("sub_tier") == "free":
        count_row = await db.first(
            "SELECT COUNT(*) AS cnt FROM circle_members WHERE user_id = ?",
            [user["id"]],
        )
        current_count = int(count_row["cnt"]) if count_row else 0
        if current_count >= FREE_MAX_CIRCLES:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Free tier is limited to {FREE_MAX_CIRCLES} circles",
            )

    await db.batch([
        (
            "INSERT INTO circle_members (circle_id, user_id, role) VALUES (?, ?, 'member')",
            [id, user["id"]],
        ),
        (
            "UPDATE circles SET member_count = member_count + 1, updated_at = datetime('now') WHERE id = ?",
            [id],
        ),
    ])
    return SuccessResponse(ok=True, message="Joined circle")


@router.post("/{id}/leave", response_model=SuccessResponse)
async def leave_circle(
    id: str,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Leave a community circle."""
    db = get_db(get_env(request))
    existing = await db.first(
        "SELECT role FROM circle_members WHERE circle_id = ? AND user_id = ?",
        [id, user["id"]],
    )
    if not existing:
        return SuccessResponse(ok=True, message="Not a member")

    await db.batch([
        (
            "DELETE FROM circle_members WHERE circle_id = ? AND user_id = ?",
            [id, user["id"]],
        ),
        (
            "UPDATE circles SET member_count = MAX(0, member_count - 1), updated_at = datetime('now') WHERE id = ?",
            [id],
        ),
    ])
    return SuccessResponse(ok=True, message="Left circle")


@router.get("/{id}/posts")
async def list_circle_posts(
    id: str,
    request: Request,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
):
    """List approved discussion posts in a circle."""
    db = get_db(get_env(request))
    offset, lim = paginate(page, limit)
    res = await db.execute(
        "SELECT p.*, u.display_name AS author_name, u.avatar_url AS author_avatar "
        "FROM circle_posts p "
        "JOIN users u ON u.id = p.author_id "
        "WHERE p.circle_id = ? AND p.status = 'approved' "
        "ORDER BY p.created_at DESC LIMIT ? OFFSET ?",
        [id, lim, offset],
    )
    items = res.get("results", [])
    return {"items": items, "page": page, "limit": lim, "has_more": len(items) == lim}


@router.post("/{id}/posts", status_code=status.HTTP_201_CREATED)
async def create_circle_post(
    id: str,
    payload: PostCreateRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Create a discussion post in a circle (requires membership)."""
    db = get_db(get_env(request))
    circle = await db.first("SELECT id FROM circles WHERE id = ?", [id])
    if not circle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Circle not found")

    member = await db.first(
        "SELECT 1 AS ok FROM circle_members WHERE circle_id = ? AND user_id = ?",
        [id, user["id"]],
    )
    if not member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Join this circle before posting",
        )

    post_id = f"post_{uuid.uuid4().hex[:12]}"
    await db.run(
        "INSERT INTO circle_posts (id, circle_id, author_id, title, body, attached_film_id) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        [post_id, id, user["id"], payload.title, payload.body, payload.attached_film_id],
    )
    post = await db.first(
        "SELECT p.*, u.display_name AS author_name, u.avatar_url AS author_avatar "
        "FROM circle_posts p JOIN users u ON u.id = p.author_id WHERE p.id = ?",
        [post_id],
    )
    return post


@router.get("/{id}/posts/{pid}")
async def get_circle_post(id: str, pid: str, request: Request):
    """Get a single circle post and its approved replies."""
    db = get_db(get_env(request))
    post = await db.first(
        "SELECT p.*, u.display_name AS author_name, u.avatar_url AS author_avatar "
        "FROM circle_posts p JOIN users u ON u.id = p.author_id "
        "WHERE p.id = ? AND p.circle_id = ? AND p.status != 'removed'",
        [pid, id],
    )
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")

    replies_res = await db.execute(
        "SELECT r.*, u.display_name AS author_name, u.avatar_url AS author_avatar "
        "FROM post_replies r JOIN users u ON u.id = r.author_id "
        "WHERE r.post_id = ? AND r.status = 'approved' ORDER BY r.created_at ASC",
        [pid],
    )
    post["replies"] = replies_res.get("results", [])
    return post


@router.post("/{id}/posts/{pid}/replies", status_code=status.HTTP_201_CREATED)
async def create_post_reply(
    id: str,
    pid: str,
    payload: ReplyCreateRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Reply to a circle discussion post."""
    db = get_db(get_env(request))
    post = await db.first(
        "SELECT id FROM circle_posts WHERE id = ? AND circle_id = ? AND status != 'removed'",
        [pid, id],
    )
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")

    reply_id = f"rep_{uuid.uuid4().hex[:12]}"
    await db.batch([
        (
            "INSERT INTO post_replies (id, post_id, author_id, body) VALUES (?, ?, ?, ?)",
            [reply_id, pid, user["id"], payload.body],
        ),
        (
            "UPDATE circle_posts SET reply_count = reply_count + 1, updated_at = datetime('now') WHERE id = ?",
            [pid],
        ),
    ])
    reply = await db.first(
        "SELECT r.*, u.display_name AS author_name, u.avatar_url AS author_avatar "
        "FROM post_replies r JOIN users u ON u.id = r.author_id WHERE r.id = ?",
        [reply_id],
    )
    return reply


@router.post("/{id}/posts/{pid}/upvote", response_model=SuccessResponse)
async def upvote_post(
    id: str,
    pid: str,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Toggle upvote on a circle post."""
    db = get_db(get_env(request))
    post = await db.first(
        "SELECT id, upvote_count FROM circle_posts WHERE id = ? AND circle_id = ?",
        [pid, id],
    )
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")

    existing = await db.first(
        "SELECT 1 AS ok FROM post_upvotes WHERE post_id = ? AND user_id = ?",
        [pid, user["id"]],
    )
    if existing:
        await db.batch([
            ("DELETE FROM post_upvotes WHERE post_id = ? AND user_id = ?", [pid, user["id"]]),
            ("UPDATE circle_posts SET upvote_count = MAX(0, upvote_count - 1) WHERE id = ?", [pid]),
        ])
        has_upvoted = False
    else:
        await db.batch([
            ("INSERT INTO post_upvotes (post_id, user_id) VALUES (?, ?)", [pid, user["id"]]),
            ("UPDATE circle_posts SET upvote_count = upvote_count + 1 WHERE id = ?", [pid]),
        ])
        has_upvoted = True

    updated = await db.first("SELECT upvote_count FROM circle_posts WHERE id = ?", [pid])
    count = int(updated["upvote_count"]) if updated else 0
    return SuccessResponse(
        ok=True,
        message="Upvote updated",
        data={"upvote_count": count, "has_upvoted": has_upvoted},
    )


@router.post("/{id}/posts/{pid}/report", response_model=SuccessResponse)
async def report_post(
    id: str,
    pid: str,
    request: Request,
    payload: Optional[ReportPostRequest] = Body(default=None),
    user: Dict[str, Any] = Depends(require_auth),
):
    """Report a circle post for moderation."""
    db = get_db(get_env(request))
    post = await db.first(
        "SELECT id FROM circle_posts WHERE id = ? AND circle_id = ?",
        [pid, id],
    )
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")

    reason = payload.reason if payload else "other"
    details = payload.details if payload else None
    report_id = f"rpt_{uuid.uuid4().hex[:12]}"
    await db.run(
        "INSERT INTO content_reports (id, reporter_id, target_type, target_id, reason, details) "
        "VALUES (?, ?, 'post', ?, ?, ?)",
        [report_id, user["id"], pid, reason, details],
    )
    return SuccessResponse(ok=True, message="Report submitted", data={"report_id": report_id})
