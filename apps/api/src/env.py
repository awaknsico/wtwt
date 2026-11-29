"""Cloudflare Worker environment accessor.

With the workers-py ASGI bridge, Cloudflare bindings (D1, KV, R2,
Queues, secrets, etc.) are injected into the ASGI scope as
``request.scope["env"]`` on every request.

This module provides a single helper so every router/middleware
uses the same access path.
"""

from typing import Any

from fastapi import Request


def get_env(request: Request) -> Any:
    """Return the Cloudflare Worker env bindings from the ASGI scope."""
    return request.scope.get("env")
