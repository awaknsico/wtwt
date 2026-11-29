"""Authentication, password login, registration, and Google OAuth service."""

import hashlib
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional, Tuple
from urllib.parse import urlencode

import httpx

from config import ACCESS_TOKEN_EXPIRE_MINUTES, REFRESH_TOKEN_EXPIRE_DAYS, get_secret
from db.d1 import D1Client
from utils.crypto import hash_password, verify_password
from utils.jwt import create_access_token, create_refresh_token

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo"


def _hash_refresh_token(token: str) -> str:
    """Hash a refresh token with SHA-256 before storing in D1."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def build_google_oauth_url(env: Any, state: str = "") -> str:
    """Build the Google OAuth 2.0 consent screen redirect URL."""
    client_id = get_secret(env, "GOOGLE_CLIENT_ID", "")
    redirect_uri = get_secret(
        env,
        "GOOGLE_REDIRECT_URI",
        "https://wtwt.ng/api/auth/google/callback",
    )
    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": "openid email profile https://www.googleapis.com/auth/youtube.force-ssl",
        "access_type": "offline",
        "prompt": "consent",
    }
    if state:
        params["state"] = state
    return f"{GOOGLE_AUTH_URL}?{urlencode(params)}"


async def exchange_google_code(env: Any, code: str) -> Dict[str, Any]:
    """Exchange an authorization code for Google OAuth tokens and user info."""
    client_id = get_secret(env, "GOOGLE_CLIENT_ID", "")
    client_secret = get_secret(env, "GOOGLE_CLIENT_SECRET", "")
    redirect_uri = get_secret(
        env,
        "GOOGLE_REDIRECT_URI",
        "https://wtwt.ng/api/auth/google/callback",
    )

    async with httpx.AsyncClient(timeout=10.0) as client:
        token_resp = await client.post(
            GOOGLE_TOKEN_URL,
            data={
                "code": code,
                "client_id": client_id,
                "client_secret": client_secret,
                "redirect_uri": redirect_uri,
                "grant_type": "authorization_code",
            },
        )
        token_resp.raise_for_status()
        tokens = token_resp.json()

        userinfo_resp = await client.get(
            GOOGLE_USERINFO_URL,
            headers={"Authorization": f"Bearer {tokens['access_token']}"},
        )
        userinfo_resp.raise_for_status()
        profile = userinfo_resp.json()

    return {"tokens": tokens, "profile": profile}


async def issue_token_pair(
    db: D1Client,
    env: Any,
    user_id: str,
    device_info: Optional[str] = None,
) -> Tuple[str, str]:
    """Issue access & refresh JWTs and persist the hashed refresh token in D1."""
    secret = get_secret(env, "JWT_SECRET", "dev-secret-change-me")
    access_token = create_access_token(user_id, secret, ACCESS_TOKEN_EXPIRE_MINUTES)
    refresh_token = create_refresh_token(user_id, secret, REFRESH_TOKEN_EXPIRE_DAYS)

    expires_at = (
        datetime.now(timezone.utc) + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
    ).strftime("%Y-%m-%d %H:%M:%S")

    await db.run(
        "INSERT INTO refresh_tokens (id, user_id, token_hash, device_info, expires_at) "
        "VALUES (?, ?, ?, ?, ?)",
        [
            str(uuid.uuid4()),
            user_id,
            _hash_refresh_token(refresh_token),
            device_info or "web",
            expires_at,
        ],
    )
    return access_token, refresh_token


async def register_user(
    db: D1Client,
    env: Any,
    email: str,
    password: str,
    display_name: str,
) -> Tuple[Dict[str, Any], str, str]:
    """Create a new user and credentials record, then issue JWT tokens."""
    existing = await db.first("SELECT id FROM users WHERE email = ?", [email])
    if existing:
        raise ValueError("Email is already registered")

    user_id = str(uuid.uuid4())
    pw_hash, salt = hash_password(password)

    await db.batch(
        [
            (
                "INSERT INTO users (id, email, display_name) VALUES (?, ?, ?)",
                [user_id, email, display_name],
            ),
            (
                "INSERT INTO user_credentials (user_id, password_hash, salt) VALUES (?, ?, ?)",
                [user_id, pw_hash, salt],
            ),
        ]
    )

    user = await db.first(
        "SELECT id, email, display_name, avatar_url, bio, country_code, preferred_lang, "
        "sub_tier, sub_expires_at, is_verified_filmmaker, is_editor, is_admin, created_at "
        "FROM users WHERE id = ?",
        [user_id],
    )
    access_token, refresh_token = await issue_token_pair(db, env, user_id)
    return user, access_token, refresh_token


async def authenticate_user(
    db: D1Client,
    env: Any,
    email: str,
    password: str,
) -> Optional[Tuple[Dict[str, Any], str, str]]:
    """Verify email/password credentials and return (user, access_token, refresh_token) or None."""
    user = await db.first(
        "SELECT u.id, u.email, u.display_name, u.avatar_url, u.bio, u.country_code, "
        "u.preferred_lang, u.sub_tier, u.sub_expires_at, u.is_verified_filmmaker, "
        "u.is_editor, u.is_admin, u.created_at, c.password_hash, c.salt "
        "FROM users u "
        "JOIN user_credentials c ON c.user_id = u.id "
        "WHERE u.email = ?",
        [email],
    )
    if not user:
        return None

    if not verify_password(password, user["password_hash"], user["salt"]):
        return None

    user.pop("password_hash", None)
    user.pop("salt", None)
    access_token, refresh_token = await issue_token_pair(db, env, user["id"])
    return user, access_token, refresh_token


async def upsert_google_user(
    db: D1Client,
    env: Any,
    oauth_data: Dict[str, Any],
) -> Tuple[Dict[str, Any], str, str]:
    """Create or link a user from Google OAuth profile and tokens."""
    profile = oauth_data["profile"]
    tokens = oauth_data["tokens"]
    provider_uid = str(profile["id"])
    email = str(profile["email"]).strip().lower()
    display_name = profile.get("name") or email.split("@")[0]
    avatar_url = profile.get("picture")

    conn = await db.first(
        "SELECT user_id FROM oauth_connections WHERE provider = 'google' AND provider_uid = ?",
        [provider_uid],
    )

    if conn:
        user_id = conn["user_id"]
        await db.run(
            "UPDATE oauth_connections SET access_token = ?, refresh_token = COALESCE(?, refresh_token), "
            "updated_at = datetime('now') WHERE provider = 'google' AND provider_uid = ?",
            [tokens.get("access_token"), tokens.get("refresh_token"), provider_uid],
        )
    else:
        existing_user = await db.first("SELECT id FROM users WHERE email = ?", [email])
        if existing_user:
            user_id = existing_user["id"]
        else:
            user_id = str(uuid.uuid4())
            await db.run(
                "INSERT INTO users (id, email, display_name, avatar_url) VALUES (?, ?, ?, ?)",
                [user_id, email, display_name, avatar_url],
            )
        await db.run(
            "INSERT INTO oauth_connections (id, user_id, provider, provider_uid, access_token, refresh_token, scopes) "
            "VALUES (?, ?, 'google', ?, ?, ?, ?)",
            [
                str(uuid.uuid4()),
                user_id,
                provider_uid,
                tokens.get("access_token"),
                tokens.get("refresh_token"),
                tokens.get("scope", ""),
            ],
        )

    user = await db.first(
        "SELECT id, email, display_name, avatar_url, bio, country_code, preferred_lang, "
        "sub_tier, sub_expires_at, is_verified_filmmaker, is_editor, is_admin, created_at "
        "FROM users WHERE id = ?",
        [user_id],
    )
    access_token, refresh_token = await issue_token_pair(db, env, user_id)
    return user, access_token, refresh_token
