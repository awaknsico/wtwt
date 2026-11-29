"""Catalog querying, dynamic SQL filtering, trending score, and film detail assembly."""

from typing import Any, Dict, List, Optional, Tuple

from db.d1 import D1Client


def build_catalog_query(
    *,
    fmt: Optional[str] = None,
    genre: Optional[str] = None,
    mood: Optional[str] = None,
    provenance: Optional[str] = None,
    country: Optional[str] = None,
    lang: Optional[str] = None,
    era: Optional[str] = None,
    q: Optional[str] = None,
    sort: str = "trending",
    limit: int = 20,
    offset: int = 0,
) -> Tuple[str, str, List[Any]]:
    """Build parameterized SELECT and COUNT SQL queries for catalog filtering and FTS5 search."""
    joins: List[str] = []
    where: List[str] = ["f.is_published = 1"]
    params: List[Any] = []

    if q and q.strip():
        joins.append("JOIN films_fts fts ON f.rowid = fts.rowid")
        where.append("films_fts MATCH ?")
        params.append(q.strip())

    if fmt:
        where.append("f.format = ?")
        params.append(fmt)

    if provenance:
        where.append("f.provenance = ?")
        params.append(provenance)

    if country:
        where.append("f.origin_country = ?")
        params.append(country.upper())

    if era:
        where.append("f.nollywood_era = ?")
        params.append(era)

    if genre:
        joins.append(
            "JOIN film_genres fg ON fg.film_id = f.id "
            "JOIN genres g ON g.id = fg.genre_id"
        )
        where.append("g.slug = ?")
        params.append(genre)

    if mood:
        joins.append(
            "JOIN film_moods fm ON fm.film_id = f.id "
            "JOIN moods m ON m.id = fm.mood_id"
        )
        where.append("m.slug = ?")
        params.append(mood)

    if lang:
        joins.append(
            "JOIN film_languages fl ON fl.film_id = f.id "
            "JOIN languages l ON l.id = fl.language_id"
        )
        where.append("l.code = ?")
        params.append(lang.lower())

    order_map = {
        "trending": "f.trending_score DESC, f.published_at DESC",
        "newest": "f.published_at DESC, f.created_at DESC",
        "rating": "f.avg_user_rating DESC, f.review_count DESC",
        "views": "f.view_count DESC",
    }
    order_clause = order_map.get(sort, order_map["trending"])

    join_sql = " ".join(joins)
    where_sql = " AND ".join(where)

    count_sql = f"SELECT COUNT(DISTINCT f.id) AS total FROM films f {join_sql} WHERE {where_sql}"
    select_sql = (
        f"SELECT DISTINCT f.* FROM films f {join_sql} "
        f"WHERE {where_sql} ORDER BY {order_clause} LIMIT ? OFFSET ?"
    )
    return select_sql, count_sql, params + [limit, offset]


def calculate_trending_score(
    view_count: int,
    review_count: int,
    avg_user_rating: float,
    is_editors_pick: bool,
) -> float:
    """Compute a simple weighted trending score for a film."""
    base = (view_count * 0.2) + (review_count * 3.0) + (avg_user_rating * 5.0)
    if is_editors_pick:
        base *= 1.15
    return round(base, 4)


async def assemble_film_detail(db: D1Client, film: Dict[str, Any]) -> Dict[str, Any]:
    """Attach genres, moods, and languages lists to a film row."""
    film_id = film["id"]

    genres_res = await db.execute(
        "SELECT g.slug FROM genres g JOIN film_genres fg ON fg.genre_id = g.id WHERE fg.film_id = ?",
        [film_id],
    )
    moods_res = await db.execute(
        "SELECT m.slug FROM moods m JOIN film_moods fm ON fm.mood_id = m.id WHERE fm.film_id = ?",
        [film_id],
    )
    langs_res = await db.execute(
        "SELECT l.code FROM languages l JOIN film_languages fl ON fl.language_id = l.id WHERE fl.film_id = ?",
        [film_id],
    )

    film["genres"] = [row["slug"] for row in genres_res.get("results", [])]
    film["moods"] = [row["slug"] for row in moods_res.get("results", [])]
    film["languages"] = [row["code"] for row in langs_res.get("results", [])]
    return film
