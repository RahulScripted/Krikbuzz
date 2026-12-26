# Admin Console — Folder Structure

Dedicated encrypted Admin Console — React + Vite + TypeScript + Tailwind CSS v4 + Recharts (`:5174`).

```text
admin/
├── .dockerignore
├── .env.example
├── Dockerfile                     # Multi-stage Vite build -> hardened Nginx Alpine
├── index.html
├── nginx.conf                     # Strict Admin CSP, no mic/cam, server_tokens off, WS proxy
├── package.json
├── package-lock.json
├── README.md
├── tsconfig.json
├── vite.config.ts                 # Code splitting + strict dev/preview security headers
├── public/
│   └── logo.svg
└── src/
    ├── main.tsx
    ├── index.css
    ├── vite-env.d.ts
    ├── App.tsx                    # Dashboard shell, Analytics, server-paginated Users/Chat/Predictions tabs
    ├── components/
    │   ├── AdminLogin.tsx         # Encrypted Admin sign-in (autoComplete="off")
    │   ├── ClickSpark.tsx         # Visual click feedback
    │   ├── DiagnosticsPanel.tsx   # One-click 7-check live system diagnostics
    │   └── SimulatorPanel.tsx     # Start / Pause / Reset live simulator controls
    └── lib/
        ├── adminCrypto.ts         # AES-256-GCM admin payload envelope helpers
        └── api.ts                 # Typed admin API client (limit/offset pagination + diagnostics)
```
