# Krikbuzz Live — Fan Web Client (`client/`)

Mobile-first React 19 + Vite + TypeScript + Tailwind CSS v4 frontend for the live cricket match centre.

## Key Features
- **Live Match Centre (`/`)**: Real-time WebSocket scoreboard (`HeroBoard`), `CometDial` delivery speed, `CreaseTable` with batting hand & bowling style, live `OverStrip` commentary (`cricket-ball.webp`), full `Scorecard`, `Squads`, `Overs`, `Graphs`, `Predictions`, `Tournament` (8-team, 16-match T20 bracket with exact NRR), and `Fan Chat`.
- **Shareable Past Match Replays (`/past/:fixtureId`)**: Complete read-only Match Centre (`Info` → `Chat`) for completed fixtures, with `Player of the Match`, full scorecards, ball-by-ball replay, and locked read-only `Predictions` / `Chat`.
- **Account & Security Routes**:
  - `/login`: Encrypted sign in & signup (strong password checklist, compact CAPTCHA, admin-only birthday verification).
  - `/settings`: Dedicated profile/email/password management route (requires current password for email changes, inline eye icons, toast notifications, AES-256-GCM encrypted).
  - `/reset-password`: Unified 2-step **Email → 6-digit OTP** reset flow using animated **`<CodeSlots />`** (1-minute expiry, strength bar).
  - `/privacy`, `/terms`, `/legal`: Updated policy pages.
- **PWA & Notifications**: Offline scorecard caching (`public/sw.js`, explicitly bypassing `/api/auth`, `/api/admin`, `/ws`) and browser alerts for wickets/boundaries.
- **Performance**: Route & tab lazy loading + vendor chunk splitting (`vendor-react`, `vendor-motion`, `vendor-state`, `vendor-icons`).

## Environment Variables (`client/.env.local`)
Never commit real secrets. Copy from `.env.example` and configure:
```env
VITE_API_URL=http://localhost:8080
VITE_AUTH_PAYLOAD_KEY=<same-64-char-hex-key-as-server-AUTH_PAYLOAD_KEY>
```

## Commands
```bash
npm install
npm run dev       # Dev server on http://localhost:5173 (proxies /api and /ws to 8080)
npm run build     # Typecheck + production build (dist/)
npm run preview   # Preview production build with security headers
```
