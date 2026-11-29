"""User profile and taste preferences Pydantic v1 models."""

from typing import Dict, Optional

from pydantic import BaseModel, Field


class ProfileUpdateRequest(BaseModel):
    """Update user profile details."""

    display_name: Optional[str] = Field(None, min_length=2, max_length=60)
    bio: Optional[str] = Field(None, max_length=500)
    country_code: Optional[str] = Field(None, min_length=2, max_length=2)


class PreferencesUpdateRequest(BaseModel):
    """Update user language and genre/mood taste weights."""

    preferred_lang: Optional[str] = Field(None, min_length=2, max_length=10)
    genre_weights: Optional[Dict[str, float]] = None
    mood_weights: Optional[Dict[str, float]] = None
