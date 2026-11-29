"""Pagination helpers and generic paginated response model."""

from typing import Generic, List, Tuple, TypeVar

from pydantic.generics import GenericModel

from config import DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT

T = TypeVar("T")


def paginate(page: int = DEFAULT_PAGE, limit: int = DEFAULT_LIMIT) -> Tuple[int, int]:
    """Normalize page/limit values and return (offset, clamped_limit)."""
    safe_page = max(1, page)
    safe_limit = max(1, min(limit, MAX_LIMIT))
    offset = (safe_page - 1) * safe_limit
    return offset, safe_limit


class PaginatedResponse(GenericModel, Generic[T]):
    """Standard paginated list response."""

    items: List[T]
    total: int
    page: int
    limit: int
    has_more: bool
