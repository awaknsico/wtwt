"""Cloudflare Cron Trigger router for scheduled background jobs."""

from typing import Any

from db.d1 import get_db
from jobs.quota_reset import reset_youtube_quota


async def recalculate_trending_scores(env: Any) -> None:
    """Recalculate trending_score across published films in D1."""
    db = get_db(env)
    await db.run(
        "UPDATE films SET trending_score = "
        "ROUND(((view_count * 0.2) + (review_count * 3.0) + (avg_user_rating * 5.0)) "
        "* CASE WHEN is_editors_pick = 1 THEN 1.15 ELSE 1.0 END, 4), "
        "updated_at = datetime('now') "
        "WHERE is_published = 1"
    )


async def cleanup_expired_sessions(env: Any) -> None:
    """Delete expired refresh tokens from D1."""
    db = get_db(env)
    await db.run("DELETE FROM refresh_tokens WHERE expires_at < datetime('now')")


async def send_weekly_digest(env: Any) -> None:
    """Enqueue or trigger weekly digest generation for active users."""
    if getattr(env, "TASK_QUEUE", None) is not None:
        await env.TASK_QUEUE.send({"type": "weekly_digest"})


async def handle_cron(event: Any, env: Any, ctx: Any) -> None:
    """Route Cloudflare Cron Trigger expressions to their respective handlers."""
    cron = getattr(event, "cron", "")
    if cron == "0 0 * * *":
        await reset_youtube_quota(env)
    elif cron == "*/15 * * * *":
        await recalculate_trending_scores(env)
    elif cron == "0 3 * * *":
        await cleanup_expired_sessions(env)
    elif cron == "0 6 * * 1":
        await send_weekly_digest(env)
