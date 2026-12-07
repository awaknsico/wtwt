"""Film reviews and review likes router (mounted at /api/catalog)."""

import uuid
from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from db.d1 import D1Client, get_db
from env import get_env
from middleware.auth import require_auth
from models.common import SuccessResponse
from models.review import ReviewCreateRequest, ReviewResponse
from utils.pagination import paginate

router = APIRouter()


async def _recalculate_film_rating(db: D1Client, film_id: str) -> None:
    """Recompute avg_user_rating and review_count on the films table."""
    agg = await db.first(
        "SELECT COUNT(*) AS cnt, COALESCE(AVG(rating), 0) AS avg_rating "
        "FROM reviews WHERE film_id = ? AND status = 'approved'",
        [film_id],
    )
    cnt = int(agg["cnt"]) if agg else 0
    avg_val = round(float(agg["avg_rating"]), 4) if agg else 0.0
    await db.run(
        "UPDATE films SET review_count = ?, avg_user_rating = ?, updated_at = datetime('now') WHERE id = ?",
        [cnt, avg_val, film_id],
    )


@router.get("/{film_id}/reviews", response_model=List[ReviewResponse])
async def list_film_reviews(
    film_id: str,
    request: Request,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
):
    """List approved reviews for a film."""
    db = get_db(get_env(request))
    offset, lim = paginate(page, limit)
    res = await db.execute(
        "SELECT r.*, u.display_name AS author_name "
        "FROM reviews r JOIN users u ON u.id = r.author_id "
        "WHERE r.film_id = ? AND r.status = 'approved' "
        "ORDER BY r.created_at DESC LIMIT ? OFFSET ?",
        [film_id, lim, offset],
    )
    return [ReviewResponse(**row) for row in res.get("results", [])]


@router.post(
    "/{film_id}/reviews",
    response_model=ReviewResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_film_review(
    film_id: str,
    payload: ReviewCreateRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Create a review for a film and recalculate avg_user_rating."""
    db = get_db(get_env(request))
    film = await db.first("SELECT id FROM films WHERE id = ? AND is_published = 1", [film_id])
    if not film:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Film not found")

    existing = await db.first(
        "SELECT id FROM reviews WHERE film_id = ? AND author_id = ?",
        [film_id, user["id"]],
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You have already reviewed this film",
        )

    review_id = f"rev_{uuid.uuid4().hex[:12]}"
    await db.run(
        "INSERT INTO reviews (id, film_id, author_id, rating, body, is_spoiler) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        [review_id, film_id, user["id"], payload.rating, payload.body, 1 if payload.is_spoiler else 0],
    )
    await _recalculate_film_rating(db, film_id)

    row = await db.first(
        "SELECT r.*, u.display_name AS author_name "
        "FROM reviews r JOIN users u ON u.id = r.author_id WHERE r.id = ?",
        [review_id],
    )
    return ReviewResponse(**row)


@router.put("/reviews/{id}", response_model=ReviewResponse)
async def update_review(
    id: str,
    payload: ReviewCreateRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Update an existing review authored by the current user."""
    db = get_db(get_env(request))
    existing = await db.first("SELECT * FROM reviews WHERE id = ?", [id])
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found")
    if existing["author_id"] != user["id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to edit this review")

    await db.run(
        "UPDATE reviews SET rating = ?, body = ?, is_spoiler = ?, updated_at = datetime('now') WHERE id = ?",
        [payload.rating, payload.body, 1 if payload.is_spoiler else 0, id],
    )
    await _recalculate_film_rating(db, existing["film_id"])

    row = await db.first(
        "SELECT r.*, u.display_name AS author_name "
        "FROM reviews r JOIN users u ON u.id = r.author_id WHERE r.id = ?",
        [id],
    )
    return ReviewResponse(**row)


@router.delete("/reviews/{id}", response_model=SuccessResponse)
async def delete_review(
    id: str,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Delete a review authored by the current user."""
    db = get_db(get_env(request))
    existing = await db.first("SELECT * FROM reviews WHERE id = ?", [id])
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found")
    if existing["author_id"] != user["id"] and not (user.get("is_editor") or user.get("is_admin")):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to delete this review")

    await db.run("DELETE FROM reviews WHERE id = ?", [id])
    await _recalculate_film_rating(db, existing["film_id"])
    return SuccessResponse(ok=True, message="Review deleted")


@router.post("/reviews/{id}/like", response_model=SuccessResponse)
async def like_review(
    id: str,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Toggle like on a film review."""
    db = get_db(get_env(request))
    review = await db.first("SELECT id FROM reviews WHERE id = ?", [id])
    if not review:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found")

    existing = await db.first(
        "SELECT 1 AS ok FROM review_likes WHERE review_id = ? AND user_id = ?",
        [id, user["id"]],
    )
    if existing:
        await db.batch([
            ("DELETE FROM review_likes WHERE review_id = ? AND user_id = ?", [id, user["id"]]),
            ("UPDATE reviews SET like_count = MAX(0, like_count - 1) WHERE id = ?", [id]),
        ])
        has_liked = False
    else:
        await db.batch([
            ("INSERT INTO review_likes (review_id, user_id) VALUES (?, ?)", [id, user["id"]]),
            ("UPDATE reviews SET like_count = like_count + 1 WHERE id = ?", [id]),
        ])
        has_liked = True

    updated = await db.first("SELECT like_count FROM reviews WHERE id = ?", [id])
    count = int(updated["like_count"]) if updated else 0
    return SuccessResponse(
        ok=True,
        message="Review like updated",
        data={"like_count": count, "has_liked": has_liked},
    )
