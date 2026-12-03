"""Catalog querying, dynamic SQL filtering, trending score, and film detail assembly."""

import re
from typing import Any, Dict, List, Optional, Tuple

from db.d1 import D1Client

_FTS_TOKEN_RE = re.compile(r"[A-Za-z0-9]+")


def sanitize_fts_query(raw: str) -> Optional[str]:
    """Convert user search input into a safe FTS5 prefix-match query string.

    Strips punctuation and FTS5 operators so malformed input cannot raise a syntax error.
    """
    tokens = _FTS_TOKEN_RE.findall(raw.strip())
    if not tokens:
        return None
    return " ".join(f'"{token}"*' for token in tokens[:8])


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
        fts_query = sanitize_fts_query(q)
        if fts_query:
            joins.append("JOIN films_fts fts ON f.rowid = fts.rowid")
            where.append("films_fts MATCH ?")
            params.append(fts_query)
        else:
            where.append("1 = 0")

    if fmt:
        where.append("f.format = ?")
        params.append(fmt.lower())

    if provenance:
        where.append("f.provenance = ?")
        params.append(provenance.lower())

    if country:
        where.append("f.origin_country = ?")
        params.append(country.upper())

    if era:
        where.append("f.nollywood_era = ?")
        params.append(era.lower())

    if genre:
        joins.append(
            "JOIN film_genres fg ON fg.film_id = f.id "
            "JOIN genres g ON g.id = fg.genre_id"
        )
        where.append("g.slug = ?")
        params.append(genre.lower())

    if mood:
        joins.append(
            "JOIN film_moods fm ON fm.film_id = f.id "
            "JOIN moods m ON m.id = fm.mood_id"
        )
        where.append("m.slug = ?")
        params.append(mood.lower())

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


async def enrich_films(db: D1Client, films: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Batch-attach genres, moods, languages, and content_warnings to a list of film rows."""
    if not films:
        return []

    film_ids = [f["id"] for f in films]
    placeholders = ",".join("?" for _ in film_ids)

    genres_res = await db.execute(
        f"SELECT fg.film_id, g.slug FROM film_genres fg "
        f"JOIN genres g ON g.id = fg.genre_id WHERE fg.film_id IN ({placeholders})",
        film_ids,
    )
    moods_res = await db.execute(
        f"SELECT fm.film_id, m.slug FROM film_moods fm "
        f"JOIN moods m ON m.id = fm.mood_id WHERE fm.film_id IN ({placeholders})",
        film_ids,
    )
    langs_res = await db.execute(
        f"SELECT fl.film_id, l.code FROM film_languages fl "
        f"JOIN languages l ON l.id = fl.language_id WHERE fl.film_id IN ({placeholders})",
        film_ids,
    )
    warnings_res = await db.execute(
        f"SELECT fcw.film_id, cw.name FROM film_content_warnings fcw "
        f"JOIN content_warnings cw ON cw.id = fcw.warning_id WHERE fcw.film_id IN ({placeholders})",
        film_ids,
    )

    genres_map: Dict[str, List[str]] = {}
    for row in genres_res.get("results", []):
        genres_map.setdefault(row["film_id"], []).append(row["slug"])

    moods_map: Dict[str, List[str]] = {}
    for row in moods_res.get("results", []):
        moods_map.setdefault(row["film_id"], []).append(row["slug"])

    langs_map: Dict[str, List[str]] = {}
    for row in langs_res.get("results", []):
        langs_map.setdefault(row["film_id"], []).append(row["code"])

    warnings_map: Dict[str, List[str]] = {}
    for row in warnings_res.get("results", []):
        warnings_map.setdefault(row["film_id"], []).append(row["name"])

    for film in films:
        fid = film["id"]
        film["genres"] = genres_map.get(fid, [])
        film["moods"] = moods_map.get(fid, [])
        film["languages"] = langs_map.get(fid, [])
        film["content_warnings"] = warnings_map.get(fid, [])

    return films


async def assemble_film_detail(db: D1Client, film: Dict[str, Any]) -> Dict[str, Any]:
    """Attach genres, moods, languages, and content_warnings to a single film row."""
    enriched = await enrich_films(db, [film])
    return enriched[0]


async def get_related_films(
    db: D1Client,
    film: Dict[str, Any],
    limit: int = 4,
) -> List[Dict[str, Any]]:
    """Fetch up to `limit` related published films sharing genre, country, or format."""
    res = await db.execute(
        "SELECT DISTINCT f.* FROM films f "
        "LEFT JOIN film_genres fg ON fg.film_id = f.id "
        "WHERE f.is_published = 1 AND f.id != ? "
        "AND (fg.genre_id IN (SELECT genre_id FROM film_genres WHERE film_id = ?) "
        "     OR f.origin_country = ? OR f.format = ?) "
        "ORDER BY f.trending_score DESC LIMIT ?",
        [film["id"], film["id"], film.get("origin_country", "NG"), film.get("format", "short"), limit],
    )
    rows = res.get("results", [])
    return await enrich_films(db, rows)
