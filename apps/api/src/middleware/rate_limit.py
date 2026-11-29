"""KV-backed fixed-window rate limiter."""

import time
from typing import Any


async def check_rate_limit(
    env: Any,
    key: str,
    max_requests: int,
    window_seconds: int,
) -> bool:
    """Return True if the request is within the rate limit, False if exceeded.

    Uses the `CACHE` KV namespace with a time-bucketed key.
    """
    if env is None or not hasattr(env, "CACHE") or env.CACHE is None:
        return True

    bucket = int(time.time() // max(1, window_seconds))
    kv_key = f"rl:{key}:{bucket}"

    raw = await env.CACHE.get(kv_key)
    current = int(raw) if raw is not None else 0
    if current >= max_requests:
        return False

    await env.CACHE.put(
        kv_key,
        str(current + 1),
        {"expirationTtl": max(60, window_seconds)},
    )
    return True
