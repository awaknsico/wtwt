"""Watch parties router (premium-gated hosting, joining, playlist, and ending)."""

from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel

from middleware.auth import require_auth, require_premium
from models.common import SuccessResponse
from models.watch_party import WatchPartyCreateRequest, WatchPartyResponse

router = APIRouter()


class PlaylistUpdateRequest(BaseModel):
    """Update the playlist film IDs for a watch party."""

    film_ids: List[str]


@router.post("/", response_model=WatchPartyResponse, status_code=status.HTTP_201_CREATED)
async def create_watch_party(
    payload: WatchPartyCreateRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_premium),
):
    """Create a new watch party (requires Premium or Filmmaker tier)."""
    # TODO: Insert watch_parties and wp_playlist_items into D1 and notify REALTIME DO
    raise HTTPException(status_code=status.HTTP_501_NOT_IMPLEMENTED, detail="Not implemented")


@router.get("/active", response_model=List[WatchPartyResponse])
async def list_active_watch_parties(request: Request):
    """List currently live or lobby watch parties."""
    # TODO: Query watch_parties where status IN ('lobby', 'live')
    return []


@router.get("/join/{code}", response_model=WatchPartyResponse)
async def join_watch_party_by_code(
    code: str,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Resolve an invite code to a watch party room."""
    # TODO: Query watch_parties where invite_code = code
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Watch party not found")


@router.get("/{id}", response_model=WatchPartyResponse)
async def get_watch_party(
    id: str,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Get watch party details by ID."""
    # TODO: Query watch_parties and wp_playlist_items in D1
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Watch party not found")


@router.put("/{id}/playlist", response_model=SuccessResponse)
async def update_watch_party_playlist(
    id: str,
    payload: PlaylistUpdateRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Update the playlist for a watch party hosted by the current user."""
    # TODO: Verify host_id and replace wp_playlist_items in D1
    return SuccessResponse(ok=True, message="Playlist updated")


@router.post("/{id}/end", response_model=SuccessResponse)
async def end_watch_party(
    id: str,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """End an active watch party hosted by the current user."""
    # TODO: Verify host_id and set status = 'ended', ended_at = datetime('now')
    return SuccessResponse(ok=True, message="Watch party ended")
