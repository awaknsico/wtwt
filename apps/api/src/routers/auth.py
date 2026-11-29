"""Authentication router: register, login, Google OAuth, token refresh, logout, and me."""

import hashlib
from typing import Dict

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from fastapi.responses import RedirectResponse

from config import (
    ACCESS_COOKIE_NAME,
    ACCESS_TOKEN_EXPIRE_MINUTES,
    REFRESH_COOKIE_NAME,
    REFRESH_TOKEN_EXPIRE_DAYS,
    get_secret,
)
from db.d1 import get_db
from env import get_env
from middleware.auth import require_auth
from models.auth import LoginRequest, RegisterRequest, TokenResponse, UserResponse
from models.common import SuccessResponse
from services.auth_service import (
    authenticate_user,
    build_google_oauth_url,
    exchange_google_code,
    issue_token_pair,
    register_user,
    upsert_google_user,
)
from utils.jwt import JWTError, decode_token

router = APIRouter()


def _set_auth_cookies(response: Response, access_token: str, refresh_token: str) -> None:
    """Attach HttpOnly access and refresh JWT cookies to the response."""
    response.set_cookie(
        key=ACCESS_COOKIE_NAME,
        value=access_token,
        httponly=True,
        secure=True,
        samesite="lax",
        max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        secure=True,
        samesite="lax",
        max_age=REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        path="/api/auth",
    )


def _clear_auth_cookies(response: Response) -> None:
    """Clear HttpOnly authentication cookies."""
    response.delete_cookie(key=ACCESS_COOKIE_NAME, path="/")
    response.delete_cookie(key=REFRESH_COOKIE_NAME, path="/api/auth")


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest, request: Request, response: Response):
    """Register a new user account with email and password."""
    env = get_env(request)
    db = get_db(env)
    try:
        user, access_token, refresh_token = await register_user(
            db,
            env,
            payload.email,
            payload.password,
            payload.display_name,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc

    _set_auth_cookies(response, access_token, refresh_token)
    return TokenResponse(access_token=access_token, user=UserResponse(**user))


@router.post("/login", response_model=TokenResponse)
async def login(payload: LoginRequest, request: Request, response: Response):
    """Authenticate an existing user with email and password."""
    env = get_env(request)
    db = get_db(env)
    result = await authenticate_user(db, env, payload.email, payload.password)
    if not result:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    user, access_token, refresh_token = result
    _set_auth_cookies(response, access_token, refresh_token)
    return TokenResponse(access_token=access_token, user=UserResponse(**user))


@router.get("/google")
async def google_login(request: Request, state: str = Query("")):
    """Redirect the user to the Google OAuth 2.0 consent screen."""
    env = get_env(request)
    url = build_google_oauth_url(env, state=state)
    return RedirectResponse(url=url, status_code=status.HTTP_302_FOUND)


@router.get("/google/callback", response_model=TokenResponse)
async def google_callback(
    request: Request,
    response: Response,
    code: str = Query(...),
):
    """Handle Google OAuth callback, exchange code for tokens, and sign in the user."""
    env = get_env(request)
    db = get_db(env)
    try:
        oauth_data = await exchange_google_code(env, code)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to exchange Google authorization code",
        ) from exc

    user, access_token, refresh_token = await upsert_google_user(db, env, oauth_data)
    _set_auth_cookies(response, access_token, refresh_token)
    return TokenResponse(access_token=access_token, user=UserResponse(**user))


@router.post("/refresh", response_model=TokenResponse)
async def refresh_session(request: Request, response: Response):
    """Rotate refresh token and issue a new access/refresh token pair."""
    env = get_env(request)
    refresh_token = request.cookies.get(REFRESH_COOKIE_NAME)
    if not refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing refresh token",
        )

    secret = get_secret(env, "JWT_SECRET", "dev-secret-change-me")
    try:
        payload = decode_token(refresh_token, secret)
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        ) from exc

    if payload.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token type",
        )

    user_id = payload.get("sub")
    token_hash = hashlib.sha256(refresh_token.encode("utf-8")).hexdigest()
    db = get_db(env)

    stored = await db.first(
        "SELECT id FROM refresh_tokens WHERE token_hash = ? AND expires_at > datetime('now')",
        [token_hash],
    )
    if not stored:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token revoked or expired",
        )

    await db.run("DELETE FROM refresh_tokens WHERE id = ?", [stored["id"]])
    user = await db.first(
        "SELECT id, email, display_name, avatar_url, bio, country_code, preferred_lang, "
        "sub_tier, sub_expires_at, is_verified_filmmaker, is_editor, is_admin, created_at "
        "FROM users WHERE id = ?",
        [user_id],
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    new_access, new_refresh = await issue_token_pair(db, env, user_id)
    _set_auth_cookies(response, new_access, new_refresh)
    return TokenResponse(access_token=new_access, user=UserResponse(**user))


@router.post("/logout", response_model=SuccessResponse)
async def logout(request: Request, response: Response):
    """Revoke the current refresh token in D1 and clear auth cookies."""
    env = get_env(request)
    refresh_token = request.cookies.get(REFRESH_COOKIE_NAME)
    if refresh_token and env is not None:
        token_hash = hashlib.sha256(refresh_token.encode("utf-8")).hexdigest()
        db = get_db(env)
        await db.run("DELETE FROM refresh_tokens WHERE token_hash = ?", [token_hash])

    _clear_auth_cookies(response)
    return SuccessResponse(ok=True, message="Logged out")


@router.get("/me", response_model=UserResponse)
async def get_me(user: Dict = Depends(require_auth)):
    """Return the currently authenticated user's profile."""
    return UserResponse(**user)
