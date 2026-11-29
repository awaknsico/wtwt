"""Personalized film recommendation engine with D1 SQL scoring and KV caching."""

import json
from typing import Any, Dict, List, Optional

from db.d1 import D1Client

RECOMMENDATION_SQL = """
SELECT
  f.*,
  (
    COALESCE(
      (SELECT SUM(ugp.weight)
       FROM film_genres fg
       JOIN user_genre_preferences ugp ON ugp.genre_id = fg.genre_id
       WHERE fg.film_id = f.id AND ugp.user_id = ?),
      0
    ) * 3.0
    + COALESCE(
      (SELECT SUM(ump.weight)
       FROM film_moods fm
       JOIN user_mood_preferences ump ON ump.mood_id = fm.mood_id
       WHERE fm.film_id = f.id AND ump.user_id = ?),
      0
    ) * 2.0
    + CASE WHEN EXISTS (
        SELECT 1
        FROM film_languages fl
        JOIN languages l ON l.id = fl.language_id
        WHERE fl.film_id = f.id AND l.code = ?
      ) THEN 4.0 ELSE 0.0 END
    + CASE WHEN f.origin_country = ? THEN 2.0 ELSE 0.0 END
    + (f.trending_score * 0.05)
    + (f.avg_user_rating * 1.5)
    + CASE WHEN f.is_editors_pick = 1 THEN 2.5 ELSE 0.0 END
  ) AS rec_score
FROM films f
WHERE f.is_published = 1
  AND NOT EXISTS (
    SELECT 1 FROM watch_history wh
    WHERE wh.user_id = ? AND wh.film_id = f.id AND wh.watch_pct >= 80
  )
ORDER BY rec_score DESC, f.published_at DESC
LIMIT ? OFFSET ?
"""


async def get_recommendations(
    db: D1Client,
    user_id: str,
    lang: str = "en",
    country: str = "NG",
    limit: int = 20,
    offset: int = 0,
    env: Any = None,
) -> List[Dict[str, Any]]:
    """Fetch personalized film recommendations for a user, using KV cache when available."""
    cache_key = f"rec:{user_id}:{lang}:{country}:{limit}:{offset}"
    if env is not None and getattr(env, "CACHE", None) is not None:
        cached = await env.CACHE.get(cache_key)
        if cached:
            return json.loads(cached)

    params: List[Any] = [user_id, user_id, lang, country, user_id, limit, offset]
    res = await db.execute(RECOMMENDATION_SQL, params)
    results = res.get("results", [])

    if env is not None and getattr(env, "CACHE", None) is not None:
        await env.CACHE.put(cache_key, json.dumps(results), {"expirationTtl": 300})

    return results
