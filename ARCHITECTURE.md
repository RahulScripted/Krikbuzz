# Krikbuzz Live — Architecture

## 1. System Overview

![Krikbuzz Live System Architecture](./docs/architecture-diagram.svg)

```mermaid
flowchart TB
  subgraph Client["Fan Web Client (client/ · React 19 + Vite + PWA)"]
    UI["Match Centre UI (Lazy Tabs + CometDial + DonutChart + LeaderboardCard + ClickSpark)"]
    Store["Redux Toolkit + TanStack Query"]
    SW["Service Worker (Offline Scorecard Cache)"]
    WSClient["LiveFeed WebSocket Client"]
  end

  subgraph Admin["Admin Console (admin/ · React 19 + Vite + Recharts)"]
    AdminUI["Analytics, Health/Latency, Users (Block/Unblock), Chat, Predictions & Simulator"]
    AdminCrypto["AES-256-GCM (VITE_ADMIN_PAYLOAD_KEY)"]
  end

  subgraph API["Node.js + Express 5 + ws Server (server/)"]
    MW["Helmet-grade Security Headers + HSTS + CORS (incl. PATCH) + 16kb Cap (413) + Redis Auth Rate Limit + p95 Metrics"]
    Routes["REST API (/api/auth/* AES-256-GCM + Brevo SMTP OTP, /api/matches, /api/tournament/past, /api/tournament/fixtures/:id/details, /api/assistant)"]
    AdminRoutes["Admin API (/api/admin/* · pagination + /diagnostics 7-check self-test)"]
    MatchSvc["MatchService + Pure Cricket Engine + Ring Buffer (2000 balls)"]
    Sim["Ball Simulator (Win 2m → Ann 1m → Toss → Live + 3-stage DRS OUT/NOT OUT)"]
    Social["SocialService + assistant-helpers (Predictions, WS Leaderboard, Votes, Chat, KRIQ)"]
    Hub["WsHub (/ws?matchId&since · MAX_BUFFERED_BYTES backpressure)"]
    AI["GeminiAssistant + Groq Fallback + Prompt-Injection/Leak + Numeric/Event Guards + Circuit Breaker"]
  end

  subgraph Data["Data & Messaging"]
    PG[("PostgreSQL (users, matches, balls, predictions, team_votes, chat, summaries, past_tournaments)")]
    Redis[("Redis Pub/Sub (Multi-Instance Fan-Out)")]
    LLM["Gemini / Groq REST APIs"]
  end

  UI --> Store
  Store --> Routes
  Store --> SW
  WSClient <--> Hub
  AdminUI --> AdminCrypto
  AdminCrypto --> AdminRoutes
  MW --> Routes
  MW --> AdminRoutes
  Routes --> MatchSvc
  Routes --> Social
  AdminRoutes --> MatchSvc
  AdminRoutes --> PG
  Sim --> MatchSvc
  MatchSvc --> PG
  Social --> PG
  Social --> AI
  AI --> LLM
  MatchSvc --> Redis
  Social --> Redis
  Redis --> Hub
```

## 2. Admin Console & Double-Key Security

See also [`docs/drs-tournament-flow.svg`](./docs/drs-tournament-flow.svg) for the 3-stage DRS camera review and past-tournament archiving flow, and [`FOLDER-STRUCTURE.md`](./FOLDER-STRUCTURE.md) for the modularized directory layout.

See [auth-encryption-flow.svg](./docs/auth-encryption-flow.svg).

- **Separate Encryption Keys:** Fan auth uses `AUTH_PAYLOAD_KEY` (`VITE_AUTH_PAYLOAD_KEY`), while `/api/admin/*` uses a completely separate `ADMIN_PAYLOAD_KEY` (`VITE_ADMIN_PAYLOAD_KEY`). Both are stored strictly in `.env.local` / deployment secrets with zero hardcoded fallbacks.
- **Admin-Only Verification:**
  - Public signup rejects `ADMIN_EMAIL` or any existing `role = 'admin'` email with `403`.
  - After admin login (email + password + CAPTCHA), the server checks the birthday date via `POST /api/auth/admin-security-check` against `process.env.ADMIN_BIRTHDAY` (never exposed in client code, never shown to fans).
- **Blocked Users:** Admin can block/unblock users from `admin/` (`users.blocked`, `users.blocked_reason`). Blocked users are denied login (`403 account_blocked`) even with the correct password.
- **Live Observability:** Admin reads API health, PostgreSQL query latency, `p50`/`p95`/`p99` request latencies, live WebSocket count (`hub.count('demo')`), chat moderation logs, prediction picks, and simulator controls (`start`, `stop`, `reset`).

## 3. How a Reconnecting Fan Gets Missed Balls

See [ws-replay-flow.svg](./docs/ws-replay-flow.svg).

```mermaid
sequenceDiagram
  participant Fan as Client (LiveFeed)
  participant Hub as WsHub (/ws)
  participant Mem as MatchService / PostgreSQL

  Fan->>Hub: Connect /ws?matchId=demo&since=42
  Hub->>Hub: Add fan to room BEFORE replay (waiting = [])
  Hub->>Fan: welcome { lastSeq: 45, paused, delay, toss }
  Hub->>Mem: ballsSince("demo", 42)
  Mem-->>Hub: balls [43, 44, 45]
  Note over Hub: Live ball 46 arrives mid-replay -> queued in fan.waiting
  Hub->>Fan: Replay balls 43, 44, 45 (cursor = 45)
  Hub->>Fan: Drain fan.waiting -> ball 46
  Hub->>Hub: fan.waiting = null (live stream from 47+)
```

- Subscribing to the room **before** querying `ballsSince` and buffering live deliveries in `fan.waiting` guarantees **zero missed balls** and **zero duplicates** during reconnects.
- If `welcome.lastSeq < client.last` (e.g., match reset), `LiveFeed` triggers `onReset` to resync the full match state cleanly.

## 4. Match Lifecycle, Toss & Celebration Flow

See [match-lifecycle-flow.svg](./docs/match-lifecycle-flow.svg).

- **Match Win** → Full-screen `ParticleRays` overlay + continuous dual-side confetti for **2 minutes**.
- **Announcement** → Next cycle begins with a **1-minute** countdown banner in Live commentary.
- **Toss** → Server selects toss winner + choice (`bat` / `field`), broadcasts WS `toss` event (also included in `welcome` for late joiners), and waits **4 minutes** (**5 minutes total** pre-match window) before the first ball.
- **Live Play** → Opening batters and bowler figures show together on Over 1; Strategic Timeouts trigger after Overs 6 & 14; Innings Break runs between innings.

## 5. How We Stop the AI From Inventing Stats

See [ai-grounding-flow.svg](./docs/ai-grounding-flow.svg).

1. **Deterministic Intent Routing**: `askIntent()` maps questions to known stored intents (`top_scorer`, `best_bowler`, `score`, `target`, `last_over`, `run_rate`, `at_crease`, `result`). Anything outside those returns `REFUSAL` immediately.
2. **Database-First Facts**: `SocialService.askGrounded()` computes the exact answer directly from PostgreSQL-backed `MatchService` scorecard/ball state before any LLM is called.
3. **Strict Numeric Guardrail (`safeRewrite`)**: If Gemini/Groq rephrases the verified answer or commentary, `safeRewrite()` extracts every number (`\d+(?:\.\d+)?`) from the LLM output and rejects the response if **any** number is not present in the verified source text (or if it exceeds length/line limits), falling back to the exact deterministic answer.
4. **Circuit Breaker**: After 3 consecutive LLM failures/timeouts, `GeminiAssistant` opens its circuit for 30 seconds and serves instant local grounded responses without blocking the user or the live ball feed.

## 6. What Breaks First at 100,000 Fans (and Mitigations)

| Bottleneck at 100k Fans | Already Implemented in Code | Production Infra Mitigation |
| --- | --- | --- |
| **Single-process WS fan-out & slow consumers** | Serialized JSON broadcast once per ball, `MAX_BUFFERED_BYTES` drop + reconnect via `since=<seq>`, `RedisBus` pub/sub (`REDIS_URL`), 2000-ball in-memory ring buffer | Multi-pod stateless WS cluster behind L4/L7 load balancer with OS `ulimit -n` tuned for high FD count |
| **PostgreSQL pool exhaustion & read spikes** | Paginated `/api/matches/:id/balls` (`limit`/`offset`), `/summaries` fetched only after innings end, PWA offline scorecard cache, Brotli/Gzip compression | CDN for static assets, Redis snapshot cache for `/matches/:id` and `/leaderboard`, PgBouncer + read replicas |
| **Rate-limit write contention** | Global API rate limiter (`240 req/min`), auth attempt limiter, DB-backed chat rate limit (`5 msg / 10s`) | Move rate-limit counters to Redis sliding windows so all pods share state atomically |
| **External LLM latency / outage** | Async non-blocking ball commentary + **3-fail / 30s circuit breaker** + deterministic local fallbacks | Dedicated background worker queue for commentary generation |
