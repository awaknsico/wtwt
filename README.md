# WTWT — What To Watch Tonight

A Nigerian-first curated indie film & watch-party platform built on Cloudflare.

## Architecture

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS v4
- **API:** Cloudflare Python Workers (FastAPI on Pyodide)
- **Realtime:** Cloudflare Durable Objects (TypeScript) for watch party sync
- **Database:** Cloudflare D1 (SQLite at the edge)
- **Cache:** Cloudflare KV
- **Storage:** Cloudflare R2
- **Payments:** Paystack (NGN)

## Development

```bash
pnpm install
pnpm dev
```

## Project Structure

```
apps/
  web/       — React frontend
  api/       — Python FastAPI Worker
  realtime/  — TypeScript Durable Object Worker
packages/
  shared-types/ — Shared TypeScript types
```
