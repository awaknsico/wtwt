"""Content moderation, DMCA claims, and editor audit logging."""

import uuid
from typing import Optional

from db.d1 import D1Client


async def log_editor_action(
    db: D1Client,
    editor_id: str,
    action: str,
    target_type: str,
    target_id: str,
    details: Optional[str] = None,
    ip_address: Optional[str] = None,
) -> None:
    """Record an editor/moderator action in the editor_sessions audit table."""
    await db.run(
        "INSERT INTO editor_sessions (id, editor_id, action, target_type, target_id, details, ip_address) "
        "VALUES (?, ?, ?, ?, ?, ?, ?)",
        [str(uuid.uuid4()), editor_id, action, target_type, target_id, details, ip_address],
    )


async def create_content_report(
    db: D1Client,
    reporter_id: str,
    target_type: str,
    target_id: str,
    reason: str,
    details: Optional[str] = None,
) -> str:
    """Create a moderation report and return its ID."""
    report_id = str(uuid.uuid4())
    await db.run(
        "INSERT INTO content_reports (id, reporter_id, target_type, target_id, reason, details) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        [report_id, reporter_id, target_type, target_id, reason, details],
    )
    return report_id


async def create_dmca_claim(
    db: D1Client,
    claimant_name: str,
    claimant_email: str,
    description: str,
    film_id: Optional[str] = None,
    submission_id: Optional[str] = None,
) -> str:
    """Record a public DMCA takedown claim and return its ID."""
    claim_id = str(uuid.uuid4())
    await db.run(
        "INSERT INTO dmca_claims (id, claimant_name, claimant_email, film_id, submission_id, description) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        [claim_id, claimant_name, claimant_email, film_id, submission_id, description],
    )
    return claim_id
