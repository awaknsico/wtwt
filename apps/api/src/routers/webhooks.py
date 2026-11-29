"""External webhook handlers (Paystack payment and subscription lifecycle events)."""

import json

from fastapi import APIRouter, HTTPException, Request, status

from db.d1 import get_db
from env import get_env
from models.common import SuccessResponse
from services.payment_service import PaystackService

router = APIRouter()


@router.post("/paystack", response_model=SuccessResponse)
async def paystack_webhook(request: Request) -> SuccessResponse:
    """Verify Paystack HMAC-SHA512 signature and process subscription events."""
    raw_body = await request.body()
    signature = request.headers.get("x-paystack-signature", "")

    env = get_env(request)
    paystack = PaystackService(env)
    if not paystack.verify_webhook(raw_body, signature):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Paystack webhook signature",
        )

    try:
        event = json.loads(raw_body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid JSON payload",
        ) from exc

    db = get_db(env)
    await paystack.handle_event(db, event)
    return SuccessResponse(message="Webhook processed")
