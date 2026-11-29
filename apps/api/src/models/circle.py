"""Community circles, posts, and replies Pydantic v1 models."""

from typing import Optional

from pydantic import BaseModel, Field


class CircleResponse(BaseModel):
    """Community circle summary."""

    id: str
    name: str
    slug: str
    description: str = ""
    cover_image_r2: Optional[str] = None
    theme_genre_id: Optional[str] = None
    is_official: bool = False
    member_count: int = 0
    created_by: str
    created_at: Optional[str] = None


class CircleCreateRequest(BaseModel):
    """Create a new community circle."""

    name: str = Field(..., min_length=3, max_length=80)
    description: str = Field("", max_length=500)
    theme_genre_id: Optional[str] = None


class PostCreateRequest(BaseModel):
    """Create a discussion post inside a circle."""

    title: str = Field(..., min_length=3, max_length=160)
    body: str = Field(..., min_length=1, max_length=5000)
    attached_film_id: Optional[str] = None


class ReplyCreateRequest(BaseModel):
    """Create a reply to a circle post."""

    body: str = Field(..., min_length=1, max_length=2000)
