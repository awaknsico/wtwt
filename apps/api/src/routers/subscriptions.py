"""Subscriptions and Paystack checkout initialization router."""

from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException, Request, status

from middleware.auth import require_auth
from models.common import SuccessResponse
from models.subscription import (
    InitializePaymentRequest,
    PlanResponse,
    SubscriptionStatusResponse,
)

router = APIRouter()


@router.get("/plans", response_model=List[PlanResponse])
async def list_subscription_plans(request: Request):
    """List active subscription plans."""
    # TODO: Query subscription_plans where is_active = 1
    return []


@router.post("/initialize")
async def initialize_subscription_payment(
    payload: InitializePaymentRequest,
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Initialize a Paystack transaction for a subscription plan."""
    # TODO: Look up plan in D1, create pending payment_transactions row, call PaystackService
    raise HTTPException(status_code=status.HTTP_501_NOT_IMPLEMENTED, detail="Not implemented")


@router.get("/status", response_model=SubscriptionStatusResponse)
async def get_subscription_status(
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Return the authenticated user's current subscription status."""
    # TODO: Query subscriptions table for user_id
    return SubscriptionStatusResponse(sub_tier=user.get("sub_tier", "free"))


@router.post("/cancel", response_model=SuccessResponse)
async def cancel_subscription(
    request: Request,
    user: Dict[str, Any] = Depends(require_auth),
):
    """Cancel the authenticated user's active subscription."""
    # TODO: Cancel on Paystack and update subscriptions.status = 'cancelled' in D1
    return SuccessResponse(ok=True, message="Subscription cancelled")
