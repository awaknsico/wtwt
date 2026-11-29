"""User profile, avatar upload, watch history, and taste preferences router."""

from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from middleware.auth import require_auth
from models.auth import UserResponse
from models.common import SuccessResponse
from models.user import PreferencesUpdateRequest, ProfileUpdateRequest
from services.upload_service import get_presigned_upload_info

router = APIRouter()


@router.get("/profile", response_model=UserResponse)
async def get_own_profile(user: Dict[str, Any] = Depends(require_auth)):
    """Return the authenticated user's full profile."""
    return UserResponse(**user)


@router.put("/profile", response_model=UserResponse)
async def update_own_profile(
    payload: ProfileUpdateRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Update the authenticated user's display name, bio, or country code."""
    # TODO: Update users row in D1 and return updated UserResponse
    return UserResponse(**user)


@router.post("/avatar")
async def get_avatar_upload_url(
    request: Request,
    filename: str = Query(..., min_length=1),
    user: Dict[str, Any] = Depends(require_auth),
):
    """Generate an R2 presigned upload URL for the user's avatar image."""
    from env import get_env

    env = get_env(request)
    upload_info = get_presigned_upload_info(env, "avatars", user["id"], filename)
    # TODO: Update users.avatar_r2_key and users.avatar_url in D1
    return upload_info


@router.get("/watch-history")
async def get_watch_history(
    request: Request,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    user: Dict[str, Any] = Depends(require_auth),
):
    """Return the authenticated user's watch history."""
    # TODO: Query watch_history joined with films in D1
    return {"items": [], "page": page, "limit": limit}


@router.put("/preferences", response_model=SuccessResponse)
async def update_preferences(
    payload: PreferencesUpdateRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Update preferred language and genre/mood taste weights."""
    # TODO: Update users.preferred_lang, user_genre_preferences, user_mood_preferences in D1
    return SuccessResponse(ok=True, message="Preferences updated")


@router.get("/{id}/public")
async def get_public_profile(id: str, request: Request):
    """Return public profile information for a user by ID."""
    # TODO: Query public fields from users table in D1
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
