# Krikbuzz Live — Test Suites (`test/`)

Feature-organized Playwright end-to-end and API contract test suites covering the full Krikbuzz Live platform.

## Directory Layout
| Folder | Coverage |
| --- | --- |
| `auth/` | Signup, login, logout, duplicate `409`, wrong password `401`, admin birthday RBAC `403`, forgot-password `200`, invalid reset token `400` |
| `live-feed/` | Health endpoint, matches list, ascending paginated `balls?since=`, `/api/metrics` |
| `predictions/` | Leaderboard, auth gate `401`, invalid bucket `400` |
| `tournament/` | Tournament standings/bracket + `past-match.spec.ts` (`/api/tournament/fixtures/:id/details`, `400`/`404`, single header on `/terms`) |
| `chat/` | Safe message send, HTML stripping, `422` AI moderation, `429` rate limiting |
| `ai/` | Grounded match Q&A, external trivia refusal, innings summaries |
| `admin/` | Admin RBAC `401`/`403` on admin & simulator routes |
| `ui/` | CAPTCHA compactness, Ask AI login gate, 360px mobile overflow checks |

## Commands
Start `server/` (`http://127.0.0.1:8080`) and `client/` (`http://127.0.0.1:5173`) first, then run:
```bash
npm install
npm run test:unit           # Server Vitest unit tests (10 files, 36 tests)
npm run test:auth           # Auth & OTP reset checks
npm run test:live-feed      # Live feed & contract checks
npm run test:predictions    # Predictions & leaderboard checks
npm run test:chat           # Chat moderation & rate-limit checks
npm run test:ai             # AI grounding & refusal checks
npm run test:admin          # Admin RBAC checks
npm run test:ui             # Responsive & UI checks
npm run test:all-features   # Run all feature Playwright suites
```

## Notes
- Test files read `API_URL` (default `http://127.0.0.1:8080`) and `APP_URL` (default `http://127.0.0.1:5173`) from environment variables.
- No real credentials or API keys are committed anywhere in `test/`.
