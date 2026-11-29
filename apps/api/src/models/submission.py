"""Filmmaker IP submission and moderation Pydantic v1 models."""

from typing import Optional

from pydantic import BaseModel, Field, validator

from utils.validators import validate_youtube_url


class SubmissionCreateRequest(BaseModel):
    """Filmmaker IP submission payload."""

    title: str = Field(..., min_length=2, max_length=200)
    youtube_url: str
    description: str = Field("", max_length=3000)
    format: str = Field(..., regex="^(short|feature|series|documentary)$")
    ip_type: str = Field(
        ...,
        regex="^(copyright_owner|exclusive_license|creative_commons|public_domain_curator)$",
    )
    proof_notes: Optional[str] = Field(None, max_length=2000)

    @validator("youtube_url")
    def check_youtube_url(cls, v: str) -> str:
        if not validate_youtube_url(v):
            raise ValueError("Must be a valid YouTube video URL")
        return v.strip()


class SubmissionResponse(BaseModel):
    """Filmmaker IP submission status record."""

    id: str
    submitter_id: str
    title: str
    youtube_url: str
    youtube_video_id: str
    description: str = ""
    format: str
    ip_type: str
    proof_document_r2: Optional[str] = None
    proof_notes: Optional[str] = None
    status: str = "pending"
    reviewer_notes: Optional[str] = None
    promoted_film_id: Optional[str] = None
    created_at: Optional[str] = None
    updated_at: Optional[str] = None


class ReviewActionRequest(BaseModel):
    """Editor review action on a submission."""

    notes: Optional[str] = Field(None, max_length=2000)
    status: Optional[str] = Field(
        None,
        regex="^(pending|in_review|approved|rejected|dmca_removed)$",
    )
