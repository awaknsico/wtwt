"""YouTube Data API v3 integration and KV quota tracking."""

from datetime import datetime, timezone
from typing import Any, Dict, Optional

import httpx

from config import YOUTUBE_DAILY_QUOTA_LIMIT, YOUTUBE_QUOTA_KEY_PREFIX, get_secret

YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3"


class YouTubeService:
    """Client for YouTube Data API v3 actions with daily KV quota enforcement."""

    def __init__(self, env: Any) -> None:
        self.env = env
        self.api_key = get_secret(env, "YOUTUBE_API_KEY", "")

    def _quota_key(self) -> str:
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        return f"{YOUTUBE_QUOTA_KEY_PREFIX}:{today}"

    async def get_quota_used(self) -> int:
        """Return today's consumed YouTube API quota units from KV."""
        if self.env is None or getattr(self.env, "QUOTA", None) is None:
            return 0
        raw = await self.env.QUOTA.get(self._quota_key())
        return int(raw) if raw is not None else 0

    async def check_and_increment_quota(self, cost: int) -> bool:
        """Check if quota allows `cost` units and increment the counter."""
        used = await self.get_quota_used()
        if used + cost > YOUTUBE_DAILY_QUOTA_LIMIT:
            return False
        if self.env is not None and getattr(self.env, "QUOTA", None) is not None:
            await self.env.QUOTA.put(
                self._quota_key(),
                str(used + cost),
                {"expirationTtl": 86400},
            )
        return True

    async def get_video_details(self, video_id: str) -> Optional[Dict[str, Any]]:
        """Fetch video snippet and contentDetails from YouTube Data API v3."""
        if not await self.check_and_increment_quota(1):
            return None

        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                f"{YOUTUBE_API_BASE}/videos",
                params={
                    "part": "snippet,contentDetails,statistics",
                    "id": video_id,
                    "key": self.api_key,
                },
            )
            resp.raise_for_status()
            items = resp.json().get("items", [])
            return items[0] if items else None

    async def like_video(self, oauth_access_token: str, video_id: str) -> bool:
        """Rate a YouTube video as 'like' on behalf of an authenticated user."""
        if not await self.check_and_increment_quota(50):
            return False

        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                f"{YOUTUBE_API_BASE}/videos/rate",
                params={"id": video_id, "rating": "like"},
                headers={"Authorization": f"Bearer {oauth_access_token}"},
            )
            return resp.status_code in (200, 204)

    async def post_comment(
        self,
        oauth_access_token: str,
        video_id: str,
        text: str,
    ) -> Optional[Dict[str, Any]]:
        """Post a top-level comment on a YouTube video using user OAuth token."""
        if not await self.check_and_increment_quota(50):
            return None

        payload = {
            "snippet": {
                "videoId": video_id,
                "topLevelComment": {
                    "snippet": {
                        "textOriginal": text,
                    }
                },
            }
        }
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                f"{YOUTUBE_API_BASE}/commentThreads",
                params={"part": "snippet"},
                headers={"Authorization": f"Bearer {oauth_access_token}"},
                json=payload,
            )
            resp.raise_for_status()
            return resp.json()
