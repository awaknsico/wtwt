"""FastAPI application instance and router registration for WTWT API."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import CORS_ALLOWED_ORIGINS
from routers import (
    auth,
    catalog,
    circles,
    health,
    moderation,
    reviews,
    submissions,
    subscriptions,
    users,
    watch_parties,
    webhooks,
    youtube_actions,
)

app = FastAPI(
    title="WTWT API",
    version="0.1.0",
    docs_url=None,
    redoc_url=None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix="/api/health", tags=["Health"])
app.include_router(auth.router, prefix="/api/auth", tags=["Auth"])
app.include_router(catalog.router, prefix="/api/catalog", tags=["Catalog"])
app.include_router(reviews.router, prefix="/api/catalog", tags=["Reviews"])
app.include_router(circles.router, prefix="/api/circles", tags=["Circles"])
app.include_router(submissions.router, prefix="/api/submissions", tags=["Submissions"])
app.include_router(watch_parties.router, prefix="/api/watch-parties", tags=["Watch Parties"])
app.include_router(youtube_actions.router, prefix="/api/youtube", tags=["YouTube Actions"])
app.include_router(subscriptions.router, prefix="/api/subscriptions", tags=["Subscriptions"])
app.include_router(users.router, prefix="/api/users", tags=["Users"])
app.include_router(moderation.router, prefix="/api/moderation", tags=["Moderation"])
app.include_router(webhooks.router, prefix="/api/webhooks", tags=["Webhooks"])
