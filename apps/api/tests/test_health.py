"""Basic smoke tests for WTWT Python API modules."""

import sys
from pathlib import Path

# Ensure apps/api/src is importable when running pytest from apps/api
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))


def test_health_router_imports() -> None:
    """Verify core FastAPI app and health router import cleanly."""
    from main import app

    route_paths = {route.path for route in app.routes}
    assert "/api/health/" in route_paths or "/api/health" in route_paths
    assert "/api/moderation/submissions" in route_paths
    assert "/api/webhooks/paystack" in route_paths
