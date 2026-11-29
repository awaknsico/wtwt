"""JWT authentication and role-based access dependencies."""

from typing import Any, Dict, Optional

from fastapi import Depends, HTTPException, Request, status

from config import ACCESS_COOKIE_NAME, get_secret
from db.d1 import get_db
from env import get_env
from utils.jwt import JWTError, decode_token


async def get_current_user(request: Request) -> Optional[Dict[str, Any]]:
    """Extract JWT from HttpOnly cookie, validate it, and fetch the user row from D1."""
    worker_env = get_env(request)
    token = request.cookies.get(ACCESS_COOKIE_NAME)
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:].strip()

    if not token or worker_env is None:
        return None

    secret = get_secret(worker_env, "JWT_SECRET", "dev-secret-change-me")
    try:
        payload = decode_token(token, secret)
    except JWTError:
        return None

    if payload.get("type") != "access":
        return None

    user_id = payload.get("sub")
    if not user_id:
        return None

    db = get_db(worker_env)
    user = await db.first(
        "SELECT id, email, display_name, avatar_url, bio, country_code, preferred_lang, "
        "sub_tier, sub_expires_at, is_verified_filmmaker, is_editor, is_admin, created_at "
        "FROM users WHERE id = ?",
        [user_id],
    )
    return user


async def require_auth(request: Request) -> Dict[str, Any]:
    """FastAPI dependency that enforces an authenticated user."""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )
    return user


async def require_premium(user: Dict[str, Any] = Depends(require_auth)) -> Dict[str, Any]:
    """FastAPI dependency requiring an active premium or filmmaker subscription tier."""
    if user.get("sub_tier") not in ("premium", "filmmaker"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Premium or Filmmaker subscription required",
        )
    return user


async def require_filmmaker(user: Dict[str, Any] = Depends(require_auth)) -> Dict[str, Any]:
    """FastAPI dependency requiring the filmmaker subscription tier."""
    if user.get("sub_tier") != "filmmaker":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Filmmaker subscription required",
        )
    return user


async def require_editor(user: Dict[str, Any] = Depends(require_auth)) -> Dict[str, Any]:
    """FastAPI dependency requiring editor or admin privileges."""
    if not (user.get("is_editor") or user.get("is_admin")):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Editor or admin privileges required",
        )
    return user
