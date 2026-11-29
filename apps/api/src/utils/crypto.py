"""Password hashing and verification using Pyodide-compatible PBKDF2-HMAC-SHA256."""

import hashlib
import hmac
import secrets
from typing import Tuple

PBKDF2_ITERATIONS = 150_000


def hash_password(password: str) -> Tuple[str, str]:
    """Hash a plaintext password with a random 16-byte salt using PBKDF2-HMAC-SHA256.

    Returns a tuple of (hex_hash, hex_salt).
    """
    salt = secrets.token_hex(16)
    derived = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        PBKDF2_ITERATIONS,
    )
    return derived.hex(), salt


def verify_password(password: str, stored_hash: str, salt: str) -> bool:
    """Verify a plaintext password against a stored PBKDF2-HMAC-SHA256 hash and salt."""
    derived = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        PBKDF2_ITERATIONS,
    )
    return hmac.compare_digest(derived.hex(), stored_hash)
