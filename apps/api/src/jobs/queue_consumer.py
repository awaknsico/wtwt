"""Cloudflare Queue consumer for asynchronous background tasks."""

from typing import Any

from jobs.youtube_refresh import refresh_film_metadata


async def handle_batch(batch: Any, env: Any, ctx: Any) -> None:
    """Process a batch of Cloudflare Queue messages by message type."""
    messages = getattr(batch, "messages", [])
    for msg in messages:
        body = msg.body.to_py() if hasattr(msg.body, "to_py") else msg.body
        msg_type = body.get("type") if isinstance(body, dict) else None

        try:
            if msg_type == "youtube_refresh":
                film_id = body.get("film_id")
                video_id = body.get("video_id")
                if film_id and video_id:
                    await refresh_film_metadata(env, film_id, video_id)
            elif msg_type == "weekly_digest":
                # TODO: implement weekly digest email/notification dispatch
                pass
            msg.ack()
        except Exception:
            msg.retry()
