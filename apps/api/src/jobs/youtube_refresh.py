"""Background job to refresh YouTube metadata for catalog films."""

from typing import Any

from db.d1 import get_db
from services.youtube_service import YouTubeService


async def refresh_film_metadata(env: Any, film_id: str, video_id: str) -> bool:
    """Fetch fresh YouTube title/thumbnail/view count and update the D1 film row."""
    yt = YouTubeService(env)
    details = await yt.get_video_details(video_id)
    if not details:
        return False

    snippet = details.get("snippet", {})
    stats = details.get("statistics", {})
    title = snippet.get("title")
    thumbnails = snippet.get("thumbnails", {})
    thumb_url = (
        thumbnails.get("high", {}).get("url")
        or thumbnails.get("medium", {}).get("url")
        or thumbnails.get("default", {}).get("url")
    )
    view_count = int(stats.get("viewCount", 0))

    db = get_db(env)
    await db.run(
        "UPDATE films SET youtube_title = COALESCE(?, youtube_title), "
        "youtube_thumbnail = COALESCE(?, youtube_thumbnail), "
        "view_count = MAX(view_count, ?), updated_at = datetime('now') "
        "WHERE id = ?",
        [title, thumb_url, view_count, film_id],
    )
    return True
