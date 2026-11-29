"""Film reviews and review likes router (mounted at /api/catalog)."""

from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from middleware.auth import require_auth
from models.common import SuccessResponse
from models.review import ReviewCreateRequest, ReviewResponse

router = APIRouter()


@router.get("/{film_id}/reviews", response_model=List[ReviewResponse])
async def list_film_reviews(
    film_id: str,
    request: Request,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
):
    """List approved reviews for a film."""
    # TODO: Query reviews joined with users in D1
    return []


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
    # TODO: Insert into reviews and update films.avg_user_rating / review_count
    raise HTTPException(status_code=status.HTTP_501_NOT_IMPLEMENTED, detail="Not implemented")


@router.put("/reviews/{id}", response_model=ReviewResponse)
async def update_review(
    id: str,
    payload: ReviewCreateRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Update an existing review authored by the current user."""
    # TODO: Verify author_id and update reviews row in D1
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Review not found")


@router.delete("/reviews/{id}", response_model=SuccessResponse)
async def delete_review(
    id: str,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Delete a review authored by the current user."""
    # TODO: Verify author_id and delete from reviews in D1
    return SuccessResponse(ok=True, message="Review deleted")


@router.post("/reviews/{id}/like", response_model=SuccessResponse)
async def like_review(
    id: str,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Toggle like on a film review."""
    # TODO: Insert/delete review_likes and update reviews.like_count
    return SuccessResponse(ok=True, message="Review liked")
