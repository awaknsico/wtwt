"""Daily YouTube API quota counter reset job."""

from datetime import datetime, timezone
from typing import Any

from config import YOUTUBE_QUOTA_KEY_PREFIX


async def reset_youtube_quota(env: Any) -> None:
    """Reset today's YouTube API quota counter in the QUOTA KV namespace."""
    if env is None or getattr(env, "QUOTA", None) is None:
        return
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    kv_key = f"{YOUTUBE_QUOTA_KEY_PREFIX}:{today}"
    await env.QUOTA.put(kv_key, "0", {"expirationTtl": 86400})
