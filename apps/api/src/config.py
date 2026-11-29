"""Application configuration, constants, and Worker secret accessors."""

from typing import Any, Optional

# JWT & Session settings
ACCESS_TOKEN_EXPIRE_MINUTES = 15
REFRESH_TOKEN_EXPIRE_DAYS = 7
ACCESS_COOKIE_NAME = "wtwt_access_token"
REFRESH_COOKIE_NAME = "wtwt_refresh_token"
JWT_ALGORITHM = "HS256"

# Rate limiting defaults
RATE_LIMIT_AUTH_MAX = 10
RATE_LIMIT_AUTH_WINDOW = 60
RATE_LIMIT_API_MAX = 120
RATE_LIMIT_API_WINDOW = 60

# Pagination defaults
DEFAULT_PAGE = 1
DEFAULT_LIMIT = 20
MAX_LIMIT = 100

# Free-tier limits
FREE_MAX_CIRCLES = 3

# YouTube Data API daily quota
YOUTUBE_DAILY_QUOTA_LIMIT = 10000
YOUTUBE_QUOTA_KEY_PREFIX = "yt_quota"

# CORS origins
CORS_ALLOWED_ORIGINS = [
    "https://wtwt.ng",
    "https://www.wtwt.ng",
    "http://localhost:5173",
]


def get_secret(env: Any, name: str, default: Optional[str] = None) -> Optional[str]:
    """Retrieve a Worker secret or environment variable from the Cloudflare env binding."""
    if env is None:
        return default
    value = getattr(env, name, None)
    if value is None:
        return default
    return str(value)
