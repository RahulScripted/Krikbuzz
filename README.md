# Krikbuzz Live

A real-time, mobile-first cricket match centre with AI commentary, grounded match Q&A, over predictions, fan chat moderation, a dedicated encrypted Admin Console, WebSocket replay for lossless reconnects, and feature-organized test suites.

> **Always-live demo match:** `Royal Challengers Bengaluru` vs `Kolkata Knight Riders` (`matchId: "demo"`), looping forever with **2-min full-screen victory celebration → 1-min announcement → Toss decision → 4-min wait → First ball**.

---

## Architecture & Flow Diagrams (`docs/`)

![Krikbuzz Live System Architecture](./docs/architecture-diagram.svg)

| Diagram | Description |
| --- | --- |
| [System Architecture SVG](./docs/architecture-diagram.svg) | Full system topology (`client/`, `admin/`, `server/`, `WsHub`, PostgreSQL, Redis, LLM + circuit breaker) |
| [WebSocket Replay Flow](./docs/ws-replay-flow.svg) | Room-before-replay, `waiting[]` queue, and gapless `since=<seq>` reconnect |
| [Match Lifecycle & Toss Flow](./docs/match-lifecycle-flow.svg) | Win → 2m celebration → 1m announcement → Toss → 4m wait → Live play → Timeouts → Innings break |
| [Auth & Encryption Flow](./docs/auth-encryption-flow.svg) | Separate AES-256-GCM keys, admin signup lock, blocked-user denial, and admin-only birthday check |
| [AI Grounding & Circuit Breaker Flow](./docs/ai-grounding-flow.svg) | Fact-only Q&A, numeric guardrails, refusal, and 3-failure / 30s circuit breaker |

See [ARCHITECTURE.md](./ARCHITECTURE.md) for walkthrough talking points and 100k-fan scaling analysis.

---

## Repository Structure

| Path | Description |
| --- | --- |
| [`client/`](./client) | Fan Match Centre — React, Vite, TypeScript, Tailwind CSS v4, TanStack Query, Redux Toolkit, `ClickSpark`, PWA |
| [`server/`](./server) | Express 5 API, `WsHub`, Ball Simulator, PostgreSQL migrations & Redis pub/sub |
| [`admin/`](./admin) | Dedicated Admin Analytics & Operations Console — React, Vite, TypeScript, Tailwind CSS v4, animated Recharts `DonutChart`, `ClickSpark` |
| [`test/`](./test) | Feature-organized Playwright suites (`auth`, `live-feed`, `predictions`, `chat`, `ai`, `admin`, `ui`) |
| [`docs/`](./docs) | Standalone SVG architecture and flow diagrams |
| [`READINESS.md`](./READINESS.md) | Honest rubric score and verification checklist |

---

## Feature-Organized Test Suites (`test/`)

```powershell
cd test
npm run test:unit          # Server Vitest unit tests (24 tests)
npm run test:auth          # Signup, login, logout, duplicate 409, admin birthday RBAC
npm run test:live-feed     # Health, matches, balls pagination, metrics
npm run test:predictions   # Leaderboard, auth required, invalid bucket 400
npm run test:chat          # Safe send, HTML strip, 422 moderation, 429 rate limit
npm run test:ai            # Grounded Q&A, refusal, summaries
npm run test:admin         # RBAC 401/403 on admin & simulator endpoints
npm run test:ui            # Compact CAPTCHA, Ask AI gate, 360px mobile overflow
npm run test:all-features  # Run every functional suite above
```

---

## Quick Start (Local Development)

### 1. Server (`http://localhost:8080`)
```powershell
cd server
npm install
npm run migrate   # applies all migrations including 007_user_blocked.sql
npm run dev
```

### 2. Fan Client (`http://localhost:5173`)
```powershell
cd client
npm install
npm run dev
```

### 3. Admin Console (`http://localhost:5174`)
```powershell
cd admin
npm install
npm run dev
```

> **Note:** `tsx watch` does not reload `.env.local` changes — restart `server`, `client`, and `admin` whenever you rotate encryption keys or update `ADMIN_BIRTHDAY`.

---

## Environment Variables (no secrets in code)

| App | Variable | Purpose |
| --- | --- | --- |
| `server` | `DATABASE_URL` | PostgreSQL connection string |
| `server` | `JWT_SECRET` | HS256 JWT signing secret (min 32 chars) |
| `server` | `AUTH_PAYLOAD_KEY` | AES-256-GCM key for fan auth (required) |
| `server` | `ADMIN_PAYLOAD_KEY` | Separate AES-256-GCM key for `/api/admin/*` (required) |
| `server` | `ADMIN_BIRTHDAY` | Admin-only birthday security answer (`YYYY-MM-DD`, required) |
| `server` | `ADMIN_EMAIL` | Optional email blocked from public signup |
| `server` | `SIM_INTERVAL_MS` | Ball interval ms (default `5000`; set `2500` for `<= 3s` contract) |
| `server` | `REDIS_URL` | Optional Redis URL for multi-instance WS pub/sub |
| `server` | `GEMINI_API_KEY` | Optional LLM key for commentary, Q&A & moderation |
| `client` | `VITE_AUTH_PAYLOAD_KEY` | Must match server `AUTH_PAYLOAD_KEY` |
| `client` | `VITE_ADMIN_URL` | Admin redirect URL (default `http://localhost:5174`) |
| `admin` | `VITE_ADMIN_PAYLOAD_KEY` | Must match server `ADMIN_PAYLOAD_KEY` |

---

## Core API & WebSocket Contract

- `GET /api/health` → `{ "status": "ok" }`
- `GET /api/metrics` → latency percentiles (`p50`, `p95`, `p99`)
- `POST /api/auth/signup` · `POST /api/auth/login` · `POST /api/auth/logout` · `POST /api/auth/admin-security-check`
- `GET /api/matches` · `GET /api/matches/:id/balls?since=<seq>&limit=<n>`
- `WS /ws?matchId=<id>&since=<seq>` (emits `welcome`, `ball`, `toss`, `delay`, `overIntro`, `batterIntro`, `chat`, `commentary`)
- `POST /api/matches/:id/predictions` · `GET /api/matches/:id/leaderboard`
- `POST /api/matches/:id/chat` (`422` on abuse, `429` over 5 msgs / 10s)
- `POST /api/matches/:id/ask` · `GET /api/matches/:id/summaries`
- `POST /api/matches/:id/simulate` (admin only)
- `/api/admin/*` (encrypted with `ADMIN_PAYLOAD_KEY`): `login`, `overview`, `users`, `users/:id/block`, `predictions`, `chat`, `chat/:id/delete`, `simulate`
