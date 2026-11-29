"""Pure-Python HS256 JWT creation and verification utilities (Pyodide-safe)."""

import base64
import hashlib
import hmac
import json
import time
from typing import Any, Dict, Tuple


class JWTError(Exception):
    """Raised when a JWT is malformed, expired, or has an invalid signature."""


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    try:
        return base64.urlsafe_b64decode(segment + padding)
    except Exception as exc:
        raise JWTError("Invalid base64url encoding") from exc


def _sign_hs256(signing_input: bytes, secret: str) -> bytes:
    return hmac.new(secret.encode("utf-8"), signing_input, hashlib.sha256).digest()


def _encode_hs256(payload: Dict[str, Any], secret: str) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    header_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    sig_b64 = _b64url_encode(_sign_hs256(signing_input, secret))
    return f"{header_b64}.{payload_b64}.{sig_b64}"


def create_access_token(user_id: str, secret: str, expires_minutes: int = 15) -> str:
    """Create a signed HS256 access JWT for the given user ID."""
    now = int(time.time())
    payload: Dict[str, Any] = {
        "sub": user_id,
        "type": "access",
        "iat": now,
        "exp": now + expires_minutes * 60,
    }
    return _encode_hs256(payload, secret)


def create_refresh_token(user_id: str, secret: str, expires_days: int = 7) -> str:
    """Create a signed HS256 refresh JWT for the given user ID."""
    now = int(time.time())
    payload: Dict[str, Any] = {
        "sub": user_id,
        "type": "refresh",
        "iat": now,
        "exp": now + expires_days * 86400,
    }
    return _encode_hs256(payload, secret)


def decode_unverified(token: str) -> Tuple[Dict[str, Any], Dict[str, Any]]:
    """Parse header and payload from a JWT without verifying the signature."""
    parts = token.split(".")
    if len(parts) != 3:
        raise JWTError("Malformed JWT")
    try:
        header = json.loads(_b64url_decode(parts[0]).decode("utf-8"))
        payload = json.loads(_b64url_decode(parts[1]).decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise JWTError("Invalid JWT JSON") from exc
    if not isinstance(header, dict) or not isinstance(payload, dict):
        raise JWTError("Invalid JWT structure")
    return header, payload


def decode_token(token: str, secret: str) -> Dict[str, Any]:
    """Decode and verify an HS256 JWT, returning its payload dict."""
    parts = token.split(".")
    if len(parts) != 3:
        raise JWTError("Malformed JWT")

    header, payload = decode_unverified(token)
    if header.get("alg") != "HS256":
        raise JWTError("Unsupported JWT algorithm")

    signing_input = f"{parts[0]}.{parts[1]}".encode("ascii")
    expected_sig = _sign_hs256(signing_input, secret)
    actual_sig = _b64url_decode(parts[2])
    if not hmac.compare_digest(expected_sig, actual_sig):
        raise JWTError("Invalid JWT signature")

    exp = payload.get("exp")
    if exp is not None and int(time.time()) > int(exp):
        raise JWTError("JWT has expired")

    return payload
