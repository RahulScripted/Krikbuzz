# Krikbuzz Live — Root Folder Structure

Top-level layout of the monorepo. For detailed file trees inside each workspace, see its own `FOLDER-STRUCTURE.md`:

- [`server/FOLDER-STRUCTURE.md`](./server/FOLDER-STRUCTURE.md) — Express 5 + WebSocket + Postgres + Redis backend
- [`client/FOLDER-STRUCTURE.md`](./client/FOLDER-STRUCTURE.md) — Fan Match Centre (React 19 + Vite 8 + Tailwind v4)
- [`admin/FOLDER-STRUCTURE.md`](./admin/FOLDER-STRUCTURE.md) — Dedicated Admin Console (React + Vite + Recharts)
- [`test/FOLDER-STRUCTURE.md`](./test/FOLDER-STRUCTURE.md) — Feature-organized Playwright E2E test suites

```text
Krikbuzz/
├── .github/
│   └── workflows/
│       └── ci.yml                 # GitHub Actions: builds, unit tests & manual post-deploy E2E
├── .env.docker.example            # Secret-free Docker Compose env template
├── docker-compose.yml             # Postgres 16 + Redis 7 + server + client + admin
├── render.yaml                    # 4-service Render blueprint (redis, api, client, admin)
├── ARCHITECTURE.md                # System design, scaling to 100k fans & trade-offs
├── FOLDER-STRUCTURE.md            # Root index (this file)
├── READINESS.md                   # Rubric score, test output & walkthrough notes
├── README.md                      # Project overview, setup & contract guide
├── docs/                          # Standalone architecture & flow SVG diagrams
│   ├── ai-grounding-flow.svg
│   ├── architecture-diagram.svg
│   ├── auth-encryption-flow.svg
│   ├── match-lifecycle-flow.svg
│   └── ws-replay-flow.svg
├── server/                        # See server/FOLDER-STRUCTURE.md
├── client/                        # See client/FOLDER-STRUCTURE.md
├── admin/                         # See admin/FOLDER-STRUCTURE.md
└── test/                          # See test/FOLDER-STRUCTURE.md
```
