# WTWT — Production Implementation Plan
## A Nigerian-First Curated Indie Film & Watch-Party Platform on Cloudflare

> **Version:** 1.0 · **Date:** 2026-11-27 · **Target Audience:** Engineering team (5 editors/admins at launch, scaling to 100 concurrent users, 10-person watch parties → 500)

---

## Table of Contents
1. [Executive Summary & Product Strategy](#1-executive-summary--product-strategy)
2. [System Architecture](#2-system-architecture)
3. [Repository Layout & Configuration](#3-repository-layout--configuration)
4. [D1 Database Schema & Migration Plan](#4-d1-database-schema--migration-plan)
5. [Python Worker API Contract & Module Structure](#5-python-worker-api-contract--module-structure)
6. [Durable Object Watch Party Sync Protocol](#6-durable-object-watch-party-sync-protocol)
7. [Frontend Build Plan](#7-frontend-build-plan)
8. [Phased Implementation Roadmap](#8-phased-implementation-roadmap)
9. [Appendix: Pyodide / Python Workers Constraints](#9-appendix-pyodide--python-workers-constraints)

---

## 1. Executive Summary & Product Strategy

### The Problem
YouTube is the world's largest video platform, but its algorithmic, ad-saturated, engagement-maximizing design is hostile to cinephiles and indie filmmakers — especially in Nigeria, where Nollywood and pan-African cinema are booming but discovery is fractured across dozens of YouTube channels, Instagram pages, and WhatsApp groups with no quality curation.

### The Solution — WTWT
A **curated discovery + social layer on top of YouTube** for cinephiles and filmmakers. Videos stay on YouTube; WTWT provides:
- **Curated catalog** with editorial quality control, content warnings, provenance verification
- **Circles** (thematic communities) for discussion and social discovery
- **Synchronized watch parties** for communal viewing (a core Nigerian social behaviour)
- **Filmmaker submissions** with IP verification and an editorial approval pipeline
- **Algorithmic recommendations** tuned to African cinema (Phase 1), Gemini AI recommendations (Phase 2)

### Nigerian-First Design Principles

| Principle | Implementation |
|-----------|---------------|
| **Mobile-first** | 70%+ of Nigerian internet is mobile. All layouts start at 320px. Skeleton screens, lazy loading, no layout shift. |
| **Low-bandwidth tolerant** | Compressed thumbnails via R2 + Cloudflare Image Resizing. YouTube embeds load on tap (façade pattern). Data-saver mode toggle. |
| **Naira pricing** | ₦ display, weekly billing option (common in Nigerian fintech). Paystack primary, Flutterwave fallback. |
| **Communal culture** | Watch parties, Circles, and social features front-and-center. Watch party invites shareable via WhatsApp deep links. |
| **Local content taxonomy** | Nollywood eras, Kannywood, Yoruba/Igbo/Hausa language tags, Nigerian film festival selections (AFRIFF, AMVCA). |
| **Pidgin English** | Optional UI language alongside English and French (for West African francophone audience). |
| **Cloudflare edge** | Sub-50ms TTFB in Lagos via Cloudflare's African PoPs (Lagos, Johannesburg, Nairobi, Mombasa, Maputo). |

### Monetization Model

| Tier | Price | Features |
|------|-------|----------|
| **Free** | ₦0 | Browse catalog, watch embeds, join 3 Circles, basic search. Ad-supported (interstitial between pages). |
| **Premium Weekly** | ₦500/wk | Ad-free, unlimited Circles, create watch parties (10 viewers), personalised recommendations, watch history. |
| **Premium Monthly** | ₦1,500/mo | Same as weekly at a discount. |
| **Premium Annual** | ₦15,000/yr | Same at further discount. |
| **Filmmaker Monthly** | ₦3,000/mo | All Premium + host premiere watch parties (50 viewers), submission analytics, verified badge, curator marketplace listings. |
| **Filmmaker Annual** | ₦30,000/yr | Same at discount. |

**Future revenue:** Curator marketplace (paid curated playlists), B2B licensing (film festivals, schools).

---

## 2. System Architecture

### 2.1 ASCII Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              USER (Browser / Mobile PWA)                        │
│                                                                                 │
│  React 19 + TypeScript + Vite + Tailwind v4                                     │
│  ┌──────────────┐  ┌──────────────────┐  ┌──────────────────────────────────┐   │
│  │ REST fetch() │  │  WebSocket (WS)  │  │ YouTube Embed / IFrame Player API│   │
│  └──────┬───────┘  └────────┬─────────┘  └──────────────────────────────────┘   │
└─────────┼──────────────────┼────────────────────────────────────────────────────┘
          │                  │
          │ HTTPS            │ WSS
          ▼                  ▼
┌─────────────────┐  ┌─────────────────────────────────────────┐
│  Cloudflare CDN │  │  wtwt-realtime  (TypeScript Worker)     │
│  Static Assets  │  │  ┌───────────────────────────────────┐  │
│  (Vite build)   │  │  │  WatchPartyRoom (Durable Object)  │  │
│                 │  │  │  · WebSocket Hibernation API       │  │
│                 │  │  │  · Transactional Storage            │  │
│                 │  │  │  · Periodic D1 persistence          │  │
│                 │  │  └───────────────────────────────────┘  │
└─────────────────┘  └──────────────┬──────────────────────────┘
                                    │
         ┌──────────────────────────┼──────────────────────────┐
         │  Service Binding         │  D1 Binding              │
         ▼                          ▼                          │
┌────────────────────────────────────────────────────────┐     │
│  wtwt-api  (Python Worker — FastAPI on Pyodide)        │     │
│                                                        │     │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │     │
│  │ Auth     │ │ Catalog  │ │ Circles  │ │ Reviews  │  │     │
│  │ Router   │ │ Router   │ │ Router   │ │ Router   │  │     │
│  ├──────────┤ ├──────────┤ ├──────────┤ ├──────────┤  │     │
│  │Submissn. │ │ YouTube  │ │ Subscrip │ │Moderatn. │  │     │
│  │ Router   │ │ Actions  │ │ Router   │ │ Router   │  │     │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘  │     │
│                                                        │     │
│  Middleware: JWT Auth · Rate Limit · CORS · Access     │     │
│  Services:  Recommendation · Payment · YouTube · Mod   │     │
│                                                        │     │
│  ┌────────────────────────────────────────────────────┐│     │
│  │  Bindings                                          ││     │
│  │  ┌─────┐  ┌──────┐  ┌────┐  ┌───────┐  ┌───────┐ ││     │
│  │  │ D1  │  │  KV  │  │ R2 │  │Queues │  │Service│ ││     │
│  │  │ DB  │  │CACHE │  │STOR│  │TASK_Q │  │RTIME  │ ││     │
│  │  └──┬──┘  └──┬───┘  └─┬──┘  └───┬───┘  └───┬───┘ ││     │
│  └─────┼────────┼────────┼─────────┼───────────┼─────┘│     │
└────────┼────────┼────────┼─────────┼───────────┼──────┘     │
         │        │        │         │           │             │
         ▼        ▼        ▼         ▼           │             │
┌──────────┐ ┌────────┐ ┌──────┐ ┌────────┐     │             │
│Cloudflare│ │  KV    │ │  R2  │ │Queues  │     │             │
│    D1    │ │Namespcs│ │Bucket│ │Consumer│     │             │
│ (SQLite) │ │        │ │      │ │(Python │     │             │
│          │ │·CACHE  │ │·thumbs││ Worker)│     │             │
│ 30+      │ │·SESSNS │ │·avatrs││        │     │             │
│ tables   │ │·QUOTA  │ │·docs │ │·YT meta│     │             │
│          │ │        │ │      │ │·Notifs │     │             │
└──────────┘ └────────┘ └──────┘ │·Submssn│     │             │
                                 └────────┘     │             │
                                                │             │
   ┌──────────────────────┐                     │             │
   │  Cron Triggers       │─────────────────────┘             │
   │  (on wtwt-api)       │                                   │
   │                      │                                   │
   │  · 0 0 * * *  Reset YouTube quota                        │
   │  · */15 * * * *  Trending recalc                         │
   │  · 0 3 * * *  Session cleanup                            │
   │  · 0 6 * * 1  Weekly digest                              │
   └──────────────────────┘                                   │
                                                              │
   ┌──────────────────────┐                                   │
   │  External APIs       │                                   │
   │  (via httpx)         │                                   │
   │                      │                                   │
   │  · YouTube Data v3   │                                   │
   │  · Paystack REST     │                                   │
   │  · Google OAuth 2.0  │                                   │
   └──────────────────────┘                                   │
                                                              │
   ┌──────────────────────┐                                   │
   │  Cloudflare Access   │                                   │
   │  (Zero Trust)        │                                   │
   │                      │                                   │
   │  · /api/admin/*      │                                   │
   │  · 5 editors/admins  │                                   │
   └──────────────────────┘
```

### 2.2 Service Topology

| Service | Runtime | Purpose |
|---------|---------|---------|
| `wtwt-api` | Python Worker (Pyodide + FastAPI) | All REST endpoints, cron handlers, queue consumers, auth, business logic |
| `wtwt-realtime` | TypeScript Worker + Durable Object | WebSocket watch party rooms with hibernation |
| Cloudflare CDN | Static Assets | Serves Vite-built React frontend |
| D1 `wtwt-db` | SQLite at edge | Primary datastore (all entities) |
| KV `CACHE` | Key-Value | Catalog read cache, trending scores, recommendation cache |
| KV `SESSIONS` | Key-Value | Refresh token metadata, rate limit counters |
| KV `QUOTA` | Key-Value | YouTube API daily quota tracking |
| R2 `wtwt-storage` | Object Storage | Avatars, custom thumbnails, IP proof documents |
| Queue `wtwt-tasks` | Cloudflare Queues | Background: YT metadata refresh, notifications, submission processing |
| Cron Triggers | On `wtwt-api` | Scheduled: quota reset, trending recalc, session cleanup, digests |
| Cloudflare Access | Zero Trust | Protects `/api/admin/*` routes for 5 editors |

### 2.3 Request Flow (Typical)

**REST API call:**
```
Browser → Cloudflare Edge → wtwt-api (Python Worker)
  → JWT validation (from HttpOnly cookie)
  → FastAPI router
  → D1 query (parameterized SQL)
  → optional KV cache read/write
  → JSON response
```

**Watch Party join:**
```
Browser → Cloudflare Edge → wtwt-realtime (TS Worker)
  → Durable Object stub lookup by party ID
  → WebSocket upgrade → WatchPartyRoom DO
  → Hibernation API: webSocketMessage / webSocketClose handlers
  → Periodic state persistence → D1
```

**Background job:**
```
wtwt-api (REST handler) → Queue producer (TASK_QUEUE.send())
  → Queue consumer (same wtwt-api worker, different handler)
  → httpx call to YouTube Data API
  → D1 write
```

---

## 3. Repository Layout & Configuration

### 3.1 Monorepo Structure

```
wtwt/
├── README.md
├── package.json                  # Workspace root (npm/pnpm workspaces)
├── pnpm-workspace.yaml
├── turbo.json                    # Turborepo: build/dev/deploy scripts
├── .gitignore
├── .nvmrc                        # Node 20 LTS
│
├── apps/
│   ├── web/                      # ── React 19 Frontend ──
│   │   ├── public/
│   │   │   ├── favicon.ico
│   │   │   ├── manifest.json     # PWA manifest
│   │   │   └── sw.js             # Service worker (offline shell)
│   │   ├── src/
│   │   │   ├── main.tsx          # Entry point
│   │   │   ├── App.tsx           # Router + providers
│   │   │   ├── api/              # REST & WS clients
│   │   │   │   ├── client.ts     # Base fetch wrapper (auth, retry)
│   │   │   │   ├── catalog.ts
│   │   │   │   ├── auth.ts
│   │   │   │   ├── circles.ts
│   │   │   │   ├── reviews.ts
│   │   │   │   ├── submissions.ts
│   │   │   │   ├── subscriptions.ts
│   │   │   │   ├── users.ts
│   │   │   │   └── watch-party.ts  # WS + REST
│   │   │   ├── components/
│   │   │   │   ├── ui/           # Primitives (Button, Card, Modal, etc.)
│   │   │   │   ├── catalog/      # FilmCard, FilmGrid, FilterBar, etc.
│   │   │   │   ├── circles/      # CircleCard, PostThread, etc.
│   │   │   │   ├── watch-party/  # PlayerSync, ChatPanel, ViewerList
│   │   │   │   ├── auth/         # LoginForm, RegisterForm, OAuthButton
│   │   │   │   ├── submissions/  # SubmissionForm, ProofUpload
│   │   │   │   └── layout/       # Header, Footer, Sidebar, MobileNav
│   │   │   ├── hooks/
│   │   │   │   ├── useAuth.ts
│   │   │   │   ├── useCatalog.ts
│   │   │   │   ├── useWatchParty.ts  # WebSocket hook
│   │   │   │   ├── useInfiniteScroll.ts
│   │   │   │   └── useDataSaver.ts
│   │   │   ├── pages/
│   │   │   │   ├── Home.tsx
│   │   │   │   ├── Catalog.tsx
│   │   │   │   ├── FilmDetail.tsx
│   │   │   │   ├── Circles.tsx
│   │   │   │   ├── CircleDetail.tsx
│   │   │   │   ├── WatchParty.tsx
│   │   │   │   ├── Profile.tsx
│   │   │   │   ├── Submit.tsx
│   │   │   │   ├── Pricing.tsx
│   │   │   │   ├── Admin/        # Protected by Cloudflare Access
│   │   │   │   │   ├── Dashboard.tsx
│   │   │   │   │   ├── CurationQueue.tsx
│   │   │   │   │   ├── DMCAClaims.tsx
│   │   │   │   │   └── Reports.tsx
│   │   │   │   ├── Login.tsx
│   │   │   │   └── Register.tsx
│   │   │   ├── store/            # Zustand (lightweight, no Redux)
│   │   │   │   ├── authStore.ts
│   │   │   │   ├── catalogStore.ts
│   │   │   │   └── watchPartyStore.ts
│   │   │   ├── types/
│   │   │   │   └── index.ts      # Re-exports from @wtwt/shared-types
│   │   │   ├── utils/
│   │   │   │   ├── format.ts     # Naira formatting, date, etc.
│   │   │   │   ├── youtube.ts    # Façade loader, IFrame API helpers
│   │   │   │   └── constants.ts
│   │   │   └── i18n/
│   │   │       ├── en.json
│   │   │       ├── pcm.json      # Nigerian Pidgin
│   │   │       └── fr.json
│   │   ├── index.html
│   │   ├── vite.config.ts
│   │   ├── tailwind.config.ts
│   │   ├── tsconfig.json
│   │   └── package.json
│   │
│   ├── api/                      # ── Python FastAPI Worker ──
│   │   ├── src/
│   │   │   ├── entry.py          # Cloudflare Worker fetch handler → ASGI bridge
│   │   │   ├── main.py           # FastAPI() app definition + router includes
│   │   │   ├── config.py         # Env var & binding accessors
│   │   │   ├── asgi_bridge.py    # Workers Request ↔ ASGI adapter
│   │   │   │
│   │   │   ├── routers/
│   │   │   │   ├── __init__.py
│   │   │   │   ├── auth.py       # /api/auth/*
│   │   │   │   ├── catalog.py    # /api/catalog/*
│   │   │   │   ├── circles.py    # /api/circles/*
│   │   │   │   ├── reviews.py    # /api/catalog/{id}/reviews/*
│   │   │   │   ├── submissions.py# /api/submissions/*
│   │   │   │   ├── watch_parties.py # /api/watch-parties/*
│   │   │   │   ├── youtube_actions.py # /api/youtube/*
│   │   │   │   ├── subscriptions.py   # /api/subscriptions/*
│   │   │   │   ├── users.py      # /api/users/*
│   │   │   │   ├── moderation.py # /api/admin/*
│   │   │   │   ├── webhooks.py   # /api/webhooks/paystack
│   │   │   │   └── health.py     # /api/health
│   │   │   │
│   │   │   ├── models/           # Pydantic v1 models (request/response)
│   │   │   │   ├── __init__.py
│   │   │   │   ├── auth.py
│   │   │   │   ├── film.py
│   │   │   │   ├── circle.py
│   │   │   │   ├── review.py
│   │   │   │   ├── watch_party.py
│   │   │   │   ├── submission.py
│   │   │   │   ├── subscription.py
│   │   │   │   ├── user.py
│   │   │   │   └── common.py     # Pagination, error responses
│   │   │   │
│   │   │   ├── services/
│   │   │   │   ├── __init__.py
│   │   │   │   ├── auth_service.py       # OAuth flow, JWT, password hashing
│   │   │   │   ├── catalog_service.py    # Film CRUD, search, trending
│   │   │   │   ├── recommendation.py     # Algorithmic recs (Phase 1)
│   │   │   │   ├── youtube_service.py    # YouTube Data API v3 via httpx
│   │   │   │   ├── payment_service.py    # Paystack integration
│   │   │   │   ├── moderation_service.py # Reports, DMCA
│   │   │   │   └── upload_service.py     # R2 presigned URL generation
│   │   │   │
│   │   │   ├── db/
│   │   │   │   ├── __init__.py
│   │   │   │   ├── d1.py         # D1 async query helper (wraps env.DB)
│   │   │   │   └── queries/      # Named SQL query files
│   │   │   │       ├── catalog.sql
│   │   │   │       ├── circles.sql
│   │   │   │       ├── auth.sql
│   │   │   │       └── recommendations.sql
│   │   │   │
│   │   │   ├── middleware/
│   │   │   │   ├── __init__.py
│   │   │   │   ├── auth.py       # JWT extraction + validation
│   │   │   │   ├── rate_limit.py # KV-based per-IP / per-user
│   │   │   │   ├── cors.py
│   │   │   │   └── access.py     # Cloudflare Access JWT check
│   │   │   │
│   │   │   ├── jobs/             # Queue consumer + cron handlers
│   │   │   │   ├── __init__.py
│   │   │   │   ├── queue_consumer.py
│   │   │   │   ├── cron_handler.py
│   │   │   │   ├── youtube_refresh.py
│   │   │   │   └── quota_reset.py
│   │   │   │
│   │   │   └── utils/
│   │   │       ├── __init__.py
│   │   │       ├── jwt.py        # PyJWT wrapper (HS256)
│   │   │       ├── crypto.py     # PBKDF2-SHA256 password hashing
│   │   │       ├── pagination.py
│   │   │       └── validators.py
│   │   │
│   │   ├── migrations/
│   │   │   ├── 0001_initial_auth.sql
│   │   │   ├── 0002_catalog.sql
│   │   │   ├── 0003_circles.sql
│   │   │   ├── 0004_reviews.sql
│   │   │   ├── 0005_submissions.sql
│   │   │   ├── 0006_watch_parties.sql
│   │   │   ├── 0007_subscriptions.sql
│   │   │   ├── 0008_moderation.sql
│   │   │   └── 0009_marketplace.sql
│   │   │
│   │   ├── tests/
│   │   │   ├── test_auth.py
│   │   │   ├── test_catalog.py
│   │   │   └── ...
│   │   │
│   │   ├── wrangler.toml
│   │   ├── pyproject.toml
│   │   └── requirements.txt
│   │
│   └── realtime/                 # ── TypeScript Durable Object Worker ──
│       ├── src/
│       │   ├── index.ts          # Worker entrypoint + DO class export
│       │   ├── watch-party-room.ts  # WatchPartyRoom Durable Object
│       │   ├── protocol.ts       # Message type definitions
│       │   └── types.ts
│       ├── wrangler.toml
│       ├── tsconfig.json
│       └── package.json
│
├── packages/
│   └── shared-types/             # Shared TypeScript types
│       ├── src/
│       │   ├── api.ts            # REST API request/response shapes
│       │   ├── watch-party.ts    # WebSocket message types
│       │   ├── film.ts
│       │   ├── user.ts
│       │   └── index.ts
│       ├── tsconfig.json
│       └── package.json
│
├── scripts/
│   ├── setup.sh                  # One-time project setup
│   ├── deploy.sh                 # Deploy all workers
│   ├── migrate.sh                # Run D1 migrations
│   └── seed.sql                  # Sample data for dev
│
└── docs/
    ├── architecture.md
    ├── api-reference.md
    └── deployment.md
```

### 3.2 `apps/api/wrangler.toml` — Python Worker

```toml
name = "wtwt-api"
main = "src/entry.py"
compatibility_date = "2024-12-01"
compatibility_flags = ["python_workers"]

# ── Bindings ──

[[d1_databases]]
binding = "DB"
database_name = "wtwt-db"
database_id = "<your-d1-database-id>"

[[kv_namespaces]]
binding = "CACHE"
id = "<kv-cache-id>"
preview_id = "<kv-cache-preview-id>"

[[kv_namespaces]]
binding = "SESSIONS"
id = "<kv-sessions-id>"
preview_id = "<kv-sessions-preview-id>"

[[kv_namespaces]]
binding = "QUOTA"
id = "<kv-quota-id>"
preview_id = "<kv-quota-preview-id>"

[[r2_buckets]]
binding = "STORAGE"
bucket_name = "wtwt-storage"

[[queues.producers]]
binding = "TASK_QUEUE"
queue = "wtwt-tasks"

[[queues.consumers]]
queue = "wtwt-tasks"
max_batch_size = 10
max_batch_timeout = 30

[[services]]
binding = "REALTIME"
service = "wtwt-realtime"

# ── Cron Triggers ──
[triggers]
crons = [
  "0 0 * * *",      # 00:00 UTC — Reset YouTube API quota
  "*/15 * * * *",    # Every 15 min — Recalculate trending scores
  "0 3 * * *",       # 03:00 UTC — Clean expired sessions & tokens
  "0 6 * * 1",       # 06:00 UTC Monday — Weekly digest queue
]

# ── Secrets (set via `wrangler secret put`) ──
# JWT_SECRET
# GOOGLE_CLIENT_ID
# GOOGLE_CLIENT_SECRET
# YOUTUBE_API_KEY
# PAYSTACK_SECRET_KEY
# PAYSTACK_WEBHOOK_SECRET

# ── Environment Overrides ──
[env.staging]
name = "wtwt-api-staging"
vars = { ENVIRONMENT = "staging" }

[env.production]
name = "wtwt-api"
vars = { ENVIRONMENT = "production" }
```

### 3.3 `apps/api/pyproject.toml`

```toml
[project]
name = "wtwt-api"
version = "0.1.0"
requires-python = ">=3.12"
# All deps must be PURE PYTHON — no C extensions
dependencies = [
  "fastapi>=0.104.0,<1.0",
  "pydantic>=1.10,<2.0",    # v1 — pure Python (v2 uses Rust pydantic-core)
  "httpx>=0.27,<1.0",
  "PyJWT>=2.8,<3.0",
  "python-multipart>=0.0.6", # Form/file parsing for FastAPI
]

[tool.pytest.ini_options]
testpaths = ["tests"]
```

> [!WARNING]
> **Pydantic v1 only.** Pydantic v2 ships `pydantic-core` (compiled Rust). It will fail to import on Pyodide. Pin `pydantic>=1.10,<2.0`. If Cloudflare later ships a pre-compiled `pydantic-core` Pyodide wheel, you can upgrade.

### 3.4 `apps/realtime/wrangler.toml` — Durable Object Worker

```toml
name = "wtwt-realtime"
main = "src/index.ts"
compatibility_date = "2024-12-01"

[durable_objects]
bindings = [
  { name = "WATCH_PARTY_ROOM", class_name = "WatchPartyRoom" }
]

[[migrations]]
tag = "v1"
new_classes = ["WatchPartyRoom"]

[[d1_databases]]
binding = "DB"
database_name = "wtwt-db"
database_id = "<your-d1-database-id>"

[[kv_namespaces]]
binding = "SESSIONS"
id = "<kv-sessions-id>"
```

### 3.5 `apps/web/vite.config.ts` (Key Parts)

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          ui: ['@headlessui/react'],  // Or your UI lib
        },
      },
    },
  },
  server: {
    proxy: {
      '/api': 'http://localhost:8787',   // wtwt-api dev
      '/ws':  'ws://localhost:8788',     // wtwt-realtime dev
    },
  },
});
```

### 3.6 Local Dev Workflow

```bash
# Terminal 1: Python API Worker
cd apps/api && npx wrangler dev --port 8787

# Terminal 2: Durable Object Worker
cd apps/realtime && npx wrangler dev --port 8788

# Terminal 3: React Frontend (Vite dev server)
cd apps/web && npm run dev  # Port 5173, proxies /api → 8787, /ws → 8788

# D1 Migrations (local)
npx wrangler d1 execute wtwt-db --local --file=migrations/0001_initial_auth.sql

# D1 Migrations (remote)
npx wrangler d1 execute wtwt-db --file=migrations/0001_initial_auth.sql
```

---

## 4. D1 Database Schema & Migration Plan

### 4.1 Schema Overview (Entity-Relationship)

```mermaid
erDiagram
    USERS ||--o{ OAUTH_CONNECTIONS : has
    USERS ||--o| USER_CREDENTIALS : has
    USERS ||--o{ REVIEWS : writes
    USERS ||--o{ CIRCLE_MEMBERS : joins
    USERS ||--o{ WATCH_HISTORY : records
    USERS ||--o{ SUBSCRIPTIONS : subscribes
    USERS ||--o{ IP_SUBMISSIONS : submits

    FILMS ||--o{ FILM_GENRES : tagged
    FILMS ||--o{ FILM_MOODS : tagged
    FILMS ||--o{ FILM_LANGUAGES : tagged
    FILMS ||--o{ FILM_WARNINGS : has
    FILMS ||--o{ REVIEWS : receives
    FILMS ||--o{ WATCH_HISTORY : viewed
    FILMS ||--o{ PLAYLIST_FILMS : listed

    CIRCLES ||--o{ CIRCLE_MEMBERS : contains
    CIRCLES ||--o{ CIRCLE_POSTS : contains
    CIRCLE_POSTS ||--o{ POST_REPLIES : has
    CIRCLE_POSTS ||--o{ POST_UPVOTES : receives

    WATCH_PARTIES ||--o{ WP_PLAYLIST_ITEMS : contains
    WATCH_PARTIES ||--o{ WP_CHAT_MESSAGES : has

    CURATED_PLAYLISTS ||--o{ PLAYLIST_FILMS : contains
```

### 4.2 Complete SQL Schema

#### Migration 0001: Auth & Users

```sql
-- 0001_initial_auth.sql

CREATE TABLE users (
  id              TEXT PRIMARY KEY,                -- UUID v4
  email           TEXT UNIQUE NOT NULL,
  display_name    TEXT NOT NULL,
  avatar_url      TEXT,                            -- External URL or R2 public URL
  avatar_r2_key   TEXT,                            -- R2 object key if self-hosted
  bio             TEXT DEFAULT '',
  country_code    TEXT DEFAULT 'NG',               -- ISO 3166-1 alpha-2
  preferred_lang  TEXT DEFAULT 'en',               -- en | pcm | fr
  sub_tier        TEXT DEFAULT 'free'
                    CHECK(sub_tier IN ('free','premium','filmmaker')),
  sub_expires_at  TEXT,                            -- ISO 8601 datetime
  is_verified_filmmaker INTEGER DEFAULT 0,
  is_editor       INTEGER DEFAULT 0,
  is_admin        INTEGER DEFAULT 0,
  created_at      TEXT DEFAULT (datetime('now')),
  updated_at      TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_sub_tier ON users(sub_tier);

CREATE TABLE user_credentials (
  user_id         TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  password_hash   TEXT NOT NULL,                   -- PBKDF2-SHA256
  salt            TEXT NOT NULL,
  created_at      TEXT DEFAULT (datetime('now')),
  updated_at      TEXT DEFAULT (datetime('now'))
);

CREATE TABLE oauth_connections (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider        TEXT NOT NULL CHECK(provider IN ('google','youtube')),
  provider_uid    TEXT NOT NULL,
  access_token    TEXT NOT NULL,                   -- Encrypted at rest
  refresh_token   TEXT,
  token_expires_at TEXT,
  scopes          TEXT,                            -- Space-separated scopes
  created_at      TEXT DEFAULT (datetime('now')),
  updated_at      TEXT DEFAULT (datetime('now')),
  UNIQUE(provider, provider_uid)
);

CREATE INDEX idx_oauth_user ON oauth_connections(user_id);

CREATE TABLE refresh_tokens (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash      TEXT NOT NULL UNIQUE,            -- SHA-256 of refresh token
  device_info     TEXT,
  expires_at      TEXT NOT NULL,
  created_at      TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_refresh_user ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_expires ON refresh_tokens(expires_at);
```

#### Migration 0002: Catalog

```sql
-- 0002_catalog.sql

CREATE TABLE genres (
  id    TEXT PRIMARY KEY,
  name  TEXT UNIQUE NOT NULL,
  slug  TEXT UNIQUE NOT NULL
);

CREATE TABLE moods (
  id    TEXT PRIMARY KEY,
  name  TEXT UNIQUE NOT NULL,
  slug  TEXT UNIQUE NOT NULL
);

CREATE TABLE languages (
  id    TEXT PRIMARY KEY,
  code  TEXT UNIQUE NOT NULL,     -- ISO 639-1 or custom (e.g., 'pcm' for Pidgin)
  name  TEXT NOT NULL
);

CREATE TABLE content_warnings (
  id    TEXT PRIMARY KEY,
  label TEXT UNIQUE NOT NULL,     -- e.g., 'violence', 'strong_language', 'nudity'
  description TEXT
);

CREATE TABLE films (
  id                  TEXT PRIMARY KEY,
  title               TEXT NOT NULL,
  slug                TEXT UNIQUE NOT NULL,
  description         TEXT,
  format              TEXT NOT NULL
                        CHECK(format IN ('short','feature','series','documentary')),
  provenance          TEXT NOT NULL
                        CHECK(provenance IN ('public_domain','licensed',
                                             'uploader_claimed','creative_commons')),
  youtube_video_id    TEXT,                          -- Single video or trailer
  youtube_playlist_id TEXT,                          -- For series
  youtube_channel_id  TEXT,
  youtube_title       TEXT,
  youtube_thumbnail   TEXT,                          -- YouTube's own thumbnail URL
  custom_thumbnail_r2 TEXT,                          -- R2 key for custom thumbnail
  duration_seconds    INTEGER,
  release_year        INTEGER,
  origin_country      TEXT DEFAULT 'NG',             -- ISO 3166-1
  nollywood_era       TEXT CHECK(nollywood_era IN
                        ('classic','golden_age','new_nollywood','contemporary',NULL)),
  director            TEXT,
  cast_names          TEXT,                          -- Comma-separated for simple search
  curator_rating      REAL CHECK(curator_rating BETWEEN 0.5 AND 5.0),
  avg_user_rating     REAL DEFAULT 0,
  review_count        INTEGER DEFAULT 0,
  view_count          INTEGER DEFAULT 0,             -- Platform view count (embed plays)
  trending_score      REAL DEFAULT 0,
  is_editors_pick     INTEGER DEFAULT 0,
  is_published        INTEGER DEFAULT 0,             -- Only published films visible in catalog
  published_at        TEXT,
  submitted_by        TEXT REFERENCES users(id),
  approved_by         TEXT REFERENCES users(id),
  created_at          TEXT DEFAULT (datetime('now')),
  updated_at          TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_films_format ON films(format) WHERE is_published = 1;
CREATE INDEX idx_films_provenance ON films(provenance) WHERE is_published = 1;
CREATE INDEX idx_films_trending ON films(trending_score DESC) WHERE is_published = 1;
CREATE INDEX idx_films_published ON films(is_published, published_at DESC);
CREATE INDEX idx_films_country ON films(origin_country) WHERE is_published = 1;
CREATE INDEX idx_films_youtube ON films(youtube_video_id);
CREATE INDEX idx_films_slug ON films(slug);

-- Full-text search (SQLite FTS5)
CREATE VIRTUAL TABLE films_fts USING fts5(
  title, description, director, cast_names, content=films, content_rowid=rowid
);

-- Junction tables
CREATE TABLE film_genres (
  film_id TEXT NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  genre_id TEXT NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
  PRIMARY KEY (film_id, genre_id)
);

CREATE TABLE film_moods (
  film_id TEXT NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  mood_id TEXT NOT NULL REFERENCES moods(id) ON DELETE CASCADE,
  PRIMARY KEY (film_id, mood_id)
);

CREATE TABLE film_languages (
  film_id     TEXT NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  language_id TEXT NOT NULL REFERENCES languages(id) ON DELETE CASCADE,
  role        TEXT DEFAULT 'audio' CHECK(role IN ('audio','subtitle')),
  PRIMARY KEY (film_id, language_id, role)
);

CREATE TABLE film_content_warnings (
  film_id    TEXT NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  warning_id TEXT NOT NULL REFERENCES content_warnings(id) ON DELETE CASCADE,
  PRIMARY KEY (film_id, warning_id)
);
```

#### Migration 0003: Circles & Community

```sql
-- 0003_circles.sql

CREATE TABLE circles (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  slug            TEXT UNIQUE NOT NULL,
  description     TEXT,
  cover_image_r2  TEXT,                    -- R2 key
  theme_genre_id  TEXT REFERENCES genres(id),
  is_official     INTEGER DEFAULT 0,       -- Platform-created vs user-created
  member_count    INTEGER DEFAULT 0,
  created_by      TEXT NOT NULL REFERENCES users(id),
  created_at      TEXT DEFAULT (datetime('now')),
  updated_at      TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_circles_slug ON circles(slug);

CREATE TABLE circle_members (
  circle_id   TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role        TEXT DEFAULT 'member' CHECK(role IN ('member','moderator','creator')),
  joined_at   TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (circle_id, user_id)
);

CREATE INDEX idx_circle_members_user ON circle_members(user_id);

CREATE TABLE circle_posts (
  id              TEXT PRIMARY KEY,
  circle_id       TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  author_id       TEXT NOT NULL REFERENCES users(id),
  title           TEXT,
  body            TEXT NOT NULL,
  attached_film_id TEXT REFERENCES films(id),
  status          TEXT DEFAULT 'approved'
                    CHECK(status IN ('approved','flagged','removed')),
  upvote_count    INTEGER DEFAULT 0,
  reply_count     INTEGER DEFAULT 0,
  created_at      TEXT DEFAULT (datetime('now')),
  updated_at      TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_posts_circle ON circle_posts(circle_id, created_at DESC);
CREATE INDEX idx_posts_author ON circle_posts(author_id);
CREATE INDEX idx_posts_status ON circle_posts(status);

CREATE TABLE post_replies (
  id          TEXT PRIMARY KEY,
  post_id     TEXT NOT NULL REFERENCES circle_posts(id) ON DELETE CASCADE,
  author_id   TEXT NOT NULL REFERENCES users(id),
  body        TEXT NOT NULL,
  status      TEXT DEFAULT 'approved'
                CHECK(status IN ('approved','flagged','removed')),
  created_at  TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_replies_post ON post_replies(post_id, created_at ASC);

CREATE TABLE post_upvotes (
  post_id     TEXT NOT NULL REFERENCES circle_posts(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (post_id, user_id)
);
```

#### Migration 0004: Reviews

```sql
-- 0004_reviews.sql

CREATE TABLE reviews (
  id          TEXT PRIMARY KEY,
  film_id     TEXT NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  author_id   TEXT NOT NULL REFERENCES users(id),
  rating      REAL NOT NULL CHECK(rating BETWEEN 0.5 AND 5.0),
  body        TEXT,
  is_spoiler  INTEGER DEFAULT 0,
  like_count  INTEGER DEFAULT 0,
  status      TEXT DEFAULT 'approved'
                CHECK(status IN ('approved','flagged','removed')),
  created_at  TEXT DEFAULT (datetime('now')),
  updated_at  TEXT DEFAULT (datetime('now')),
  UNIQUE(film_id, author_id)                    -- One review per user per film
);

CREATE INDEX idx_reviews_film ON reviews(film_id, created_at DESC);
CREATE INDEX idx_reviews_author ON reviews(author_id);

CREATE TABLE review_likes (
  review_id   TEXT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (review_id, user_id)
);
```

#### Migration 0005: IP Submissions & Curation

```sql
-- 0005_submissions.sql

CREATE TABLE ip_submissions (
  id                  TEXT PRIMARY KEY,
  submitter_id        TEXT NOT NULL REFERENCES users(id),
  title               TEXT NOT NULL,
  youtube_url         TEXT NOT NULL,
  youtube_video_id    TEXT,
  description         TEXT,
  format              TEXT NOT NULL
                        CHECK(format IN ('short','feature','series','documentary')),
  ip_type             TEXT NOT NULL
                        CHECK(ip_type IN ('copyright_owner','exclusive_license',
                                          'creative_commons','public_domain_curator')),
  proof_document_r2   TEXT,                -- R2 key for uploaded proof
  proof_notes         TEXT,
  status              TEXT DEFAULT 'pending'
                        CHECK(status IN ('pending','in_review','approved',
                                         'rejected','dmca_removed')),
  reviewer_id         TEXT REFERENCES users(id),
  reviewer_notes      TEXT,
  reviewed_at         TEXT,
  promoted_film_id    TEXT REFERENCES films(id),  -- Set when approved → published
  created_at          TEXT DEFAULT (datetime('now')),
  updated_at          TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_submissions_status ON ip_submissions(status, created_at ASC);
CREATE INDEX idx_submissions_submitter ON ip_submissions(submitter_id);

CREATE TABLE editor_sessions (
  id              TEXT PRIMARY KEY,
  editor_id       TEXT NOT NULL REFERENCES users(id),
  action          TEXT NOT NULL,                -- 'approve', 'reject', 'flag', etc.
  target_type     TEXT NOT NULL,                -- 'submission', 'film', 'post', etc.
  target_id       TEXT NOT NULL,
  details         TEXT,                         -- JSON blob with action details
  ip_address      TEXT,
  created_at      TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_editor_sessions_editor ON editor_sessions(editor_id, created_at DESC);
CREATE INDEX idx_editor_sessions_target ON editor_sessions(target_type, target_id);

CREATE TABLE dmca_claims (
  id              TEXT PRIMARY KEY,
  claimant_name   TEXT NOT NULL,
  claimant_email  TEXT NOT NULL,
  film_id         TEXT REFERENCES films(id),
  submission_id   TEXT REFERENCES ip_submissions(id),
  description     TEXT NOT NULL,
  proof_r2_key    TEXT,
  status          TEXT DEFAULT 'received'
                    CHECK(status IN ('received','reviewing','upheld',
                                     'rejected','counter_notice')),
  reviewer_id     TEXT REFERENCES users(id),
  resolved_at     TEXT,
  created_at      TEXT DEFAULT (datetime('now')),
  updated_at      TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_dmca_status ON dmca_claims(status);
```

#### Migration 0006: Watch Parties

```sql
-- 0006_watch_parties.sql

CREATE TABLE watch_parties (
  id                      TEXT PRIMARY KEY,
  title                   TEXT NOT NULL,
  host_id                 TEXT NOT NULL REFERENCES users(id),
  type                    TEXT DEFAULT 'standard'
                            CHECK(type IN ('standard','premiere')),
  status                  TEXT DEFAULT 'lobby'
                            CHECK(status IN ('lobby','live','ended')),
  max_viewers             INTEGER DEFAULT 10,
  current_index           INTEGER DEFAULT 0,
  is_playing              INTEGER DEFAULT 0,
  current_timestamp_secs  REAL DEFAULT 0,
  loop_playback           INTEGER DEFAULT 0,
  is_shuffled             INTEGER DEFAULT 0,
  auto_advance            INTEGER DEFAULT 1,
  intermission_delay_secs INTEGER DEFAULT 5,
  active_viewer_count     INTEGER DEFAULT 0,
  invite_code             TEXT UNIQUE,              -- Shareable code
  circle_id               TEXT REFERENCES circles(id),  -- If Circle watch party
  started_at              TEXT,
  ended_at                TEXT,
  created_at              TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_wp_host ON watch_parties(host_id);
CREATE INDEX idx_wp_status ON watch_parties(status);
CREATE INDEX idx_wp_invite ON watch_parties(invite_code);

CREATE TABLE wp_playlist_items (
  id              TEXT PRIMARY KEY,
  watch_party_id  TEXT NOT NULL REFERENCES watch_parties(id) ON DELETE CASCADE,
  film_id         TEXT NOT NULL REFERENCES films(id),
  position        INTEGER NOT NULL,
  added_by        TEXT REFERENCES users(id),
  created_at      TEXT DEFAULT (datetime('now')),
  UNIQUE(watch_party_id, position)
);

CREATE INDEX idx_wp_playlist ON wp_playlist_items(watch_party_id, position ASC);

CREATE TABLE wp_chat_messages (
  id              TEXT PRIMARY KEY,
  watch_party_id  TEXT NOT NULL REFERENCES watch_parties(id) ON DELETE CASCADE,
  sender_id       TEXT NOT NULL REFERENCES users(id),
  message         TEXT NOT NULL,
  timestamp_secs  REAL,                            -- Video timestamp when sent
  is_system       INTEGER DEFAULT 0,               -- System messages (join/leave)
  created_at      TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_wp_chat ON wp_chat_messages(watch_party_id, created_at ASC);
```

#### Migration 0007: Subscriptions & Payments

```sql
-- 0007_subscriptions.sql

CREATE TABLE subscription_plans (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,                   -- 'Premium Weekly', etc.
  tier            TEXT NOT NULL
                    CHECK(tier IN ('premium','filmmaker')),
  billing_period  TEXT NOT NULL
                    CHECK(billing_period IN ('weekly','monthly','annual')),
  amount_ngn      INTEGER NOT NULL,                -- Amount in kobo (smallest unit)
  paystack_plan_code TEXT UNIQUE,                  -- Paystack plan identifier
  is_active       INTEGER DEFAULT 1,
  created_at      TEXT DEFAULT (datetime('now'))
);

CREATE TABLE subscriptions (
  id                  TEXT PRIMARY KEY,
  user_id             TEXT NOT NULL REFERENCES users(id),
  plan_id             TEXT NOT NULL REFERENCES subscription_plans(id),
  paystack_sub_code   TEXT UNIQUE,
  paystack_customer_code TEXT,
  status              TEXT DEFAULT 'active'
                        CHECK(status IN ('active','past_due','cancelled','expired')),
  current_period_start TEXT,
  current_period_end   TEXT,
  cancelled_at         TEXT,
  created_at           TEXT DEFAULT (datetime('now')),
  updated_at           TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_subs_user ON subscriptions(user_id);
CREATE INDEX idx_subs_status ON subscriptions(status);

CREATE TABLE payment_transactions (
  id                  TEXT PRIMARY KEY,
  user_id             TEXT NOT NULL REFERENCES users(id),
  subscription_id     TEXT REFERENCES subscriptions(id),
  paystack_reference  TEXT UNIQUE NOT NULL,
  amount_ngn          INTEGER NOT NULL,            -- In kobo
  currency            TEXT DEFAULT 'NGN',
  status              TEXT DEFAULT 'pending'
                        CHECK(status IN ('pending','success','failed','refunded')),
  paystack_event      TEXT,                        -- Raw webhook event type
  created_at          TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_txn_user ON payment_transactions(user_id);
CREATE INDEX idx_txn_ref ON payment_transactions(paystack_reference);
```

#### Migration 0008: Moderation & Reports

```sql
-- 0008_moderation.sql

CREATE TABLE content_reports (
  id              TEXT PRIMARY KEY,
  reporter_id     TEXT NOT NULL REFERENCES users(id),
  target_type     TEXT NOT NULL
                    CHECK(target_type IN ('film','review','post','reply','user')),
  target_id       TEXT NOT NULL,
  reason          TEXT NOT NULL
                    CHECK(reason IN ('spam','harassment','copyright',
                                     'misinformation','inappropriate','other')),
  details         TEXT,
  status          TEXT DEFAULT 'pending'
                    CHECK(status IN ('pending','reviewing','resolved','dismissed')),
  reviewer_id     TEXT REFERENCES users(id),
  action_taken    TEXT,                            -- 'removed', 'warned', 'banned', etc.
  resolved_at     TEXT,
  created_at      TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_reports_status ON content_reports(status, created_at ASC);
CREATE INDEX idx_reports_target ON content_reports(target_type, target_id);
```

#### Migration 0009: User Activity & Recommendations

```sql
-- 0009_marketplace.sql

CREATE TABLE watch_history (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  film_id     TEXT NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  watched_at  TEXT DEFAULT (datetime('now')),
  watch_pct   REAL DEFAULT 0,                      -- 0.0–1.0 completion
  source      TEXT DEFAULT 'browse'
                CHECK(source IN ('browse','recommendation','circle','watch_party'))
);

CREATE INDEX idx_history_user ON watch_history(user_id, watched_at DESC);
CREATE INDEX idx_history_film ON watch_history(film_id);

CREATE TABLE user_genre_preferences (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  genre_id    TEXT NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
  weight      REAL DEFAULT 1.0,                    -- Computed from watch history
  PRIMARY KEY (user_id, genre_id)
);

CREATE TABLE user_mood_preferences (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mood_id     TEXT NOT NULL REFERENCES moods(id) ON DELETE CASCADE,
  weight      REAL DEFAULT 1.0,
  PRIMARY KEY (user_id, mood_id)
);

-- Curator Marketplace
CREATE TABLE curated_playlists (
  id              TEXT PRIMARY KEY,
  curator_id      TEXT NOT NULL REFERENCES users(id),
  title           TEXT NOT NULL,
  description     TEXT,
  cover_r2_key    TEXT,
  is_free         INTEGER DEFAULT 1,
  price_ngn       INTEGER DEFAULT 0,               -- In kobo
  purchase_count  INTEGER DEFAULT 0,
  is_published    INTEGER DEFAULT 0,
  created_at      TEXT DEFAULT (datetime('now')),
  updated_at      TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_playlists_curator ON curated_playlists(curator_id);
CREATE INDEX idx_playlists_published ON curated_playlists(is_published);

CREATE TABLE playlist_films (
  playlist_id TEXT NOT NULL REFERENCES curated_playlists(id) ON DELETE CASCADE,
  film_id     TEXT NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  position    INTEGER NOT NULL,
  PRIMARY KEY (playlist_id, film_id)
);

CREATE TABLE playlist_purchases (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id),
  playlist_id     TEXT NOT NULL REFERENCES curated_playlists(id),
  txn_id          TEXT REFERENCES payment_transactions(id),
  purchased_at    TEXT DEFAULT (datetime('now')),
  UNIQUE(user_id, playlist_id)
);
```

### 4.3 Migration Strategy

```bash
# Create D1 database
npx wrangler d1 create wtwt-db

# Apply migrations in order (local dev)
for f in migrations/0001_*.sql migrations/0002_*.sql ... ; do
  npx wrangler d1 execute wtwt-db --local --file="$f"
done

# Apply migrations (production)
npx wrangler d1 execute wtwt-db --file=migrations/0001_initial_auth.sql
# ... repeat for each migration
```

> [!IMPORTANT]
> **D1 does not have a built-in migration runner.** Track applied migrations manually in a `_migrations` table or use a simple script that records applied filenames. Each migration file must be idempotent (use `CREATE TABLE IF NOT EXISTS` or check before alter).

### 4.4 Seed Data

Pre-populate lookups on first deploy:

```sql
-- Genres
INSERT INTO genres VALUES ('g-drama', 'Drama', 'drama');
INSERT INTO genres VALUES ('g-comedy', 'Comedy', 'comedy');
INSERT INTO genres VALUES ('g-thriller', 'Thriller', 'thriller');
INSERT INTO genres VALUES ('g-romance', 'Romance', 'romance');
INSERT INTO genres VALUES ('g-action', 'Action', 'action');
INSERT INTO genres VALUES ('g-horror', 'Horror', 'horror');
INSERT INTO genres VALUES ('g-scifi', 'Sci-Fi', 'sci-fi');
INSERT INTO genres VALUES ('g-animation', 'Animation', 'animation');
INSERT INTO genres VALUES ('g-experimental', 'Experimental', 'experimental');
INSERT INTO genres VALUES ('g-musical', 'Musical', 'musical');

-- Nigerian-specific moods
INSERT INTO moods VALUES ('m-inspiring', 'Inspiring', 'inspiring');
INSERT INTO moods VALUES ('m-thought-provoking', 'Thought-Provoking', 'thought-provoking');
INSERT INTO moods VALUES ('m-feel-good', 'Feel-Good', 'feel-good');
INSERT INTO moods VALUES ('m-intense', 'Intense', 'intense');
INSERT INTO moods VALUES ('m-nostalgic', 'Nostalgic', 'nostalgic');
INSERT INTO moods VALUES ('m-cultural', 'Cultural', 'cultural');
INSERT INTO moods VALUES ('m-social-commentary', 'Social Commentary', 'social-commentary');
INSERT INTO moods VALUES ('m-family', 'Family-Friendly', 'family');
INSERT INTO moods VALUES ('m-dark', 'Dark', 'dark');
INSERT INTO moods VALUES ('m-whimsical', 'Whimsical', 'whimsical');

-- Languages
INSERT INTO languages VALUES ('l-en', 'en', 'English');
INSERT INTO languages VALUES ('l-pcm', 'pcm', 'Nigerian Pidgin');
INSERT INTO languages VALUES ('l-yo', 'yo', 'Yoruba');
INSERT INTO languages VALUES ('l-ig', 'ig', 'Igbo');
INSERT INTO languages VALUES ('l-ha', 'ha', 'Hausa');
INSERT INTO languages VALUES ('l-fr', 'fr', 'French');
INSERT INTO languages VALUES ('l-sw', 'sw', 'Swahili');
INSERT INTO languages VALUES ('l-zu', 'zu', 'Zulu');

-- Subscription plans
INSERT INTO subscription_plans VALUES
  ('plan-pw', 'Premium Weekly', 'premium', 'weekly', 50000, NULL, 1, datetime('now')),
  ('plan-pm', 'Premium Monthly', 'premium', 'monthly', 150000, NULL, 1, datetime('now')),
  ('plan-pa', 'Premium Annual', 'premium', 'annual', 1500000, NULL, 1, datetime('now')),
  ('plan-fw', 'Filmmaker Monthly', 'filmmaker', 'monthly', 300000, NULL, 1, datetime('now')),
  ('plan-fa', 'Filmmaker Annual', 'filmmaker', 'annual', 3000000, NULL, 1, datetime('now'));
```

---

## 5. Python Worker API Contract & Module Structure

### 5.1 Worker Entry Point & ASGI Bridge

```python
# src/entry.py — Cloudflare Worker fetch handler
from js import Response, Headers, Object
from pyodide.ffi import to_js
import json

# Lazy-import FastAPI app to keep cold start manageable
_app = None

def _get_app():
    global _app
    if _app is None:
        from main import app
        _app = app
    return _app

async def on_fetch(request, env, ctx):
    """Main entry point for the Python Worker."""
    from asgi_bridge import handle_request
    app = _get_app()
    # Attach env to app.state for access in route handlers
    app.state.env = env
    return await handle_request(app, request, env)

async def on_scheduled(event, env, ctx):
    """Cron trigger handler."""
    from jobs.cron_handler import handle_cron
    await handle_cron(event.cron, env)

async def on_queue(batch, env, ctx):
    """Queue consumer handler."""
    from jobs.queue_consumer import handle_batch
    await handle_batch(batch, env)
```

```python
# src/asgi_bridge.py — Converts Workers Request ↔ ASGI
from js import Response, Headers, ReadableStream
from urllib.parse import urlparse, parse_qs
import json

async def handle_request(app, request, env):
    """Bridge a Cloudflare Workers Request to an ASGI app (FastAPI)."""
    url = urlparse(str(request.url))
    method = str(request.method)

    # Build ASGI scope
    headers = []
    req_headers = request.headers
    # Iterate headers from JS object
    for key, value in _iter_headers(req_headers):
        headers.append([key.lower().encode(), value.encode()])

    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": method,
        "path": url.path,
        "query_string": (url.query or "").encode(),
        "headers": headers,
        "server": (url.hostname, int(url.port or 443)),
    }

    # Read request body
    body = b""
    if method in ("POST", "PUT", "PATCH"):
        body = (await request.arrayBuffer()).to_bytes()

    # Run ASGI app
    status_code = 200
    response_headers = []
    response_body = bytearray()

    async def receive():
        return {"type": "http.request", "body": body, "more_body": False}

    async def send(message):
        nonlocal status_code, response_headers, response_body
        if message["type"] == "http.response.start":
            status_code = message["status"]
            response_headers = message.get("headers", [])
        elif message["type"] == "http.response.body":
            response_body.extend(message.get("body", b""))

    await app(scope, receive, send)

    # Build Workers Response
    headers_obj = Headers.new()
    for name, value in response_headers:
        headers_obj.append(
            name.decode() if isinstance(name, bytes) else name,
            value.decode() if isinstance(value, bytes) else value,
        )

    return Response.new(
        bytes(response_body),
        status=status_code,
        headers=headers_obj,
    )

def _iter_headers(headers_obj):
    """Iterate over JS Headers object."""
    entries = headers_obj.entries()
    while True:
        result = entries.next()
        if result.done:
            break
        pair = result.value
        yield str(pair[0]), str(pair[1])
```

### 5.2 FastAPI Application

```python
# src/main.py
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="WTWT API",
    version="0.1.0",
    docs_url=None,      # Disable Swagger in production
    redoc_url=None,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://wtwt.ng", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Import and include routers
from routers import (
    auth, catalog, circles, reviews,
    submissions, watch_parties, youtube_actions,
    subscriptions, users, moderation, webhooks, health,
)

app.include_router(health.router,          prefix="/api")
app.include_router(auth.router,            prefix="/api/auth",         tags=["Auth"])
app.include_router(catalog.router,         prefix="/api/catalog",      tags=["Catalog"])
app.include_router(circles.router,         prefix="/api/circles",      tags=["Circles"])
app.include_router(reviews.router,         prefix="/api/catalog",      tags=["Reviews"])
app.include_router(submissions.router,     prefix="/api/submissions",  tags=["Submissions"])
app.include_router(watch_parties.router,   prefix="/api/watch-parties",tags=["Watch Parties"])
app.include_router(youtube_actions.router, prefix="/api/youtube",      tags=["YouTube"])
app.include_router(subscriptions.router,   prefix="/api/subscriptions",tags=["Subscriptions"])
app.include_router(users.router,           prefix="/api/users",        tags=["Users"])
app.include_router(moderation.router,      prefix="/api/admin",        tags=["Admin"])
app.include_router(webhooks.router,        prefix="/api/webhooks",     tags=["Webhooks"])
```

### 5.3 D1 Query Helper

```python
# src/db/d1.py
"""
Async helper for Cloudflare D1 (SQLite at the edge).

D1 bindings are accessed via env.DB from the Worker entry point.
In Pyodide, D1 methods return JavaScript Promise objects that must be awaited.
Results come back as JS objects — convert to Python dicts.
"""
from pyodide.ffi import to_js

class D1Client:
    def __init__(self, db_binding):
        self._db = db_binding

    async def execute(self, sql: str, params: list = None) -> dict:
        """Execute a parameterized query. Returns {results, success, meta}."""
        stmt = self._db.prepare(sql)
        if params:
            stmt = stmt.bind(*[to_js(p) for p in params])
        result = await stmt.all()
        return self._to_python(result)

    async def first(self, sql: str, params: list = None) -> dict | None:
        """Execute and return first row or None."""
        stmt = self._db.prepare(sql)
        if params:
            stmt = stmt.bind(*[to_js(p) for p in params])
        row = await stmt.first()
        if row is None:
            return None
        return dict(row.to_py())

    async def run(self, sql: str, params: list = None) -> dict:
        """Execute a write query (INSERT/UPDATE/DELETE). Returns meta."""
        stmt = self._db.prepare(sql)
        if params:
            stmt = stmt.bind(*[to_js(p) for p in params])
        result = await stmt.run()
        return self._to_python(result)

    async def batch(self, statements: list[tuple[str, list]]) -> list[dict]:
        """Execute multiple statements in a single D1 batch (transactional)."""
        stmts = []
        for sql, params in statements:
            stmt = self._db.prepare(sql)
            if params:
                stmt = stmt.bind(*[to_js(p) for p in params])
            stmts.append(stmt)
        results = await self._db.batch(to_js(stmts))
        return [self._to_python(r) for r in results]

    def _to_python(self, js_result) -> dict:
        """Convert D1 JS result to Python dict."""
        py = js_result.to_py() if hasattr(js_result, 'to_py') else js_result
        if isinstance(py, dict) and 'results' in py:
            py['results'] = [dict(row) for row in py['results']]
        return py


def get_db(env) -> D1Client:
    return D1Client(env.DB)
```

> [!NOTE]
> **D1 parameterized queries:** Always use `?` placeholders. D1 supports `?1`, `?2` positional params but `?` with bind order is simpler. Never interpolate strings into SQL — SQLite injection is real.

### 5.4 Complete API Endpoint Contract

#### Auth Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/auth/register` | None | Register with email + password |
| `POST` | `/api/auth/login` | None | Login, returns JWT in HttpOnly cookie |
| `GET` | `/api/auth/google` | None | Redirect to Google OAuth consent screen |
| `GET` | `/api/auth/google/callback` | None | OAuth callback, creates/links user, sets JWT cookie |
| `POST` | `/api/auth/refresh` | Refresh cookie | Issue new access token |
| `POST` | `/api/auth/logout` | Access token | Invalidate refresh token, clear cookies |
| `GET` | `/api/auth/me` | Access token | Current user profile |

#### Catalog Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/catalog` | None | List published films with filters: `?format=short&genre=drama&mood=inspiring&provenance=public_domain&country=NG&lang=pcm&era=new_nollywood&q=search_term&sort=trending&page=1&limit=20` |
| `GET` | `/api/catalog/trending` | None | Top 20 trending films (cached in KV, refreshed every 15 min) |
| `GET` | `/api/catalog/new` | None | Recently published films |
| `GET` | `/api/catalog/editors-picks` | None | Editor-selected films |
| `GET` | `/api/catalog/recommended` | Access token | Personalized recommendations (algorithmic) |
| `GET` | `/api/catalog/:slug` | None | Single film detail with genres, moods, languages, warnings |

#### Circle Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/circles` | None | List circles (paginated) |
| `POST` | `/api/circles` | Premium | Create a circle |
| `GET` | `/api/circles/:slug` | None | Circle detail |
| `POST` | `/api/circles/:id/join` | Access token | Join (free: max 3, premium: unlimited) |
| `POST` | `/api/circles/:id/leave` | Access token | Leave circle |
| `GET` | `/api/circles/:id/posts` | None | List posts (paginated) |
| `POST` | `/api/circles/:id/posts` | Access token + member | Create post |
| `GET` | `/api/circles/:id/posts/:pid` | None | Post detail with replies |
| `POST` | `/api/circles/:id/posts/:pid/replies` | Access token + member | Add reply |
| `POST` | `/api/circles/:id/posts/:pid/upvote` | Access token | Toggle upvote |
| `POST` | `/api/circles/:id/posts/:pid/report` | Access token | Report post |

#### Review Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/catalog/:id/reviews` | None | List reviews for a film |
| `POST` | `/api/catalog/:id/reviews` | Access token | Create review (one per user per film) |
| `PUT` | `/api/reviews/:id` | Access token (author) | Update review |
| `DELETE` | `/api/reviews/:id` | Access token (author) | Delete review |
| `POST` | `/api/reviews/:id/like` | Access token | Toggle like |

#### Watch Party Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/watch-parties` | Premium | Create party (returns invite code) |
| `GET` | `/api/watch-parties/:id` | Access token | Party details + playlist |
| `GET` | `/api/watch-parties/join/:code` | Access token | Resolve invite code → party ID |
| `GET` | `/api/watch-parties/active` | Access token | User's active/upcoming parties |
| `PUT` | `/api/watch-parties/:id/playlist` | Host only | Update playlist (add/remove/reorder films) |
| `POST` | `/api/watch-parties/:id/end` | Host only | End party |

> WebSocket connection is at `wss://realtime.wtwt.ng/ws/watch-party/:id?token=<jwt>` routed to the Durable Object worker.

#### Submission & Curation Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/submissions` | Access token | Submit a film for curation |
| `GET` | `/api/submissions/mine` | Access token | List user's submissions |
| `GET` | `/api/submissions/:id` | Access token (submitter) | Submission detail |
| `POST` | `/api/submissions/:id/proof` | Access token | Upload IP proof doc to R2 |
| `GET` | `/api/admin/submissions` | Editor/Admin (CF Access) | List pending submissions |
| `PUT` | `/api/admin/submissions/:id/review` | Editor (CF Access) | Start review |
| `POST` | `/api/admin/submissions/:id/approve` | Editor (CF Access) | Approve → promote to catalog |
| `POST` | `/api/admin/submissions/:id/reject` | Editor (CF Access) | Reject with notes |

#### DMCA Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/dmca/claims` | None (public form) | File a DMCA claim |
| `GET` | `/api/admin/dmca` | Admin (CF Access) | List claims |
| `PUT` | `/api/admin/dmca/:id` | Admin (CF Access) | Update claim status |

#### YouTube Action Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/youtube/like/:videoId` | Access token + YouTube scope | Like via YouTube API |
| `POST` | `/api/youtube/comment/:videoId` | Access token + YouTube scope | Comment via YouTube API |
| `GET` | `/api/youtube/quota` | Admin (CF Access) | Current quota usage |

#### Subscription Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/subscriptions/plans` | None | List active plans |
| `POST` | `/api/subscriptions/initialize` | Access token | Create Paystack checkout session |
| `GET` | `/api/subscriptions/status` | Access token | Current subscription status |
| `POST` | `/api/subscriptions/cancel` | Access token | Cancel subscription |
| `POST` | `/api/webhooks/paystack` | Paystack signature | Handle payment events |

#### User Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/users/profile` | Access token | Get own profile |
| `PUT` | `/api/users/profile` | Access token | Update profile |
| `POST` | `/api/users/avatar` | Access token | Upload avatar to R2 |
| `GET` | `/api/users/:id/public` | None | Public profile |
| `GET` | `/api/users/watch-history` | Access token + Premium | Watch history |
| `PUT` | `/api/users/preferences` | Access token | Update genre/mood preferences |

### 5.5 Recommendation Algorithm (Phase 1)

```python
# src/services/recommendation.py
"""
Algorithmic recommendations — no AI dependency.

Scoring formula per film:
  score = (w_genre × genre_match)
        + (w_mood × mood_match)
        + (w_circle × circle_cooccurrence)
        + (w_lang × language_match)
        + (w_country × country_affinity)
        + (w_rating × normalized_curator_rating)
        + (w_trending × normalized_trending)
        + (w_recency × recency_decay)
        - (penalty_seen × already_watched)

Weights (tunable):
  w_genre=0.25, w_mood=0.15, w_circle=0.15, w_lang=0.10,
  w_country=0.10, w_rating=0.10, w_trending=0.08, w_recency=0.07
"""

RECOMMENDATION_SQL = """
WITH user_genres AS (
  SELECT genre_id, weight FROM user_genre_preferences WHERE user_id = ?1
),
user_moods AS (
  SELECT mood_id, weight FROM user_mood_preferences WHERE user_id = ?1
),
user_circles AS (
  SELECT circle_id FROM circle_members WHERE user_id = ?1
),
circle_popular AS (
  -- Films popular among users in the same circles
  SELECT wh.film_id, COUNT(DISTINCT wh.user_id) as co_count
  FROM watch_history wh
  JOIN circle_members cm ON cm.user_id = wh.user_id
  WHERE cm.circle_id IN (SELECT circle_id FROM user_circles)
    AND wh.user_id != ?1
  GROUP BY wh.film_id
),
watched AS (
  SELECT film_id FROM watch_history WHERE user_id = ?1
)
SELECT
  f.id, f.title, f.slug, f.youtube_video_id,
  f.youtube_thumbnail, f.custom_thumbnail_r2,
  f.format, f.curator_rating, f.avg_user_rating,
  f.duration_seconds, f.origin_country,
  -- Genre match score
  COALESCE((
    SELECT SUM(ug.weight) FROM film_genres fg
    JOIN user_genres ug ON ug.genre_id = fg.genre_id
    WHERE fg.film_id = f.id
  ), 0) * 0.25
  -- Mood match score
  + COALESCE((
    SELECT SUM(um.weight) FROM film_moods fm
    JOIN user_moods um ON um.mood_id = fm.mood_id
    WHERE fm.film_id = f.id
  ), 0) * 0.15
  -- Circle co-occurrence
  + COALESCE((
    SELECT MIN(cp.co_count, 10) / 10.0 FROM circle_popular cp
    WHERE cp.film_id = f.id
  ), 0) * 0.15
  -- Language match
  + CASE WHEN EXISTS (
      SELECT 1 FROM film_languages fl
      JOIN languages l ON l.id = fl.language_id
      WHERE fl.film_id = f.id AND l.code = ?2
    ) THEN 0.10 ELSE 0 END
  -- Country affinity
  + CASE WHEN f.origin_country = ?3 THEN 0.10 ELSE 0.02 END
  -- Curator rating (normalized 0–1)
  + COALESCE(f.curator_rating / 5.0, 0.5) * 0.10
  -- Trending
  + MIN(f.trending_score, 1.0) * 0.08
  -- Recency (decay over 180 days)
  + MAX(0, 1.0 - (julianday('now') - julianday(f.published_at)) / 180.0) * 0.07
  -- Penalty if already watched
  - CASE WHEN f.id IN (SELECT film_id FROM watched) THEN 0.5 ELSE 0 END
  AS score
FROM films f
WHERE f.is_published = 1
ORDER BY score DESC
LIMIT ?4 OFFSET ?5;
"""
```

### 5.6 Auth Service — JWT + OAuth + Email/Password

```python
# src/services/auth_service.py (key patterns)
import hashlib
import os
import json
import jwt  # PyJWT — pure Python
import httpx
from datetime import datetime, timedelta

# Password hashing — PBKDF2-SHA256 (stdlib, no C extensions)
def hash_password(password: str) -> tuple[str, str]:
    salt = os.urandom(32).hex()
    dk = hashlib.pbkdf2_hmac('sha256', password.encode(), salt.encode(), 150_000)
    return dk.hex(), salt

def verify_password(password: str, stored_hash: str, salt: str) -> bool:
    dk = hashlib.pbkdf2_hmac('sha256', password.encode(), salt.encode(), 150_000)
    return dk.hex() == stored_hash

# JWT tokens
def create_access_token(user_id: str, secret: str, expires_minutes: int = 15) -> str:
    payload = {
        "sub": user_id,
        "iat": datetime.utcnow(),
        "exp": datetime.utcnow() + timedelta(minutes=expires_minutes),
        "type": "access",
    }
    return jwt.encode(payload, secret, algorithm="HS256")

def create_refresh_token(user_id: str, secret: str, expires_days: int = 7) -> str:
    payload = {
        "sub": user_id,
        "iat": datetime.utcnow(),
        "exp": datetime.utcnow() + timedelta(days=expires_days),
        "type": "refresh",
        "jti": os.urandom(16).hex(),  # Unique token ID for revocation
    }
    return jwt.encode(payload, secret, algorithm="HS256")

# Google OAuth flow
GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo"

async def google_auth_url(client_id: str, redirect_uri: str, scopes: list[str]) -> str:
    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": " ".join(scopes),
        "access_type": "offline",
        "prompt": "consent",
    }
    return f"{GOOGLE_AUTH_URL}?{'&'.join(f'{k}={v}' for k, v in params.items())}"

async def exchange_google_code(code: str, client_id: str, client_secret: str,
                                redirect_uri: str) -> dict:
    async with httpx.AsyncClient() as client:
        resp = await client.post(GOOGLE_TOKEN_URL, data={
            "code": code,
            "client_id": client_id,
            "client_secret": client_secret,
            "redirect_uri": redirect_uri,
            "grant_type": "authorization_code",
        })
        return resp.json()
```

### 5.7 Payment Service — Paystack Integration

```python
# src/services/payment_service.py
import httpx
import hashlib
import hmac

PAYSTACK_BASE = "https://api.paystack.co"

class PaystackService:
    def __init__(self, secret_key: str):
        self.secret_key = secret_key
        self.headers = {
            "Authorization": f"Bearer {secret_key}",
            "Content-Type": "application/json",
        }

    async def initialize_transaction(self, email: str, amount_kobo: int,
                                      plan_code: str = None,
                                      callback_url: str = None,
                                      metadata: dict = None) -> dict:
        """Create a Paystack checkout session."""
        async with httpx.AsyncClient() as client:
            payload = {
                "email": email,
                "amount": amount_kobo,
                "currency": "NGN",
                "callback_url": callback_url,
            }
            if plan_code:
                payload["plan"] = plan_code
            if metadata:
                payload["metadata"] = metadata

            resp = await client.post(
                f"{PAYSTACK_BASE}/transaction/initialize",
                json=payload,
                headers=self.headers,
            )
            return resp.json()

    def verify_webhook(self, body: bytes, signature: str) -> bool:
        """Verify Paystack webhook signature."""
        expected = hmac.new(
            self.secret_key.encode(),
            body,
            hashlib.sha512,
        ).hexdigest()
        return hmac.compare_digest(expected, signature)
```

### 5.8 KV Usage Patterns

| KV Namespace | Key Pattern | Value | TTL | Purpose |
|---|---|---|---|---|
| `CACHE` | `catalog:trending` | JSON array of film objects | 15 min | Trending films cache |
| `CACHE` | `catalog:film:{slug}` | JSON film detail | 5 min | Individual film cache |
| `CACHE` | `recs:{user_id}` | JSON recommended film IDs | 1 hour | Recommendation cache |
| `CACHE` | `circle:{slug}` | JSON circle detail | 5 min | Circle detail cache |
| `SESSIONS` | `refresh:{token_hash}` | JSON {user_id, device, expires_at} | 7 days | Refresh token tracking |
| `SESSIONS` | `rate:{ip}:{endpoint}` | Counter (integer string) | 1 min | Rate limiting |
| `QUOTA` | `yt:quota:{date}` | Integer (units consumed) | 48 hours | YouTube API daily quota |

---

## 6. Durable Object Watch Party Sync Protocol

### 6.1 Architecture

```
┌──────────────────────────────────────────────────────┐
│  wtwt-realtime Worker (TypeScript)                    │
│                                                      │
│  fetch(request) ─→ parses /ws/watch-party/:id        │
│    │                                                 │
│    ├─ Validates JWT from ?token= query param         │
│    │  (checks against KV SESSIONS or D1)             │
│    │                                                 │
│    └─ Gets DO stub:                                  │
│       const id = env.WATCH_PARTY_ROOM.idFromName(partyId)
│       const stub = env.WATCH_PARTY_ROOM.get(id)      │
│       return stub.fetch(request)                     │
│                                                      │
│  ┌────────────────────────────────────────────────┐  │
│  │  WatchPartyRoom (Durable Object)               │  │
│  │                                                │  │
│  │  State (in transactional storage):             │  │
│  │  · partyId, hostId                             │  │
│  │  · playlist: [{filmId, youtubeVideoId, pos}]   │  │
│  │  · currentIndex, isPlaying                     │  │
│  │  · currentTimestampSecs, lastSyncAt            │  │
│  │  · loopPlayback, isShuffled                    │  │
│  │  · autoAdvance, intermissionDelaySecs          │  │
│  │  · viewers: Map<wsId, {userId, displayName}>   │  │
│  │                                                │  │
│  │  WebSocket Hibernation API:                    │  │
│  │  · webSocketMessage(ws, msg)                   │  │
│  │  · webSocketClose(ws, code, reason)            │  │
│  │  · webSocketError(ws, error)                   │  │
│  │  · alarm() — periodic sync & D1 persist        │  │
│  └────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────┘
```

### 6.2 WebSocket Message Protocol

All messages are JSON with a `type` field.

#### Client → Server Messages

```typescript
// Join room
{ type: "join", userId: string, displayName: string, avatarUrl?: string }

// Host controls (host/admin only)
{ type: "play" }
{ type: "pause" }
{ type: "seek", timestampSecs: number }
{ type: "next" }                           // Next track in playlist
{ type: "previous" }                       // Previous track
{ type: "goto", index: number }            // Jump to playlist index
{ type: "shuffle", enabled: boolean }
{ type: "loop", enabled: boolean }
{ type: "auto_advance", enabled: boolean }
{ type: "set_intermission", delaySecs: number }

// Playlist management (host/admin only)
{ type: "playlist_add", filmId: string, youtubeVideoId: string }
{ type: "playlist_remove", index: number }
{ type: "playlist_reorder", fromIndex: number, toIndex: number }

// Chat (all viewers)
{ type: "chat", message: string }

// Sync request (any viewer can request current state)
{ type: "sync_request" }

// Heartbeat (sent by client every 30s to maintain presence)
{ type: "heartbeat" }
```

#### Server → Client Messages

```typescript
// Full state sync (sent on join and on sync_request)
{
  type: "state",
  partyId: string,
  hostId: string,
  playlist: Array<{ filmId: string, youtubeVideoId: string, title: string }>,
  currentIndex: number,
  isPlaying: boolean,
  currentTimestampSecs: number,
  serverTimestamp: number,          // Unix ms — for drift calculation
  loopPlayback: boolean,
  isShuffled: boolean,
  autoAdvance: boolean,
  intermissionDelaySecs: number,
  viewers: Array<{ userId: string, displayName: string, avatarUrl?: string }>,
  activeViewerCount: number
}

// Playback commands (broadcast to all)
{ type: "play", timestampSecs: number, serverTimestamp: number }
{ type: "pause", timestampSecs: number, serverTimestamp: number }
{ type: "seek", timestampSecs: number, serverTimestamp: number }
{ type: "track_change", index: number, youtubeVideoId: string, serverTimestamp: number }

// Drift correction (sent every 10s while playing)
{ type: "sync", timestampSecs: number, serverTimestamp: number, isPlaying: boolean }

// Playlist updates
{ type: "playlist_updated", playlist: Array<{...}> }

// Chat (broadcast)
{ type: "chat", userId: string, displayName: string, message: string,
  videoTimestampSecs: number, sentAt: string }

// Viewer presence
{ type: "viewer_joined", userId: string, displayName: string, activeViewerCount: number }
{ type: "viewer_left", userId: string, displayName: string, activeViewerCount: number }

// System
{ type: "error", code: string, message: string }
{ type: "party_ended" }
```

### 6.3 Drift Correction Algorithm

```typescript
// Server-side: WatchPartyRoom DO
class WatchPartyRoom {
  // Every 10 seconds while playing, broadcast authoritative time
  private scheduleSync() {
    // Use alarm() API for periodic sync
    this.ctx.storage.setAlarm(Date.now() + 10_000);
  }

  async alarm() {
    if (!this.state.isPlaying) return;

    // Calculate elapsed time since last known state
    const elapsed = (Date.now() - this.state.lastSyncAt) / 1000;
    const currentTime = this.state.currentTimestampSecs + elapsed;

    this.broadcast({
      type: "sync",
      timestampSecs: currentTime,
      serverTimestamp: Date.now(),
      isPlaying: true,
    });

    // Schedule next sync
    this.scheduleSync();
    // Persist to D1 every 30s
    if (Date.now() - this.lastD1Persist > 30_000) {
      await this.persistToD1();
    }
  }
}

// Client-side: React hook
function useWatchPartySync(playerRef: YT.Player, ws: WebSocket) {
  useEffect(() => {
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.type === "sync" && msg.isPlaying) {
        // Account for network latency (simple: assume 50ms one-way)
        const latencyAdjust = 0.05;
        const serverTime = msg.timestampSecs + latencyAdjust;
        const localTime = playerRef.getCurrentTime();
        const drift = Math.abs(serverTime - localTime);

        // Only correct if drift exceeds 2 seconds
        if (drift > 2.0) {
          playerRef.seekTo(serverTime, true);
        }
      }
    };
  }, [ws, playerRef]);
}
```

### 6.4 Durable Object Implementation (Key Parts)

```typescript
// apps/realtime/src/watch-party-room.ts
import { DurableObject } from "cloudflare:workers";

interface PartyState {
  partyId: string;
  hostId: string;
  playlist: PlaylistItem[];
  currentIndex: number;
  isPlaying: boolean;
  currentTimestampSecs: number;
  lastSyncAt: number;
  loopPlayback: boolean;
  isShuffled: boolean;
  autoAdvance: boolean;
  intermissionDelaySecs: number;
}

export class WatchPartyRoom extends DurableObject {
  private state: PartyState | null = null;
  private viewers = new Map<WebSocket, ViewerInfo>();
  private lastD1Persist = 0;

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.endsWith("/websocket")) {
      // WebSocket upgrade
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);

      // Extract user info from validated JWT (pre-validated by parent Worker)
      const userId = url.searchParams.get("userId")!;
      const displayName = url.searchParams.get("displayName")!;

      // Accept with hibernation
      this.ctx.acceptWebSocket(server, [userId]);

      // Store viewer info
      this.viewers.set(server, { userId, displayName });

      // Load state if first connection
      if (!this.state) {
        await this.loadState(url.searchParams.get("partyId")!);
      }

      // Send current state to new viewer
      server.send(JSON.stringify({ type: "state", ...this.getFullState() }));

      // Broadcast join
      this.broadcast({
        type: "viewer_joined",
        userId,
        displayName,
        activeViewerCount: this.viewers.size,
      }, server);

      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response("Not found", { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    const msg = JSON.parse(message as string);
    const viewer = this.viewers.get(ws);
    if (!viewer) return;

    switch (msg.type) {
      case "play":
      case "pause":
      case "seek":
      case "next":
      case "previous":
      case "goto":
      case "shuffle":
      case "loop":
      case "auto_advance":
      case "set_intermission":
      case "playlist_add":
      case "playlist_remove":
      case "playlist_reorder":
        // Host-only controls
        if (viewer.userId !== this.state!.hostId) {
          ws.send(JSON.stringify({
            type: "error", code: "FORBIDDEN", message: "Only the host can control playback"
          }));
          return;
        }
        await this.handleHostCommand(msg);
        break;

      case "chat":
        this.broadcast({
          type: "chat",
          userId: viewer.userId,
          displayName: viewer.displayName,
          message: msg.message.slice(0, 500), // Limit length
          videoTimestampSecs: this.getCurrentTimestamp(),
          sentAt: new Date().toISOString(),
        });
        // Persist chat to D1 asynchronously
        this.ctx.waitUntil(this.persistChat(viewer, msg.message));
        break;

      case "sync_request":
        ws.send(JSON.stringify({ type: "state", ...this.getFullState() }));
        break;

      case "heartbeat":
        // No-op — keeps connection alive
        break;
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string) {
    const viewer = this.viewers.get(ws);
    this.viewers.delete(ws);
    if (viewer) {
      this.broadcast({
        type: "viewer_left",
        userId: viewer.userId,
        displayName: viewer.displayName,
        activeViewerCount: this.viewers.size,
      });
    }
    // If no viewers left, persist final state and let DO hibernate
    if (this.viewers.size === 0) {
      await this.persistToD1();
    }
  }

  async alarm() {
    // Periodic sync while playing
    if (this.state?.isPlaying && this.viewers.size > 0) {
      this.broadcast({
        type: "sync",
        timestampSecs: this.getCurrentTimestamp(),
        serverTimestamp: Date.now(),
        isPlaying: true,
      });
      // Re-schedule
      await this.ctx.storage.setAlarm(Date.now() + 10_000);
    }
    // Persist to D1 every 30s
    if (Date.now() - this.lastD1Persist > 30_000) {
      await this.persistToD1();
      this.lastD1Persist = Date.now();
    }
  }

  private broadcast(msg: object, exclude?: WebSocket) {
    const data = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws !== exclude && ws.readyState === WebSocket.OPEN) {
        ws.send(data);
      }
    }
  }

  private getCurrentTimestamp(): number {
    if (!this.state?.isPlaying) return this.state?.currentTimestampSecs ?? 0;
    const elapsed = (Date.now() - this.state.lastSyncAt) / 1000;
    return this.state.currentTimestampSecs + elapsed;
  }

  private async persistToD1() {
    // Use the D1 binding to update watch_parties table
    const db = this.env.DB;
    await db.prepare(`
      UPDATE watch_parties SET
        current_index = ?, is_playing = ?,
        current_timestamp_secs = ?, active_viewer_count = ?,
        loop_playback = ?, is_shuffled = ?,
        auto_advance = ?, intermission_delay_secs = ?
      WHERE id = ?
    `).bind(
      this.state!.currentIndex, this.state!.isPlaying ? 1 : 0,
      this.getCurrentTimestamp(), this.viewers.size,
      this.state!.loopPlayback ? 1 : 0, this.state!.isShuffled ? 1 : 0,
      this.state!.autoAdvance ? 1 : 0, this.state!.intermissionDelaySecs,
      this.state!.partyId,
    ).run();
  }
}
```

### 6.5 Watch Party Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Created: Host creates party via REST API
    Created --> Lobby: Party in lobby state
    Lobby --> Live: Host starts playback
    Live --> Live: Play/Pause/Seek/Next/Prev
    Live --> Intermission: Track ends (auto_advance)
    Intermission --> Live: Next track starts after delay
    Live --> Ended: Host ends party
    Ended --> [*]: State persisted to D1

    note right of Lobby
        Viewers join via invite code
        Host builds playlist
        WebSocket connections established
    end note

    note right of Live
        Drift correction every 10s
        Chat messages persisted
        Viewer count tracked
        D1 state persisted every 30s
    end note
```

---

## 7. Frontend Build Plan

### 7.1 Tech Stack

| Layer | Choice | Rationale |
|-------|--------|-----------|
| **Framework** | React 19 | Latest concurrent features, Actions API |
| **Language** | TypeScript 5.x | Type safety, IDE support |
| **Build** | Vite 6 | Fast HMR, optimized production builds |
| **Styling** | Tailwind CSS v4 | Utility-first, small bundle, v4 CSS-first config |
| **State** | Zustand | Lightweight (~1KB), no boilerplate vs Redux |
| **Routing** | React Router v7 | File-based routes, loaders/actions pattern |
| **Data Fetching** | TanStack Query v5 | Cache, dedup, pagination, optimistic updates |
| **Forms** | React Hook Form + Zod | Validation, controlled/uncontrolled flexibility |
| **i18n** | react-i18next | English, Pidgin, French |
| **Icons** | Lucide React | Tree-shakeable, consistent |
| **UI Primitives** | Headless UI or Radix | Accessible, unstyled composable components |

### 7.2 Key Frontend Modules

#### API Client (`src/api/client.ts`)

```typescript
const BASE_URL = import.meta.env.VITE_API_URL || '';

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    credentials: 'include', // Send HttpOnly cookies
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (res.status === 401) {
    // Try refresh
    const refreshRes = await fetch(`${BASE_URL}/api/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (refreshRes.ok) {
      // Retry original request
      return apiFetch<T>(path, options);
    }
    // Redirect to login
    window.location.href = '/login';
    throw new Error('Session expired');
  }

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: res.statusText }));
    throw new ApiError(res.status, error.message, error.code);
  }

  return res.json();
}
```

#### Watch Party WebSocket Hook (`src/hooks/useWatchParty.ts`)

```typescript
export function useWatchParty(partyId: string) {
  const [state, setState] = useState<WatchPartyState | null>(null);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const ws = new WebSocket(
      `${import.meta.env.VITE_WS_URL}/ws/watch-party/${partyId}?token=${getStoredToken()}`
    );

    ws.onmessage = (event) => {
      const msg: ServerMessage = JSON.parse(event.data);
      switch (msg.type) {
        case 'state':
          setState(msg);
          break;
        case 'play':
        case 'pause':
        case 'seek':
        case 'sync':
          setState(prev => prev ? { ...prev, ...msg } : prev);
          break;
        case 'track_change':
          setState(prev => prev ? { ...prev, currentIndex: msg.index } : prev);
          break;
        case 'chat':
          setChat(prev => [...prev.slice(-200), msg]); // Keep last 200
          break;
        case 'viewer_joined':
        case 'viewer_left':
          setState(prev => prev
            ? { ...prev, activeViewerCount: msg.activeViewerCount }
            : prev);
          break;
        case 'party_ended':
          setState(prev => prev ? { ...prev, status: 'ended' } : prev);
          break;
      }
    };

    wsRef.current = ws;
    return () => ws.close();
  }, [partyId]);

  const send = useCallback((msg: ClientMessage) => {
    wsRef.current?.send(JSON.stringify(msg));
  }, []);

  return { state, chat, send, ws: wsRef };
}
```

#### YouTube Façade Loader (Low-Bandwidth)

```typescript
// src/components/catalog/YouTubeFacade.tsx
// Loads a static thumbnail first; actual iframe loads only on click.
// Saves ~500KB+ of YouTube iframe JS on initial page load.

export function YouTubeFacade({ videoId, title }: Props) {
  const [loaded, setLoaded] = useState(false);

  if (loaded) {
    return (
      <iframe
        src={`https://www.youtube.com/embed/${videoId}?autoplay=1`}
        title={title}
        allow="accelerometer; autoplay; encrypted-media; gyroscope"
        allowFullScreen
        className="w-full aspect-video rounded-lg"
      />
    );
  }

  return (
    <button
      onClick={() => setLoaded(true)}
      className="relative w-full aspect-video rounded-lg overflow-hidden group"
    >
      <img
        src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
        alt={title}
        loading="lazy"
        className="w-full h-full object-cover"
      />
      {/* Play button overlay */}
      <div className="absolute inset-0 flex items-center justify-center bg-black/30
                      group-hover:bg-black/40 transition-colors">
        <svg className="w-16 h-16 text-white" /* play icon */ />
      </div>
    </button>
  );
}
```

### 7.3 Page / Route Map

| Route | Page | Auth | Description |
|-------|------|------|-------------|
| `/` | Home | None | Hero, trending, editor's picks, Circle highlights |
| `/catalog` | Catalog | None | Full catalog with filters, search, infinite scroll |
| `/catalog/:slug` | FilmDetail | None | Film page, embed, reviews, related |
| `/circles` | Circles | None | Browse circles |
| `/circles/:slug` | CircleDetail | None | Circle posts, members |
| `/watch-party/:id` | WatchParty | Premium | Synchronized player + chat |
| `/watch-party/join/:code` | JoinParty | Premium | Resolve invite code → redirect |
| `/submit` | Submit | Authed | IP submission form |
| `/pricing` | Pricing | None | Subscription plans + Paystack checkout |
| `/profile` | Profile | Authed | User profile, history, preferences |
| `/profile/:id` | PublicProfile | None | Public user profile |
| `/login` | Login | None | Email/password + Google OAuth |
| `/register` | Register | None | Email/password + Google OAuth |
| `/admin` | AdminDashboard | CF Access | Dashboard for editors/admins |
| `/admin/queue` | CurationQueue | CF Access | Submission review queue |
| `/admin/dmca` | DMCAClaims | CF Access | DMCA claim management |
| `/admin/reports` | Reports | CF Access | Content reports |

### 7.4 Mobile-First Design Tokens (Tailwind v4)

```css
/* apps/web/src/app.css — Tailwind v4 CSS-first configuration */
@import "tailwindcss";

@theme {
  /* Nigerian-inspired colour palette */
  --color-wtwt-green: #008751;        /* Nigerian flag green */
  --color-wtwt-white: #FFFFFF;
  --color-wtwt-dark: #0A0A0B;         /* Near-black background */
  --color-wtwt-surface: #161618;      /* Card/surface background */
  --color-wtwt-border: #2A2A2D;
  --color-wtwt-accent: #E5A100;       /* Warm gold — Nollywood heritage */
  --color-wtwt-accent-soft: #E5A10020;
  --color-wtwt-text: #E8E8E8;
  --color-wtwt-muted: #888888;
  --color-wtwt-error: #EF4444;
  --color-wtwt-success: #22C55E;

  /* Typography — system fonts for fast rendering on Nigerian mobile */
  --font-sans: "Inter", system-ui, -apple-system, sans-serif;

  /* Breakpoints — mobile-first */
  --breakpoint-sm: 480px;
  --breakpoint-md: 768px;
  --breakpoint-lg: 1024px;
  --breakpoint-xl: 1280px;
}
```

---

## 8. Phased Implementation Roadmap

### Phase Overview

| Phase | Name | Duration | Focus |
|-------|------|----------|-------|
| **0** | Foundation | Week 1–2 | Repo setup, D1 schema, Python Worker skeleton, auth |
| **1** | Core Catalog | Week 3–4 | Film catalog, search, public browsing |
| **2** | Community | Week 5–6 | Circles, reviews, user profiles |
| **3** | Watch Parties | Week 7–8 | Durable Objects, synchronized playback, chat |
| **4** | Monetization | Week 9–10 | Paystack subscriptions, premium gates, ads |
| **5** | Submissions & Moderation | Week 11–12 | IP submissions, curation queue, DMCA, R2 uploads |
| **6** | Polish & Launch | Week 13–14 | Recommendations, YouTube actions, PWA, perf, staging deploy |
| **7** | Post-Launch | Ongoing | Curator marketplace, Gemini AI recs, automated moderation, B2B |

---

### Phase 0: Foundation (Week 1–2)

**Goal:** Fully functional development environment with auth.

#### Tasks
- [ ] Initialize monorepo (pnpm workspaces + Turborepo)
- [ ] Set up `apps/web` with React 19 + Vite + Tailwind v4
- [ ] Set up `apps/api` with Python Worker + FastAPI skeleton
- [ ] Set up `apps/realtime` with TypeScript Worker skeleton
- [ ] Create Cloudflare account, D1 database, KV namespaces, R2 bucket
- [ ] Apply migrations 0001 (auth) through seed data
- [ ] Implement ASGI bridge (`entry.py` → FastAPI)
- [ ] Implement email/password registration + login
- [ ] Implement Google OAuth flow (httpx calls to Google)
- [ ] JWT issuance (HttpOnly cookies) + refresh flow
- [ ] Auth middleware (JWT validation on protected routes)
- [ ] Set up Cloudflare Access for `/api/admin/*` (5 team members)
- [ ] Frontend: Login + Register pages, auth store, protected route wrapper
- [ ] Configure `wrangler dev` for local development (all 3 workers)

#### Verification
```bash
# Local dev
wrangler dev (api) + wrangler dev (realtime) + vite dev (web)

# Auth flow test
curl -X POST localhost:8787/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"test@wtwt.ng","password":"Test1234!","display_name":"Tester"}'
# → 201 + Set-Cookie: access_token=...; HttpOnly; Secure

curl localhost:8787/api/auth/me -H 'Cookie: access_token=...'
# → 200 { "id": "...", "email": "test@wtwt.ng", ... }
```

---

### Phase 1: Core Catalog (Week 3–4)

**Goal:** Public film catalog with search and filtering.

#### Tasks
- [ ] Apply migration 0002 (catalog tables + FTS5)
- [ ] Catalog REST endpoints (list, detail, trending, new, editors-picks)
- [ ] Film filtering (format, genre, mood, provenance, country, language, era)
- [ ] FTS5 full-text search
- [ ] KV caching for trending + film detail
- [ ] Admin endpoint: add/edit films manually (for initial seed)
- [ ] Frontend: Home page (hero, trending carousel, editor's picks grid)
- [ ] Frontend: Catalog page (filter sidebar/drawer, search bar, infinite scroll)
- [ ] Frontend: Film detail page (YouTube façade embed, metadata, related films)
- [ ] Seed database with 50+ curated Nigerian/African films
- [ ] Mobile-responsive layouts for all pages
- [ ] Cron trigger: trending score recalculation every 15 min

#### Verification
```bash
# Catalog API
curl 'localhost:8787/api/catalog?format=short&genre=drama&country=NG&page=1'
curl 'localhost:8787/api/catalog?q=nollywood'
curl 'localhost:8787/api/catalog/trending'
curl 'localhost:8787/api/catalog/the-figurine'  # By slug
```

---

### Phase 2: Community (Week 5–6)

**Goal:** Circles, reviews, and user profiles.

#### Tasks
- [ ] Apply migrations 0003 (circles) + 0004 (reviews) + 0009 (watch history/prefs)
- [ ] Circle CRUD + join/leave + post/reply/upvote
- [ ] Review CRUD + like + spoiler flag
- [ ] Free tier: max 3 circle memberships enforced
- [ ] User profile + public profile
- [ ] Watch history recording
- [ ] User genre/mood preference computation (from watch history)
- [ ] Content reporting endpoint
- [ ] Frontend: Circles browsing + detail page (posts, reply threads)
- [ ] Frontend: Review section on film detail page (star input, spoiler toggle)
- [ ] Frontend: Profile page (edit, avatar upload to R2, watch history)
- [ ] WhatsApp share deep links for circles and films

#### Verification
- Create a circle, post, reply, upvote — verify counts update
- Write a review, verify avg_user_rating updates on the film
- Hit circle join limit on free tier → 403

---

### Phase 3: Watch Parties (Week 7–8)

**Goal:** Live synchronized watch parties with chat.

#### Tasks
- [ ] Apply migration 0006 (watch parties)
- [ ] Durable Object: `WatchPartyRoom` with full protocol
- [ ] WebSocket connection flow: JWT validation → DO stub → upgrade
- [ ] Host controls: play/pause/seek/next/prev/shuffle/loop
- [ ] Playlist management: add/remove/reorder films
- [ ] Real-time chat with video timestamp
- [ ] Drift correction (10s sync interval, 2s threshold)
- [ ] Viewer presence tracking (join/leave broadcasts)
- [ ] Periodic D1 state persistence (every 30s)
- [ ] Invite code generation + join-by-code endpoint
- [ ] Service binding: `wtwt-api` can read/write watch party data
- [ ] Frontend: Watch party page (synced YouTube IFrame Player, chat panel, viewer list)
- [ ] Frontend: Party creation modal (title, add films to playlist)
- [ ] Frontend: Share invite via WhatsApp / copy link
- [ ] Gate: only Premium users can create parties

#### Verification
- Open two browser tabs, join same party
- Host plays video → second tab starts at same position
- Host seeks → both tabs sync within 2 seconds
- Send chat message → appears in both tabs with video timestamp
- Close both tabs → DO hibernates → reopen → state restored

---

### Phase 4: Monetization (Week 9–10)

**Goal:** Paystack subscriptions and premium tier gating.

#### Tasks
- [ ] Apply migration 0007 (subscriptions + payments)
- [ ] Create Paystack business account + test keys
- [ ] Create subscription plans in Paystack (weekly/monthly/annual × premium/filmmaker)
- [ ] `POST /api/subscriptions/initialize` → Paystack checkout redirect
- [ ] `POST /api/webhooks/paystack` → verify signature, update D1
- [ ] Handle Paystack events: `subscription.create`, `charge.success`, `subscription.disable`, `invoice.payment_failed`
- [ ] Subscription status check middleware (sub_tier + sub_expires_at)
- [ ] Premium gates: watch party creation, unlimited circles, watch history
- [ ] Filmmaker gates: premiere watch parties, verified badge
- [ ] Frontend: Pricing page with Naira amounts + weekly option
- [ ] Frontend: Subscription status in profile + cancel flow
- [ ] Free tier ad slot placeholders (banner between catalog sections)
- [ ] Cron trigger: expire subscriptions past due

#### Verification
- Paystack test mode: complete checkout → webhook fires → user tier updates
- Free user tries to create watch party → 403 "Premium required"
- Cancel subscription → status updates, features degrade at period end

---

### Phase 5: Submissions & Moderation (Week 11–12)

**Goal:** Filmmaker submissions, editorial review, DMCA.

#### Tasks
- [ ] Apply migrations 0005 (submissions) + 0008 (moderation)
- [ ] Submission form endpoint (title, YouTube URL, format, IP type, notes)
- [ ] R2 presigned upload URL for IP proof documents
- [ ] Admin: curation queue (list pending, start review, approve/reject)
- [ ] Approval flow: approve → auto-create film in catalog + set is_published
- [ ] Editor session audit logging
- [ ] DMCA claim submission (public form, no auth required)
- [ ] Admin DMCA management (review, uphold → unpublish film, reject, counter-notice)
- [ ] Frontend: Submission form page (file upload, YouTube URL validator)
- [ ] Frontend: Admin curation queue (review panel, approve/reject with notes)
- [ ] Frontend: Admin DMCA claims list + detail
- [ ] Email notifications via Cloudflare Queues (submission status updates) — deferred to post-launch if no email provider is set up

#### Verification
- Submit a film → appears in admin queue
- Editor approves → film appears in public catalog
- File DMCA → admin upholds → film unpublished
- Audit log records all editor actions

---

### Phase 6: Polish & Launch (Week 13–14)

**Goal:** Recommendation engine, YouTube actions, performance, staging deploy.

#### Tasks
- [ ] Implement algorithmic recommendation engine (SQL-based, cached in KV)
- [ ] `GET /api/catalog/recommended` with personalised results
- [ ] YouTube like/comment proxied actions (quota-gated via KV)
- [ ] Cron: daily YouTube quota reset
- [ ] PWA manifest + service worker (offline shell, caching strategy)
- [ ] Image optimisation: R2 thumbnails served via Cloudflare Image Resizing
- [ ] Data-saver mode toggle (lower-res thumbnails, no auto-preview)
- [ ] Lighthouse audit: target 90+ Performance on 3G throttled mobile
- [ ] i18n: English + Nigerian Pidgin + French
- [ ] Rate limiting via KV (per-IP and per-user)
- [ ] Error tracking (Sentry free tier or simple D1 error log)
- [ ] Deploy to staging environment (Cloudflare `env.staging`)
- [ ] E2E smoke tests (auth flow, catalog browse, watch party join)
- [ ] Security review: CSRF, XSS, SQL injection, CORS, cookie settings
- [ ] Deploy to production + custom domain setup

#### Verification
```bash
# Staging deploy
wrangler deploy --env staging (api)
wrangler deploy --env staging (realtime)
wrangler pages deploy dist (web)  # or Workers Static Assets

# Production deploy
wrangler deploy (api)
wrangler deploy (realtime)
wrangler pages deploy dist (web)
```

---

### Phase 7: Post-Launch (Ongoing)

| Feature | Priority | Effort |
|---------|----------|--------|
| Curator marketplace (paid playlists) | High | 2 weeks |
| Gemini API recommendations (httpx → gemini REST) | Medium | 1 week |
| Automated moderation (keyword blocklist + Gemini content classification) | Medium | 2 weeks |
| Premiere watch parties for filmmakers (50 viewers, D/O fan-out if needed) | Medium | 1 week |
| Email notifications (Resend or Mailgun via httpx) | Medium | 1 week |
| Film festival calendar + partnership features | Medium | 2 weeks |
| Analytics dashboard (view counts, engagement, submission metrics) | Low | 2 weeks |
| B2B licensing / white-label API | Low | 4 weeks |
| 500-viewer watch parties (DO fan-out pattern) | Low | 2 weeks |

---

## 9. Appendix: Pyodide / Python Workers Constraints

> [!CAUTION]
> These constraints are non-negotiable. Violating them causes runtime import errors in production that are invisible during local Python testing.

### What Works

| Package | Status | Notes |
|---------|--------|-------|
| `fastapi` | ✅ Works | With Pydantic v1 |
| `pydantic` v1 | ✅ Works | Pure Python |
| `httpx` | ✅ Works | Pure Python + httpcore + h11 |
| `PyJWT` | ✅ Works | Pure Python |
| `python-multipart` | ✅ Works | Pure Python (needed by FastAPI for form/file uploads) |
| `hashlib` (stdlib) | ✅ Works | PBKDF2-SHA256 for password hashing |
| `json` (stdlib) | ✅ Works | Standard library |
| `uuid` (stdlib) | ✅ Works | For UUID v4 generation |
| `datetime` (stdlib) | ✅ Works | Standard library |
| `urllib.parse` (stdlib) | ✅ Works | URL parsing |

### What Does NOT Work

| Package | Reason | Alternative |
|---------|--------|-------------|
| `pydantic` v2 | `pydantic-core` is compiled Rust | Use Pydantic v1 |
| `bcrypt` | C extension (libffi) | `hashlib.pbkdf2_hmac('sha256', ...)` |
| `cryptography` | C extension (OpenSSL bindings) | `PyJWT` with HS256 (no RS256) |
| `passlib` | Depends on `bcrypt` | Direct `hashlib` usage |
| `uvicorn` | Not needed (no HTTP server) | ASGI bridge handles request routing |
| `sqlalchemy` | C extensions in some codepaths | Direct D1 parameterized queries |
| `aiohttp` | C extensions (speedups) | `httpx` |
| `pillow` | C extension | Cloudflare Image Resizing (URL-based transforms) |
| `numpy/pandas` | Pre-compiled Pyodide wheel may work but heavy cold start | Pure Python + SQL aggregation |

### Key Pyodide Patterns

```python
# ❌ WRONG — accessing env directly as Python dict
db = env["DB"]

# ✅ CORRECT — env is a JS object, access as attribute
db = env.DB

# ❌ WRONG — iterating JS arrays with Python for
for item in js_array:

# ✅ CORRECT — convert to Python first
py_list = js_array.to_py()
for item in py_list:

# ❌ WRONG — passing Python dict to JS function
env.CACHE.put(key, {"data": value})

# ✅ CORRECT — convert to JS first
from pyodide.ffi import to_js
await env.CACHE.put(key, to_js(json.dumps(data)))

# ❌ WRONG — returning Python string as Response
return "Hello"

# ✅ CORRECT — return JS Response object
from js import Response
return Response.new("Hello")
```

### Cold Start Considerations

- Pyodide runtime adds ~100–200ms cold start overhead
- Lazy-import heavy modules (FastAPI, httpx) only on first request
- Keep the entry point minimal
- Cloudflare's Python Workers reuse Pyodide instances between requests on the same isolate, so cold starts mainly affect first request to a new edge location

### D1 Specific Limits

| Limit | Value | Mitigation |
|-------|-------|------------|
| Max DB size | 10 GB (paid) / 500 MB (free) | Sufficient for 100K+ films |
| Max rows read/request | 1,000,000 | Use pagination (LIMIT/OFFSET) |
| Max rows written/request | 100,000 | Use batch writes |
| Max query size | 100 KB | Keep queries reasonable |
| Max concurrent readers | Unlimited | ✅ |
| Write latency | Single-region primary | Accept for MVP scale |
| Read replicas | Available on Workers Paid | Enable for global low-latency reads |

---

> [!TIP]
> **Start small, ship fast.** Phase 0–1 (auth + catalog) should be deployable in 2 weeks. Get real users browsing Nigerian films immediately, then layer on community and watch parties. The Paystack integration can be tested with their sandbox in parallel. The Cloudflare free tier is generous enough for MVP traffic — you won't need a paid plan until you're past 100 daily actives.
