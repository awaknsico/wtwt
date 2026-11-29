"""Film review Pydantic v1 models."""

from typing import Optional

from pydantic import BaseModel, Field, validator


class ReviewResponse(BaseModel):
    """Film review representation."""

    id: str
    film_id: str
    author_id: str
    author_name: Optional[str] = None
    rating: float
    body: str = ""
    is_spoiler: bool = False
    like_count: int = 0
    status: str = "approved"
    created_at: Optional[str] = None
    updated_at: Optional[str] = None


class ReviewCreateRequest(BaseModel):
    """Create or update a film review."""

    rating: float = Field(..., ge=0.5, le=5.0)
    body: str = Field("", max_length=4000)
    is_spoiler: bool = False

    @validator("rating")
    def validate_half_star_step(cls, v: float) -> float:
        if round(v * 2) != v * 2:
            raise ValueError("Rating must be in 0.5 increments")
        return v
