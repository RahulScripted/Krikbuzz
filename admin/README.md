# Krikbuzz Live — Encrypted Admin Console (`admin/`)

Dedicated operations & analytics dashboard for Krikbuzz Live administrators (React 19, Vite, TypeScript, Tailwind CSS v4, Recharts).

## Key Features
- **Dedicated Encryption Channel**: Uses a separate AES-256-GCM key (`VITE_ADMIN_PAYLOAD_KEY`) distinct from fan auth.
- **Overview & Health**: API/DB health checks, p50/p95/p99 latency, active online fan count, animated `DonutChart` and `AreaChart`.
- **Moderation & Controls**:
  - Paginated **Users** list with **Block / Unblock** (blocking removes chat messages live and excludes the user from leaderboards).
  - Paginated **Chat** & **Predictions** monitors.
  - **Simulator Controls** (pause/resume/speed/reset).
  - **CSV Export** for reporting.
- **Security Hardening**: Security headers configured in `vite.config.ts` (`X-Frame-Options: DENY`, `nosniff`, `COOP`, `CORP`, strict `CSP`) and vendor chunk splitting (`vendor-react`, `vendor-charts`, `vendor-icons`).

## Environment Variables (`admin/.env.local`)
Never commit real secrets. Configure:
```env
VITE_API_URL=http://localhost:8080
VITE_ADMIN_PAYLOAD_KEY=<same-64-char-hex-key-as-server-ADMIN_PAYLOAD_KEY>
```

## Commands
```bash
npm install
npm run dev       # Dev server on http://localhost:5174
npm run build     # Typecheck + production build (dist/)
npm run preview   # Preview production build with security headers
```
