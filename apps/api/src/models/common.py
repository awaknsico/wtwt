"""Shared Pydantic v1 response models."""

from typing import Any, Generic, List, Optional, TypeVar

from pydantic import BaseModel
from pydantic.generics import GenericModel

T = TypeVar("T")


class PaginatedResponse(GenericModel, Generic[T]):
    """Generic paginated list response."""

    items: List[T]
    total: int
    page: int
    limit: int
    has_more: bool


class ErrorResponse(BaseModel):
    """Standard error payload."""

    detail: str
    code: Optional[str] = None


class SuccessResponse(BaseModel):
    """Standard success payload."""

    ok: bool = True
    message: Optional[str] = None
    data: Optional[Any] = None
