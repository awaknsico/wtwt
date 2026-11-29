"""Paystack payment initialization, webhook verification, and subscription lifecycle."""

import hashlib
import hmac
from typing import Any, Dict, Optional

import httpx

from config import get_secret
from db.d1 import D1Client

PAYSTACK_API_BASE = "https://api.paystack.co"


class PaystackService:
    """Service wrapper for Paystack transactions and webhook processing."""

    def __init__(self, env: Any) -> None:
        self.env = env
        self.secret_key = get_secret(env, "PAYSTACK_SECRET_KEY", "")

    async def initialize_transaction(
        self,
        email: str,
        amount_kobo: int,
        plan_code: Optional[str] = None,
        callback_url: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Initialize a Paystack checkout transaction."""
        payload: Dict[str, Any] = {
            "email": email,
            "amount": amount_kobo,
        }
        if plan_code:
            payload["plan"] = plan_code
        if callback_url:
            payload["callback_url"] = callback_url
        if metadata:
            payload["metadata"] = metadata

        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                f"{PAYSTACK_API_BASE}/transaction/initialize",
                headers={
                    "Authorization": f"Bearer {self.secret_key}",
                    "Content-Type": "application/json",
                },
                json=payload,
            )
            resp.raise_for_status()
            return resp.json()

    def verify_webhook(self, raw_body: bytes, signature: str) -> bool:
        """Verify Paystack x-paystack-signature using HMAC-SHA512."""
        if not self.secret_key or not signature:
            return False
        expected = hmac.new(
            self.secret_key.encode("utf-8"),
            raw_body,
            hashlib.sha512,
        ).hexdigest()
        return hmac.compare_digest(expected, signature)

    async def handle_event(self, db: D1Client, event: Dict[str, Any]) -> None:
        """Process Paystack subscription lifecycle webhook events."""
        event_type = event.get("event")
        data = event.get("data", {})

        if event_type == "charge.success":
            reference = data.get("reference")
            if reference:
                await db.run(
                    "UPDATE payment_transactions SET status = 'success', updated_at = datetime('now') "
                    "WHERE paystack_reference = ?",
                    [reference],
                )
        elif event_type == "subscription.create":
            sub_code = data.get("subscription_code")
            customer_code = data.get("customer", {}).get("customer_code")
            if sub_code:
                await db.run(
                    "UPDATE subscriptions SET status = 'active', paystack_customer_code = ?, "
                    "updated_at = datetime('now') WHERE paystack_sub_code = ?",
                    [customer_code, sub_code],
                )
        elif event_type == "subscription.disable":
            sub_code = data.get("subscription_code")
            if sub_code:
                await db.run(
                    "UPDATE subscriptions SET status = 'cancelled', updated_at = datetime('now') "
                    "WHERE paystack_sub_code = ?",
                    [sub_code],
                )
        elif event_type == "invoice.payment_failed":
            sub_code = data.get("subscription", {}).get("subscription_code")
            if sub_code:
                await db.run(
                    "UPDATE subscriptions SET status = 'past_due', updated_at = datetime('now') "
                    "WHERE paystack_sub_code = ?",
                    [sub_code],
                )
