# Server — Folder Structure

Express 5 + TypeScript + WebSocket (`ws`) + PostgreSQL (`pg`) + Redis (`redis`) backend (`:8080`).

```text
server/
├── .dockerignore
├── .env.example
├── Dockerfile                     # Multi-stage Node 24 Alpine runtime (non-root user)
├── package.json
├── package-lock.json
├── README.md
├── tsconfig.json
├── vitest.config.ts
├── migrations/                    # Unique, idempotent SQL migrations (auto-applied on startup)
│   ├── 001_init.sql
│   ├── 002_chat_rate_limits.sql
│   ├── 003_free_hit_penalty.sql
│   ├── 004_team_votes.sql
│   ├── 005_bowling_styles.sql
│   ├── 006_batting_hands.sql
│   ├── 007_user_blocked.sql
│   ├── 008_tournament.sql
│   ├── 009_fixture_details.sql    # Persisted wickets, result text, MVP & top performers
│   └── 010_sim_paused.sql         # Admin pause flag across instances
├── scripts/
│   ├── contract-check.ts          # Required hackathon API/WS contract verifier
│   └── load-ws.ts                 # 50-client WebSocket fan-out & reconnect load test
├── src/
│   ├── index.ts                   # Entrypoint (migrations, seed, simulator, WS hub)
│   ├── app.ts                     # Express app, allowlist CORS, VAPT headers, error handler
│   ├── config.ts                  # Validated environment config
│   ├── auth/
│   │   ├── crypto.ts              # AES-256-GCM payload envelope helpers
│   │   ├── middleware.ts          # Bearer JWT auth & RBAC (fan / admin)
│   │   ├── rateLimit.ts           # Redis-backed shared auth rate limiter + memory fallback
│   │   ├── resetTokens.ts         # 1-min single-use HMAC 6-digit OTP + legacy tokens
│   │   └── tokens.ts              # Password hashing & JWT sign/verify
│   ├── cricket/
│   │   ├── engine.ts              # Deterministic cricket rules & legal-ball state machine
│   │   ├── outcomes.ts            # Delivery outcome generator
│   │   └── scorecard.ts           # Innings card, bowling figures & fall-of-wickets builder
│   ├── db/
│   │   ├── migrate.ts             # Migration runner
│   │   ├── pool.ts                # PostgreSQL pool wrapper
│   │   └── seed.ts                # Demo match & admin account seeding
│   ├── lib/
│   │   ├── bus.ts                 # Typed event bus (incl. 'drs' & 'leaderboard')
│   │   ├── http.ts                # HttpError, Zod parser & 413 payload handler
│   │   ├── mailer.ts              # Brevo SMTP transactional email sender (non-blocking)
│   │   └── redis-bus.ts           # Multi-instance Redis Pub/Sub event bus adapter
│   ├── match/
│   │   ├── messages.ts            # Ball row <-> BallMessage & intro types
│   │   ├── service.ts             # Live match state, replay buffer & cycle transitions
│   │   ├── simulator.ts           # Always-live loop (toss, over intro, DRS OUT/NOT OUT, breaks)
│   │   └── tournament.ts          # 8-team, 16-match T20 tournament & fixture detail API
│   ├── routes/
│   │   ├── admin.ts               # Encrypted admin API, limit/offset pagination & /diagnostics
│   │   ├── assistant.ts           # Floating KRIQ AI assistant route
│   │   ├── auth.ts                # Signup, login, profile, password & OTP reset routes
│   │   └── matches.ts             # Live match, balls, over-by-over commentary, predictions, chat
│   ├── social/
│   │   ├── assistant-helpers.ts   # AssistantCard types, team aliases, win probability, top performers
│   │   ├── gemini.ts              # Gemini/Groq client, prompt-injection/leak & grounding guards
│   │   ├── rules.ts               # Prediction buckets, NFKD/leetspeak/Hinglish moderation & router
│   │   └── service.ts             # Predictions, leaderboard, votes, chat, summaries & siteAsk
│   └── ws/
│       └── hub.ts                 # WebSocket hub (since=<seq> replay + live fan-out)
└── test/                          # 10 Vitest unit & security suites (38 tests)
    ├── app-middleware.test.ts
    ├── config.test.ts
    ├── cricket-engine.test.ts
    ├── gemini.test.ts
    ├── rate-limit.test.ts
    ├── redis-bus.test.ts
    ├── reset-tokens.test.ts
    ├── security.test.ts
    ├── simulator.test.ts
    └── social-rules.test.ts
```
