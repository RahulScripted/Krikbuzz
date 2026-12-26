# Test Suite — Folder Structure

Feature-organized Playwright E2E test suites verifying the full Krikbuzz Live application.

```text
test/
├── package.json                   # npm scripts per feature + test:all-features + load
├── package-lock.json
├── playwright.config.ts           # Projects mapped per feature folder
├── README.md
├── admin/
│   └── admin.spec.ts              # Admin RBAC & console checks
├── ai/
│   └── ai.spec.ts                 # Grounded Q&A, refusals & commentary checks
├── auth/
│   └── auth.spec.ts               # Signup, login, logout, 409 dup, 401 wrong pw & reset flow
├── backend/
│   ├── api.spec.ts                # Core API contract checks
│   └── post-deploy.spec.ts        # Live health, VAPT headers & AI latency smoke check
├── chat/
│   └── chat.spec.ts               # Safe send, 422 moderation & 429 rate limit
├── live-feed/
│   └── live-feed.spec.ts          # Sequenced balls, scoreboard & WS replay
├── predictions/
│   └── predictions.spec.ts        # Buckets, auth gate & leaderboard checks
├── tournament/
│   ├── past-match.spec.ts         # Fixture details API, single header & read-only chat lock
│   └── tournament.spec.ts         # Group standings, fixtures & bracket checks
├── uat/
│   ├── fixtures.ts
│   └── match-centre.spec.ts
└── ui/
    └── match-centre.spec.ts       # Responsive layout & accessibility basics
```
