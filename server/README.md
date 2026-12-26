# Krikbuzz Live — API & WebSocket Server (`server/`)

Express 5, TypeScript, PostgreSQL (`pg`), Redis (`redis`), `ws`, and Nodemailer backend powering the always-live match centre.

## Key Endpoints
- `GET /api/health` → `{ "status": "ok" }`
- `GET /api/metrics` → uptime, request count, error count, p50/p95/p99 latencies
- `POST /api/auth/signup` | `POST /api/auth/login` | `POST /api/auth/logout` | `GET /api/auth/me`
- `PATCH /api/auth/profile` (requires `currentPassword` when email changes) | `PATCH /api/auth/password`
- `POST /api/auth/forgot-password` | `POST /api/auth/reset-password` (1-minute single-use 6-digit OTP via Brevo SMTP)
- `POST /api/auth/admin-security-check` (admin-only birthday verification)
- `GET /api/matches` | `GET /api/matches/:id` | `GET /api/matches/:id/balls?since=<seq>` | `GET /api/matches/:id/commentary`
- `GET /api/tournament` | `GET /api/tournament/fixtures/:id/details`
- `POST /api/matches/:id/predictions` | `GET /api/matches/:id/leaderboard?scope=match|all`
- `GET/POST /api/matches/:id/chat` | `POST /api/matches/:id/ask` | `POST /api/matches/:id/simulate` (admin only)
- `GET/POST/PATCH /api/admin/*` (admin only, encrypted with `ADMIN_PAYLOAD_KEY`)
- **WebSocket:** `/ws?matchId=<id>&since=<seq>` (room-before-replay, gapless ordering, `MAX_BUFFERED_BYTES` backpressure)

## Security Controls
- Strict headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-DNS-Prefetch-Control: off`, `COOP`, `CORP`, `CSP`, `HSTS` (prod), `Cache-Control: no-store, private` on auth/admin.
- CORS explicitly allows `GET,POST,PATCH,PUT,DELETE,OPTIONS`.
- `16kb` JSON payload cap returning `413` on oversized bodies.
- Separate AES-256-GCM keys for fan auth (`AUTH_PAYLOAD_KEY`) and admin (`ADMIN_PAYLOAD_KEY`).
- Strong password policy (`8+`, upper, lower, number, symbol) on signup, password change, and reset.
- Redis-backed shared auth rate limiter (`src/auth/rateLimit.ts`) with automatic in-memory fallback.

## Environment Variables (`server/.env.local`)
Never commit real secrets. Set placeholders:
```env
APP_ENV=dev
PORT=8080
DATABASE_URL=postgres://<user>:<password>@<host>:5432/<db>
REDIS_URL=redis://<host>:6379
JWT_SECRET=<random-string-at-least-32-chars>
AUTH_PAYLOAD_KEY=<64-char-hex-key>
ADMIN_PAYLOAD_KEY=<different-64-char-hex-key>
ADMIN_EMAIL=<admin-email>
ADMIN_PASSWORD=<admin-password>
ADMIN_BIRTHDAY=<YYYY-MM-DD>
SIM_INTERVAL_MS=2500
CORS_ORIGIN=http://localhost:5173,http://localhost:5174
GEMINI_API_KEY=<optional-gemini-key>
GROQ_API_KEY=<optional-groq-key>
SMTP_USER=<brevo-smtp-login>
SMTP_PASS=<brevo-smtp-key>
SENDER_EMAIL=<verified-sender-email>
```

## Commands
```bash
npm install
npm run dev                         # Watch mode on http://localhost:8080
npm run build                       # TypeScript compile (dist/)
npm test                            # Run all Vitest unit tests (10 files, 36 tests)
npm run load -- http://127.0.0.1:8080 50 15   # 50-client WS load & reconnect test
```
