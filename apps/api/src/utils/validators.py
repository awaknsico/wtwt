"""Input validation and sanitization helpers."""

import re
from typing import Optional

_EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
_YOUTUBE_RE = re.compile(
    r"(?:youtube\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/|live/)|youtu\.be/)([A-Za-z0-9_-]{11})"
)


def validate_youtube_url(url: str) -> Optional[str]:
    """Extract and return the 11-character YouTube video ID from a URL, or None if invalid."""
    if not url:
        return None
    match = _YOUTUBE_RE.search(url.strip())
    return match.group(1) if match else None


def validate_email(email: str) -> bool:
    """Return True if the email address matches a basic valid format."""
    if not email:
        return False
    return bool(_EMAIL_RE.match(email.strip()))


def sanitize_text(text: str, max_length: int = 2000) -> str:
    """Strip leading/trailing whitespace and truncate text to max_length."""
    if not text:
        return ""
    cleaned = text.strip()
    return cleaned[:max_length]
