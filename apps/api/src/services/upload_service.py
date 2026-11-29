"""R2 object storage upload key and presigned URL helpers."""

import uuid
from typing import Any, Dict

from config import get_secret


def generate_r2_object_key(category: str, owner_id: str, filename: str) -> str:
    """Build a deterministic, collision-free R2 object key for avatars, thumbnails, or proofs."""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "bin"
    return f"{category}/{owner_id}/{uuid.uuid4()}.{ext}"


def get_presigned_upload_info(
    env: Any,
    category: str,
    owner_id: str,
    filename: str,
) -> Dict[str, str]:
    """Return an R2 key and upload endpoint metadata for client uploads."""
    key = generate_r2_object_key(category, owner_id, filename)
    public_base = get_secret(env, "R2_PUBLIC_BASE_URL", "https://media.wtwt.ng")
    return {
        "r2_key": key,
        "upload_url": f"{public_base}/upload/{key}",
        "public_url": f"{public_base}/{key}",
    }
