"""Film catalog browsing, search, trending, and personalized recommendations."""

import json
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from db.d1 import get_db
from env import get_env
from middleware.auth import require_auth
from models.film import FilmListResponse, FilmResponse
from services.catalog_service import assemble_film_detail, build_catalog_query
from services.recommendation import get_recommendations
from utils.pagination import paginate

router = APIRouter()


@router.get("/", response_model=FilmListResponse)
async def list_catalog(
    request: Request,
    format: Optional[str] = Query(None),
    genre: Optional[str] = Query(None),
    mood: Optional[str] = Query(None),
    provenance: Optional[str] = Query(None),
    country: Optional[str] = Query(None),
    lang: Optional[str] = Query(None),
    era: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    sort: str = Query("trending"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
):
    """Browse and search the published film catalog with dynamic filters and FTS5."""
    env = get_env(request)
    db = get_db(env)
    offset, clamped_limit = paginate(page, limit)

    select_sql, count_sql, params = build_catalog_query(
        fmt=format,
        genre=genre,
        mood=mood,
        provenance=provenance,
        country=country,
        lang=lang,
        era=era,
        q=q,
        sort=sort,
        limit=clamped_limit,
        offset=offset,
    )

    count_params = params[:-2]
    count_row = await db.first(count_sql, count_params)
    total = int(count_row["total"]) if count_row else 0

    rows_res = await db.execute(select_sql, params)
    items = [FilmResponse(**row) for row in rows_res.get("results", [])]

    return FilmListResponse(
        items=items,
        total=total,
        page=page,
        limit=clamped_limit,
        has_more=(offset + len(items)) < total,
    )


@router.get("/trending", response_model=List[FilmResponse])
async def get_trending(request: Request, limit: int = Query(20, ge=1, le=50)):
    """Return trending published films, cached in KV for 5 minutes."""
    env = get_env(request)
    cache_key = f"catalog:trending:{limit}"
    if getattr(env, "CACHE", None) is not None:
        cached = await env.CACHE.get(cache_key)
        if cached:
            return [FilmResponse(**item) for item in json.loads(cached)]

    db = get_db(env)
    res = await db.execute(
        "SELECT * FROM films WHERE is_published = 1 ORDER BY trending_score DESC LIMIT ?",
        [limit],
    )
    rows = res.get("results", [])
    if getattr(env, "CACHE", None) is not None:
        await env.CACHE.put(cache_key, json.dumps(rows), {"expirationTtl": 300})

    return [FilmResponse(**row) for row in rows]


@router.get("/new", response_model=List[FilmResponse])
async def get_new_releases(request: Request, limit: int = Query(20, ge=1, le=50)):
    """Return recently published films."""
    db = get_db(get_env(request))
    res = await db.execute(
        "SELECT * FROM films WHERE is_published = 1 ORDER BY published_at DESC, created_at DESC LIMIT ?",
        [limit],
    )
    return [FilmResponse(**row) for row in res.get("results", [])]


@router.get("/editors-picks", response_model=List[FilmResponse])
async def get_editors_picks(request: Request, limit: int = Query(20, ge=1, le=50)):
    """Return films curated as editor's picks."""
    db = get_db(get_env(request))
    res = await db.execute(
        "SELECT * FROM films WHERE is_published = 1 AND is_editors_pick = 1 "
        "ORDER BY published_at DESC LIMIT ?",
        [limit],
    )
    return [FilmResponse(**row) for row in res.get("results", [])]


@router.get("/recommended", response_model=List[FilmResponse])
async def get_recommended_films(
    request: Request,
    limit: int = Query(20, ge=1, le=50),
    offset: int = Query(0, ge=0),
    user: dict = Depends(require_auth),
):
    """Return personalized film recommendations for the authenticated user."""
    env = get_env(request)
    db = get_db(env)
    rows = await get_recommendations(
        db=db,
        user_id=user["id"],
        lang=user.get("preferred_lang", "en"),
        country=user.get("country_code", "NG"),
        limit=limit,
        offset=offset,
        env=env,
    )
    return [FilmResponse(**row) for row in rows]


@router.get("/{slug}", response_model=FilmResponse)
async def get_film_detail(slug: str, request: Request):
    """Return detailed metadata for a single published film by slug."""
    db = get_db(get_env(request))
    film = await db.first(
        "SELECT * FROM films WHERE slug = ? AND is_published = 1",
        [slug],
    )
    if not film:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Film not found",
        )
    enriched = await assemble_film_detail(db, film)
    return FilmResponse(**enriched)
