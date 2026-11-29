"""Community circles, memberships, posts, replies, and upvotes."""

from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from config import FREE_MAX_CIRCLES
from db.d1 import get_db
from middleware.auth import require_auth
from models.circle import (
    CircleCreateRequest,
    CircleResponse,
    PostCreateRequest,
    ReplyCreateRequest,
)
from models.common import SuccessResponse

router = APIRouter()


@router.get("/", response_model=List[CircleResponse])
async def list_circles(
    request: Request,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
):
    """List community circles."""
    # TODO: Query D1 `circles` table with pagination
    return []


@router.post("/", response_model=CircleResponse, status_code=status.HTTP_201_CREATED)
async def create_circle(
    payload: CircleCreateRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Create a new community circle."""
    # TODO: Insert circle and creator membership into D1
    raise HTTPException(status_code=status.HTTP_501_NOT_IMPLEMENTED, detail="Not implemented")


@router.get("/{slug}", response_model=CircleResponse)
async def get_circle(slug: str, request: Request):
    """Get circle details by slug."""
    # TODO: Fetch circle from D1 by slug
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Circle not found")


@router.post("/{id}/join", response_model=SuccessResponse)
async def join_circle(
    id: str,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Join a community circle, enforcing the free-tier max circle limit."""
    from env import get_env

    db = get_db(get_env(request))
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

    # TODO: Insert into circle_members and increment member_count in D1
    return SuccessResponse(ok=True, message="Joined circle")


@router.post("/{id}/leave", response_model=SuccessResponse)
async def leave_circle(
    id: str,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Leave a community circle."""
    # TODO: Delete from circle_members and decrement member_count in D1
    return SuccessResponse(ok=True, message="Left circle")


@router.get("/{id}/posts")
async def list_circle_posts(
    id: str,
    request: Request,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
):
    """List discussion posts in a circle."""
    # TODO: Query circle_posts in D1
    return {"items": [], "page": page, "limit": limit}


@router.post("/{id}/posts", status_code=status.HTTP_201_CREATED)
async def create_circle_post(
    id: str,
    payload: PostCreateRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Create a discussion post in a circle."""
    # TODO: Verify membership and insert into circle_posts
    return {"ok": True, "circle_id": id, "title": payload.title}


@router.get("/{id}/posts/{pid}")
async def get_circle_post(id: str, pid: str, request: Request):
    """Get a single circle post and its replies."""
    # TODO: Query circle_posts and post_replies in D1
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")


@router.post("/{id}/posts/{pid}/replies", status_code=status.HTTP_201_CREATED)
async def create_post_reply(
    id: str,
    pid: str,
    payload: ReplyCreateRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Reply to a circle discussion post."""
    # TODO: Insert into post_replies and increment reply_count
    return {"ok": True, "post_id": pid}


@router.post("/{id}/posts/{pid}/upvote", response_model=SuccessResponse)
async def upvote_post(
    id: str,
    pid: str,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Toggle upvote on a circle post."""
    # TODO: Insert/delete post_upvotes and update upvote_count
    return SuccessResponse(ok=True, message="Upvoted")


@router.post("/{id}/posts/{pid}/report", response_model=SuccessResponse)
async def report_post(
    id: str,
    pid: str,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Report a circle post for moderation."""
    # TODO: Insert into content_reports
    return SuccessResponse(ok=True, message="Report submitted")
