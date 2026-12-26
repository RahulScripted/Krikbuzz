# Client — Folder Structure

Fan Match Centre — React 19 + Vite 8 + TypeScript + Tailwind CSS v4 + Redux Toolkit + TanStack Query (`:5173`).

```text
client/
├── .dockerignore
├── .env.example
├── .gitignore
├── Dockerfile                     # Multi-stage Vite build -> hardened Nginx Alpine
├── index.html
├── nginx.conf                     # server_tokens off, strict CSP, no *, dotfile blocks, WS proxy
├── package.json
├── package-lock.json
├── README.md
├── tsconfig.json
├── vite.config.ts                 # Code splitting + dev/preview security headers
├── public/
│   ├── _headers
│   ├── login-stadium.jpg
│   ├── logo.svg
│   ├── manifest.webmanifest       # PWA manifest
│   ├── offline.html               # Branded offline fallback page
│   └── sw.js                      # Service worker (shell + public match scorecards only)
└── src/
    ├── App.tsx                    # Routes, ErrorBoundary, Header, Footer, Assistant, OfflineOverlay
    ├── index.css
    ├── main.tsx
    ├── assets/                    # Optimized cricket-ball.webp & IPL team SVGs
    ├── components/
    │   ├── ask-ai/                # Sample question chips
    │   ├── bell-toggle/           # Notification bell toggle component
    │   ├── click-spark/           # Click visual feedback
    │   ├── code-slots/            # 6-digit OTP input component
    │   ├── comet-dial/            # Ball speed dial
    │   ├── counter/               # Animated scoreboard counter
    │   ├── drs-review/            # 3-stage TV broadcast DRS review card (OUT / NOT OUT)
    │   ├── fan-chat/              # Real-time fan chat, reactions & read-only past lock
    │   ├── graphs/                # Win probability, worm, run-rate & Manhattan charts
    │   ├── hero-board/            # Live scoreboard, CreaseTable & 2-col Match Winner overlay
    │   ├── innings-break/         # 2nd innings chase/RRR break banner
    │   ├── innings-summary/       # Top Batter/Bowler & single Match MVP card
    │   ├── match-header/          # Tab navigation bar
    │   ├── match-info/            # Venue, officials & match sheet
    │   ├── over-feed/             # Ball-by-ball commentary, lazy per-over fetch & OverStrip
    │   ├── overs/                 # Over-by-over summary grid
    │   ├── particle-rays/         # Victory celebration visual effect
    │   ├── predictions/           # Bucket picks, live leaderboard & team polls
    │   ├── scorecard/             # Batting/bowling tables & fall of wickets
    │   ├── side-panel/            # Admin controls & secondary widgets
    │   ├── squads/                # Playing XIs & bench
    │   ├── strategic-timeout/     # Timeout banner
    │   ├── tournament/            # Group tables, bracket, live auto-focus & PastMatchCentre
    │   └── ui/                    # Chart donut, knockout bracket, leaderboard & Tweenly AiRecorder
    ├── hooks/                     # useMatch (WS + leaderboard push), useQueries, useCelebrations, useAuthGate
    ├── lib/                       # api.ts, feed.ts, authCrypto.ts, engine.ts, stats.ts, confetti.ts
    ├── pages/                     # match-centre, login, settings, reset-password, legal, 404, 500
    ├── routes/pages.ts
    ├── store/                     # Redux Toolkit slices (authSlice, matchSlice)
    ├── types/                     # Shared API & WS message types
    ├── ui/
    │   ├── assistant/
    │   │   ├── index.tsx          # KRIQ floating drawer & voice capture
    │   │   └── components/
    │   │       ├── AssistantCardView.tsx   # Rich live/past/venue/poll/leaderboard/standings cards
    │   │       └── MicPermissionModal.tsx  # Pre-permission microphone dialog
    │   ├── offline-overlay/       # Real-time offline screen with last synced score
    │   ├── header/                # Top bar, direct Notification prompt & AccountMenu
    │   ├── footer/                # Branded footer, socials & legal links
    │   ├── matches-ticker/        # Live & Past Matches dropdown ticker
    │   └── ...                    # skeletons, status-page, team-badge, warm-tooltip, empty, captcha
    └── utilities/                 # BallMark & PlayerAvatar
```
