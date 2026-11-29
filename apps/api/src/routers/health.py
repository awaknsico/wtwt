"""Health check endpoint."""

from fastapi import APIRouter

router = APIRouter()


@router.get("/")
async def health_check():
    """Return service health status and API version."""
    return {"status": "ok", "version": "0.1.0"}
