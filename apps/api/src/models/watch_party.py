"""Watch party Pydantic v1 models."""

from typing import List, Optional

from pydantic import BaseModel, Field


class WatchPartyResponse(BaseModel):
    """Watch party room metadata."""

    id: str
    title: str
    host_id: str
    type: str = "standard"
    status: str = "lobby"
    max_viewers: int = 10
    current_index: int = 0
    is_playing: bool = False
    current_timestamp_secs: float = 0.0
    active_viewer_count: int = 0
    invite_code: str
    circle_id: Optional[str] = None
    created_at: Optional[str] = None


class WatchPartyCreateRequest(BaseModel):
    """Create a new watch party."""

    title: str = Field(..., min_length=2, max_length=120)
    film_ids: List[str] = Field(..., min_items=1, max_items=25)
    circle_id: Optional[str] = None
    type: str = Field("standard", regex="^(standard|premiere)$")
