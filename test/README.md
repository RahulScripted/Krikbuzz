# Krikbuzz test coverage

Playwright runs in Chromium and separates browser acceptance from API contract coverage:

- `npm run test:uat` runs user acceptance tests in `test/uat/` against the Vite client with mocked API/WebSocket responses.
- `npm run test:backend` runs HTTP and WebSocket contract tests in `test/backend/` against the running API (`API_URL`, default `http://127.0.0.1:8080`).
- `npm run test:unit` runs server domain, configuration, AI guardrail, bus, and simulator tests.
- `npm test` runs server unit tests and the UAT project.

Coverage includes authentication and validation, account/session safety, live match detail and ball replay, commentary retrieval, team winner picks and fan-favourite votes, run-bucket picks and leaderboard, chat moderation/rate limits, quick cricket reactions and animated emoji, grounded Ask AI responses, innings summaries, tabs and scorecard states, player profiles, retry/error states, responsive layout, security headers, and simulator configuration.

Backend tests require the local API and database to be running with all migrations applied. Keep the admin role out of fan acceptance cases; admin controls remain a separate future test area.
