"""Cloudflare Python Worker entry point for WTWT API.

Uses the Cloudflare Workers Python SDK (`workers.WorkerEntrypoint` + `asgi.fetch`)
to serve the FastAPI application directly on Cloudflare's workerd runtime.
"""

import os
import sys

# Ensure vendored pure-Python packages (src/vendor) are importable in workerd.
_VENDOR_DIR = os.path.join(os.path.dirname(__file__), "vendor")
if os.path.isdir(_VENDOR_DIR) and _VENDOR_DIR not in sys.path:
    sys.path.insert(0, _VENDOR_DIR)

import asgi  # noqa: E402
from workers import WorkerEntrypoint  # noqa: E402

from main import app  # noqa: E402


class Default(WorkerEntrypoint):
    """Cloudflare Python Worker entrypoint delegating HTTP requests to FastAPI."""

    async def fetch(self, request):
        """Handle incoming HTTP requests via the built-in ASGI bridge."""
        return await asgi.fetch(app, request, self.env)

    async def scheduled(self, controller, env, ctx):
        """Handle Cloudflare Cron Triggers."""
        from jobs.cron_handler import handle_cron

        await handle_cron(controller, self.env, ctx)

    async def queue(self, batch, env, ctx):
        """Handle Cloudflare Queue consumer batches."""
        from jobs.queue_consumer import handle_batch

        await handle_batch(batch, self.env, ctx)
