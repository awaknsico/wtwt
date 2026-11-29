"""YouTube Data API v3 proxy actions (like, comment, quota status)."""

from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field

from config import YOUTUBE_DAILY_QUOTA_LIMIT
from env import get_env
from middleware.auth import require_auth
from models.common import SuccessResponse
from services.youtube_service import YouTubeService

router = APIRouter()


class YouTubeCommentRequest(BaseModel):
    """Comment text payload for YouTube commentThread creation."""

    text: str = Field(..., min_length=1, max_length=2000)


@router.post("/like/{video_id}", response_model=SuccessResponse)
async def like_youtube_video(
    video_id: str,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Like a YouTube video on behalf of the user using their stored Google OAuth token."""
    # TODO: Fetch user's Google/YouTube OAuth access_token from D1 and call YouTubeService.like_video
    yt = YouTubeService(get_env(request))
    allowed = await yt.check_and_increment_quota(0)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="YouTube API daily quota exceeded",
        )
    return SuccessResponse(ok=True, message=f"Queued like for {video_id}")


@router.post("/comment/{video_id}", response_model=SuccessResponse)
async def comment_on_youtube_video(
    video_id: str,
    payload: YouTubeCommentRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Post a comment on a YouTube video using the user's Google OAuth token."""
    # TODO: Fetch user's Google/YouTube OAuth access_token from D1 and call YouTubeService.post_comment
    return SuccessResponse(ok=True, message=f"Comment submitted for {video_id}")


@router.get("/quota")
async def get_youtube_quota(
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Return today's YouTube Data API quota usage and remaining units."""
    yt = YouTubeService(get_env(request))
    used = await yt.get_quota_used()
    return {
        "used": used,
        "limit": YOUTUBE_DAILY_QUOTA_LIMIT,
        "remaining": max(0, YOUTUBE_DAILY_QUOTA_LIMIT - used),
    }
