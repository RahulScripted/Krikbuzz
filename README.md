# Krikbuzz Live

A real-time, mobile-first cricket match centre with AI commentary, grounded match Q&A, over predictions, fan chat moderation, a dedicated encrypted Admin Console, WebSocket replay for lossless reconnects, and feature-organized test suites.

> **Always-live 8-team T20 Champions Cup tournament:** Starts from Match 1 (`Group A` & `Group B` round-robin → `Semi-Finals` → `3rd Place` → `Grand Final`) on `matchId: "demo"`, with **2-min full-screen victory celebration → 1-min announcement → Toss decision → 4-min wait → First ball**. Includes shareable **`/past/:fixtureId`** full match replays, **`/settings`** (encrypted profile/password updates), and **`/reset-password`** (Brevo SMTP 1-minute 6-digit OTP with `<CodeSlots />`).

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
| [DRS Camera Review & Past Tournament Flow](./docs/drs-tournament-flow.svg) | 3-stage TV umpire DRS review (`OUT`/`NOT OUT`) and season archiving into `past_tournaments` |

See [ARCHITECTURE.md](./ARCHITECTURE.md) for walkthrough talking points and 100k-fan scaling analysis, and [FOLDER-STRUCTURE.md](./FOLDER-STRUCTURE.md) for the complete repository layout (each sub-folder also has its own `FOLDER-STRUCTURE.md`).

---

## Repository Structure

| Path | Description |
| --- | --- |
| [`client/`](./client) | Fan Match Centre — React, Vite, TypeScript, Tailwind CSS v4, TanStack Query, Redux Toolkit, `ClickSpark`, PWA |
| [`server/`](./server) | Express 5 API, `WsHub`, Ball Simulator, PostgreSQL migrations & Redis pub/sub |
| [`admin/`](./admin) | Dedicated Admin Analytics & Operations Console — React, Vite, TypeScript, Tailwind CSS v4, animated Recharts `DonutChart`, `ClickSpark` |
| [`test/`](./test) | Feature-organized Playwright suites (`auth`, `live-feed`, `predictions`, `chat`, `ai`, `admin`, `ui`) |
| [`docs/`](./docs) | Standalone SVG architecture and flow diagrams (6 diagrams) |
| [`FOLDER-STRUCTURE.md`](./FOLDER-STRUCTURE.md) | Root index linking to per-folder `FOLDER-STRUCTURE.md` docs |
| [`docker-compose.yml`](./docker-compose.yml) | Full stack (Postgres 16, Redis 7, server, client, admin) with hardened Nginx |
| [`render.yaml`](./render.yaml) | 4-service Render blueprint (`krikbuzz-redis`, `krikbuzz-live`, `krikbuzz-client`, `krikbuzz-admin`) |
| [`.github/workflows/`](./.github/workflows) | Node 24 CI (`ci.yml`) + manual post-deploy Playwright E2E (`e2e-post-deploy.yml`) |

---

## Feature-Organized Test Suites (`test/`)

```powershell
cd test
npm run test:unit          # Server Vitest unit tests (10 files, 38 tests)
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


---

## Hackathon Contract & Requirements Checklist

### Required Contract
- `GET /api/health` → `{ "status": "ok" }`
- `POST /api/auth/signup` & `POST /api/auth/login` → `{ "token": "...", "user": {...} }` (Bearer JWT; supports AES-256-GCM encrypted & plain JSON)
- `GET /api/matches` & `GET /api/matches/:id/balls?since=<seq>` → `{ "balls": [...] }` (ascending sequence order)
- `WebSocket /ws?matchId=<id>&since=<seq>` → JSON messages with `"type": "ball"` and strictly increasing integer `"seq"`
- `POST /api/matches/:id/predictions` `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`)
- `GET /api/matches/:id/leaderboard`, `POST /api/matches/:id/chat`, `POST /api/matches/:id/ask` → `{ "answer": "..." }`
- `POST /api/matches/:id/simulate` (admin-only: `401` / `403` enforced)

### Core Requirements (M1–M7), Scale & Bonus
- **M1 Auth & roles:** Strong password policy, encrypted auth endpoints, Redis-backed rate limit, Brevo SMTP alerts + 1-min 6-digit OTP reset, RBAC
- **M2 Live feed & data model:** Pure cricket engine & scorecard, legal-ball overs, RR, full 8-team 16-match T20 tournament + `/past/:fixtureId`
- **M3 Realtime & replay:** 50-client WS load test passed locally (`median 2 ms, worst 3 ms`, 39 drops/reconnects, **0 lost/duplicates**)
- **M4 Predictions & leaderboard:** Over locking, 1 prediction per fan per over, `10 / 3 / 0` scoring, `This Match` / `All Time` scope
- **M5 Fan chat:** Realtime WS chat, 5 msg / 10s rate limit (`429`), AI moderation (`422`), HTML stripped, blocked-user cleanup
- **M6 AI:** Non-blocking per-ball commentary, fact-only Q&A, `safeRewrite()` numeric guardrail, 3-fail / 30s circuit breaker
- **M7 Product quality:** Mobile-first UI, skeletons, empty/error states, VAPT headers, code splitting (`client` entry `238 kB` / `75 kB` gzip)
- **G1 Redis pub/sub:** `RedisBus` ready for multi-instance fan-out when `REDIS_URL` is configured
- **G2 AI innings summary:** Top Batter/Bowler on innings 1 + single `Player of the Match (MVP)` Match Summary after innings 2
- **Browser push notifications (`BellToggle` + `Notification` API), hardened offline PWA scorecard (`sw.js` + `offline.html` + `OfflineOverlay`), and Voice "Ask the match" (`<AiRecorder />` + `SpeechRecognition` `en-IN`).**

---

## Test Logins & Feature Status

- **Fan Account:** Sign up with any email directly on `https://krikbuzz-client.onrender.com` (role defaults to `fan`; public signup blocks `ADMIN_EMAIL`).
- **Admin Console:** Sign in at `https://krikbuzz-admin.onrender.com` using the seeded `ADMIN_EMAIL` / `ADMIN_PASSWORD` configured in the server environment (never hardcoded in the repository).

| Feature | Status | Notes |
| --- | --- | --- |
| Auth, RBAC, OTP Reset & Rate Limiting | Live | `bcrypt`, JWT, `fan`/`admin`, 1-min 6-digit OTP via Brevo SMTP |
| Live Scoreboard, Simulator & 8-Team Tournament | Live | `demo` match, `<= 2.5s` balls, DRS 3-stage review, Past Tournaments podium |
| WebSocket Fan-Out & Lossless Replay | Live | Verified 50 clients on Render (`19 ms` worst, 33 drops / 0 lost) |
| Predictions, Polls & Leaderboard | Live | Over locking, `10/3/0` scoring, WS-triggered refresh |
| Moderated Fan Chat | Live | `429` (5 msgs / 10s), `422` AI + regex moderation, HTML stripping |
| AI Commentary, Grounded `KRIQ` Q&A & Voice | Live | Numeric/event/prompt-injection guards, 3-fail/30s circuit breaker |
| Admin Console & 7-Check Diagnostics | Live | Encrypted `/api/admin/*`, pagination, block/delete, simulator controls |
| Offline PWA & Push Notifications | Live | `sw.js`, `offline.html`, `OfflineOverlay`, wicket/six/four browser alerts |

## AI Usage Log

- **Runtime AI inside the app (`server/src/social/gemini.ts`):** Uses Gemini / Groq for non-blocking per-ball commentary rephrasing, grounded `KRIQ` match Q&A, innings summaries, and chat moderation. All outputs pass deterministic guardrails (`safeRewrite()`, `numbersGrounded()`, `eventWordsSafe()`, prompt-leak/injection filters) with a 3-fail / 30s circuit breaker and Postgres-backed local fallbacks.
- **Development assistance:** Used AI coding tools to accelerate UI boilerplate, SVG diagrams, Playwright test scaffolding, and security/performance audits. All architecture, code paths, migrations, and live deployments were reviewed, tested, and verified by the author.
