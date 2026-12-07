"""User profile, avatar upload, watch history, and taste preferences router."""

from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from db.d1 import get_db
from env import get_env
from middleware.auth import require_auth
from models.auth import UserResponse
from models.common import SuccessResponse
from models.user import PreferencesUpdateRequest, ProfileUpdateRequest
from services.upload_service import get_presigned_upload_info
from utils.pagination import paginate

router = APIRouter()

_USER_PUBLIC_FIELDS = (
    "id, display_name, avatar_url, bio, country_code, preferred_lang, "
    "is_verified_filmmaker, created_at"
)
_USER_PRIVATE_FIELDS = (
    "id, email, display_name, avatar_url, bio, country_code, preferred_lang, "
    "sub_tier, sub_expires_at, is_verified_filmmaker, is_editor, is_admin, created_at"
)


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
    db = get_db(get_env(request))
    updates: List[str] = []
    params: List[Any] = []

    if payload.display_name is not None:
        updates.append("display_name = ?")
        params.append(payload.display_name.strip())
    if payload.bio is not None:
        updates.append("bio = ?")
        params.append(payload.bio.strip())
    if payload.country_code is not None:
        updates.append("country_code = ?")
        params.append(payload.country_code.upper())

    if updates:
        updates.append("updated_at = datetime('now')")
        params.append(user["id"])
        await db.run(
            f"UPDATE users SET {', '.join(updates)} WHERE id = ?",
            params,
        )

    updated = await db.first(
        f"SELECT {_USER_PRIVATE_FIELDS} FROM users WHERE id = ?",
        [user["id"]],
    )
    return UserResponse(**updated)


@router.post("/avatar")
async def get_avatar_upload_url(
    request: Request,
    filename: str = Query(..., min_length=1),
    user: Dict[str, Any] = Depends(require_auth),
):
    """Generate an R2 upload key/URL and persist the user's avatar metadata in D1."""
    env = get_env(request)
    upload_info = get_presigned_upload_info(env, "avatars", user["id"], filename)

    db = get_db(env)
    await db.run(
        "UPDATE users SET avatar_r2_key = ?, avatar_url = ?, updated_at = datetime('now') WHERE id = ?",
        [upload_info["r2_key"], upload_info["public_url"], user["id"]],
    )
    return upload_info


@router.put("/avatar/upload/{r2_key:path}", response_model=SuccessResponse)
async def upload_avatar_object(
    r2_key: str,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Store raw avatar bytes directly into the R2 STORAGE binding."""
    expected_prefix = f"avatars/{user['id']}/"
    if not r2_key.startswith(expected_prefix):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid avatar key")

    env = get_env(request)
    body = await request.body()
    if not body or len(body) > 5 * 1024 * 1024:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Avatar must be 1B - 5MB")

    storage = getattr(env, "STORAGE", None)
    if storage is not None:
        await storage.put(r2_key, body)

    return SuccessResponse(ok=True, message="Avatar uploaded", data={"r2_key": r2_key})


@router.get("/watch-history")
async def get_watch_history(
    request: Request,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    user: Dict[str, Any] = Depends(require_auth),
):
    """Return the authenticated user's watch history."""
    db = get_db(get_env(request))
    offset, lim = paginate(page, limit)
    res = await db.execute(
        "SELECT wh.film_id, wh.progress_seconds, wh.completed, wh.last_watched_at, "
        "f.title, f.slug, f.format, f.youtube_video_id, f.youtube_thumbnail "
        "FROM watch_history wh JOIN films f ON f.id = wh.film_id "
        "WHERE wh.user_id = ? ORDER BY wh.last_watched_at DESC LIMIT ? OFFSET ?",
        [user["id"], lim, offset],
    )
    return {"items": res.get("results", []), "page": page, "limit": lim}


@router.put("/preferences", response_model=SuccessResponse)
async def update_preferences(
    payload: PreferencesUpdateRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Update preferred language and genre/mood taste weights."""
    db = get_db(get_env(request))
    statements: List[Any] = []
    if payload.preferred_lang is not None:
        statements.append((
            "UPDATE users SET preferred_lang = ?, updated_at = datetime('now') WHERE id = ?",
            [payload.preferred_lang.lower(), user["id"]],
        ))
    if payload.genre_ids:
        statements.append(("DELETE FROM user_genre_preferences WHERE user_id = ?", [user["id"]]))
        for gid in payload.genre_ids:
            statements.append((
                "INSERT OR IGNORE INTO user_genre_preferences (user_id, genre_id, weight) VALUES (?, ?, 1.0)",
                [user["id"], gid],
            ))
    if payload.mood_ids:
        statements.append(("DELETE FROM user_mood_preferences WHERE user_id = ?", [user["id"]]))
        for mid in payload.mood_ids:
            statements.append((
                "INSERT OR IGNORE INTO user_mood_preferences (user_id, mood_id, weight) VALUES (?, ?, 1.0)",
                [user["id"], mid],
            ))
    if statements:
        await db.batch(statements)
    return SuccessResponse(ok=True, message="Preferences updated")


@router.get("/{id}/public")
async def get_public_profile(id: str, request: Request):
    """Return public profile information for a user by ID (no private fields)."""
    db = get_db(get_env(request))
    user = await db.first(
        f"SELECT {_USER_PUBLIC_FIELDS} FROM users WHERE id = ?",
        [id],
    )
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return user
