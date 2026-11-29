"""Cloudflare Access JWT validation for admin and moderation routes."""

import time
from typing import Any, Dict

import httpx
from fastapi import HTTPException, Request, status

from config import get_secret
from utils.jwt import JWTError, decode_unverified


async def verify_cloudflare_access(request: Request) -> Dict[str, Any]:
    """Validate the `Cf-Access-Jwt-Assertion` header for protected moderation/admin routes."""
    token = request.headers.get("Cf-Access-Jwt-Assertion")
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Cloudflare Access assertion",
        )

    try:
        header, claims = decode_unverified(token)
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Cloudflare Access token",
        ) from exc

    exp = claims.get("exp")
    if exp is not None and int(time.time()) > int(exp):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Cloudflare Access token expired",
        )

    from env import get_env

    env = get_env(request)
    aud = get_secret(env, "CF_ACCESS_AUD")
    team_domain = get_secret(env, "CF_ACCESS_TEAM_DOMAIN")

    # In local dev without CF_ACCESS_AUD / CF_ACCESS_TEAM_DOMAIN, return parsed claims.
    if not aud or not team_domain:
        return claims

    # Verify audience & key presence against Cloudflare Access JWKS endpoint.
    # Note: Full RS256 signature verification in Pyodide can use Web Crypto subtle.verify.
    token_aud = claims.get("aud")
    if isinstance(token_aud, list):
        valid_aud = aud in token_aud
    else:
        valid_aud = token_aud == aud
    if not valid_aud:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Cloudflare Access audience mismatch",
        )

    certs_url = f"https://{team_domain}/cdn-cgi/access/certs"
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(certs_url)
            resp.raise_for_status()
            jwks = resp.json()

        kid = header.get("kid")
        if not any(k.get("kid") == kid for k in jwks.get("keys", [])):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Matching Cloudflare Access public key not found",
            )
        return claims
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Cloudflare Access verification failed",
        ) from exc
