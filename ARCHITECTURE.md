# Krikbuzz Live — Architecture

## 1. System Overview

```mermaid
flowchart TB
  subgraph Client["Web Client (React 19 + Vite + PWA)"]
    UI["Match Centre UI (Lazy Tabs + DonutChart + LeaderboardCard)"]
    Store["Redux Toolkit + TanStack Query"]
    SW["Service Worker (Offline Scorecard Cache)"]
    WSClient["LiveFeed WebSocket Client"]
  end

  subgraph API["Node.js + Express 5 + ws Server"]
    MW["Correlation ID + Brotli/Gzip + Rate Limit + p95 Metrics"]
    Routes["REST API (/api/auth, /api/matches, /api/assistant)"]
    MatchSvc["MatchService + Pure Cricket Engine"]
    Sim["Demo Ball Simulator"]
    Social["SocialService (Predictions, Chat, Grounded Ask)"]
    Hub["WsHub (/ws?matchId&since)"]
    AI["GeminiAssistant + Groq Fallback + Circuit Breaker"]
  end

  subgraph Data["Data & Messaging"]
    PG[("PostgreSQL (users, matches, balls, predictions, chat, commentary)")]
    Redis[("Redis Pub/Sub (Multi-Instance Fan-Out)")]
    LLM["Gemini / Groq REST APIs"]
  end

  UI --> Store
  Store --> Routes
  Store --> SW
  WSClient <--> Hub
  MW --> Routes
  Routes --> MatchSvc
  Routes --> Social
  Sim --> MatchSvc
  MatchSvc --> PG
  Social --> PG
  Social --> AI
  AI --> LLM
  MatchSvc --> Redis
  Social --> Redis
  Redis --> Hub
```

## 2. How a Reconnecting Fan Gets Missed Balls

```mermaid
sequenceDiagram
  participant Fan as Client (LiveFeed)
  participant Hub as WsHub (/ws)
  participant Mem as MatchService / PostgreSQL

  Fan->>Hub: Connect /ws?matchId=demo&since=42
  Hub->>Hub: Add fan to room BEFORE replay (waiting = [])
  Hub->>Fan: welcome { lastSeq: 45, paused, delay }
  Hub->>Mem: ballsSince("demo", 42)
  Mem-->>Hub: balls [43, 44, 45]
  Note over Hub: Live ball 46 arrives mid-replay -> queued in fan.waiting
  Hub->>Fan: Replay balls 43, 44, 45 (cursor = 45)
  Hub->>Fan: Drain fan.waiting -> ball 46
  Hub->>Hub: fan.waiting = null (live stream from 47+)
```

- Subscribing to the room **before** querying `ballsSince` and buffering live deliveries in `fan.waiting` guarantees **zero missed balls** and **zero duplicates** during reconnects.
- If `welcome.lastSeq < client.last` (e.g., match reset), `LiveFeed` triggers `onReset` to resync the full match state cleanly.

## 3. How We Stop the AI From Inventing Stats

1. **Deterministic Intent Routing**: `askIntent()` maps questions to known stored intents (`top_scorer`, `best_bowler`, `score`, `target`, `last_over`, `run_rate`, `at_crease`, `result`). Anything outside those returns `REFUSAL` immediately.
2. **Database-First Facts**: `SocialService.askGrounded()` computes the exact answer directly from PostgreSQL-backed `MatchService` scorecard/ball state before any LLM is called.
3. **Strict Numeric Guardrail (`safeRewrite`)**: If Gemini/Groq rephrases the verified answer or commentary, `safeRewrite()` extracts every number (`\d+(?:\.\d+)?`) from the LLM output and rejects the response if **any** number is not present in the verified source text (or if it exceeds length/line limits), falling back to the exact deterministic answer.
4. **Circuit Breaker**: After 3 consecutive LLM failures/timeouts, `GeminiAssistant` opens its circuit for 30 seconds and serves instant local grounded responses without blocking the user or the live ball feed.

## 4. What Breaks First at 100,000 Fans

1. **Single-Instance WebSocket Fan-Out & Event Loop**:
   - At 100k concurrent WebSocket connections on one Node process, socket file descriptors, per-connection memory buffers, and synchronous `ws.send` fan-out saturate the single event loop and NIC bandwidth.
   - **Mitigation**: Run stateless API/WS pods behind a Layer-4/Layer-7 load balancer, fan out ball events via **Redis Pub/Sub** (`RedisBus`), and cap slow-consumer `bufferedAmount` (`MAX_BUFFERED_BYTES`) so stalled clients drop and reconnect cleanly via `since=<seq>`.
2. **PostgreSQL Connection Pool & Write Contention**:
   - 100k fans hitting `/api/matches/:id` or `chat_rate_limits` simultaneously will exhaust `pg` pool connections.
   - **Mitigation**: Serve static assets via CDN/PWA cache, cache match snapshots in Redis, use PgBouncer + read replicas for `/balls` and `/leaderboard`, and move rate-limit counters to Redis.
