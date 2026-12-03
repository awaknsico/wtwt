"""Film catalog Pydantic v1 models."""

from typing import List, Optional

from pydantic import BaseModel, Field


class FilmResponse(BaseModel):
    """Detailed film catalog item."""

    id: str
    title: str
    slug: str
    description: Optional[str] = None
    format: str
    provenance: str
    youtube_video_id: Optional[str] = None
    youtube_playlist_id: Optional[str] = None
    youtube_channel_id: Optional[str] = None
    youtube_title: Optional[str] = None
    youtube_thumbnail: Optional[str] = None
    custom_thumbnail_r2: Optional[str] = None
    duration_seconds: Optional[int] = None
    release_year: Optional[int] = None
    origin_country: str = "NG"
    nollywood_era: Optional[str] = None
    director: Optional[str] = None
    cast_names: Optional[str] = None
    curator_rating: Optional[float] = None
    avg_user_rating: float = 0.0
    review_count: int = 0
    view_count: int = 0
    trending_score: float = 0.0
    is_editors_pick: bool = False
    is_published: bool = False
    published_at: Optional[str] = None
    genres: List[str] = []
    moods: List[str] = []
    languages: List[str] = []
    content_warnings: List[str] = []


class FilmDetailResponse(BaseModel):
    """Single film detail response including related films."""

    film: FilmResponse
    related: List[FilmResponse] = []


class FilmListResponse(BaseModel):
    """Paginated film list response."""

    items: List[FilmResponse]
    total: int
    page: int
    limit: int
    has_more: bool


class FilmCreateRequest(BaseModel):
    """Admin/editor film creation payload."""

    title: str = Field(..., min_length=1, max_length=200)
    slug: Optional[str] = None
    description: Optional[str] = None
    format: str = Field(..., regex="^(short|feature|series|documentary)$")
    provenance: str = Field(
        ...,
        regex="^(public_domain|licensed|uploader_claimed|creative_commons)$",
    )
    youtube_video_id: Optional[str] = None
    youtube_playlist_id: Optional[str] = None
    duration_seconds: Optional[int] = Field(None, ge=0)
    release_year: Optional[int] = Field(None, ge=1900, le=2100)
    origin_country: str = "NG"
    nollywood_era: Optional[str] = None
    director: Optional[str] = None
    cast_names: Optional[str] = None
    curator_rating: Optional[float] = Field(None, ge=0.5, le=5.0)
    is_editors_pick: bool = False
    genre_ids: List[str] = []
    mood_ids: List[str] = []
    language_ids: List[str] = []


class CatalogFilters(BaseModel):
    """Query filter parameters for browsing the film catalog."""

    format: Optional[str] = None
    genre: Optional[str] = None
    mood: Optional[str] = None
    provenance: Optional[str] = None
    country: Optional[str] = None
    lang: Optional[str] = None
    era: Optional[str] = None
    q: Optional[str] = None
    sort: str = "trending"
    page: int = 1
    limit: int = 20
