"""Authentication and user Pydantic v1 models."""

from typing import Optional

from pydantic import BaseModel, Field, validator

from utils.validators import validate_email


class RegisterRequest(BaseModel):
    """User registration request payload."""

    email: str
    password: str = Field(..., min_length=8, max_length=128)
    display_name: str = Field(..., min_length=2, max_length=60)

    @validator("email")
    def check_email(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if not validate_email(cleaned):
            raise ValueError("Invalid email address")
        return cleaned

    @validator("display_name")
    def strip_display_name(cls, v: str) -> str:
        return v.strip()


class LoginRequest(BaseModel):
    """User login request payload."""

    email: str
    password: str = Field(..., min_length=1, max_length=128)

    @validator("email")
    def normalize_email(cls, v: str) -> str:
        return v.strip().lower()


class UserResponse(BaseModel):
    """Public/authenticated user profile representation."""

    id: str
    email: str
    display_name: str
    avatar_url: Optional[str] = None
    bio: str = ""
    country_code: str = "NG"
    preferred_lang: str = "en"
    sub_tier: str = "free"
    sub_expires_at: Optional[str] = None
    is_verified_filmmaker: bool = False
    is_editor: bool = False
    is_admin: bool = False
    created_at: Optional[str] = None


class TokenResponse(BaseModel):
    """Authentication response containing user info and token metadata."""

    access_token: str
    token_type: str = "bearer"
    user: UserResponse
