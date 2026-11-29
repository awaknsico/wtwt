"""Subscription plans and Paystack payment Pydantic v1 models."""

from typing import Optional

from pydantic import BaseModel


class PlanResponse(BaseModel):
    """Subscription plan representation."""

    id: str
    name: str
    tier: str
    billing_period: str
    amount_ngn: int
    paystack_plan_code: str
    is_active: bool = True


class InitializePaymentRequest(BaseModel):
    """Initialize a Paystack subscription payment."""

    plan_id: str
    callback_url: Optional[str] = None


class SubscriptionStatusResponse(BaseModel):
    """Current user subscription status."""

    sub_tier: str
    status: Optional[str] = None
    plan_id: Optional[str] = None
    current_period_start: Optional[str] = None
    current_period_end: Optional[str] = None
