# Architecture

## System shape

```text
Browser (React/Vite :5173)
  └─ Axios service → /api/* ── Vite development proxy ──> Express (:3001)
                                                        ├─ security headers (Helmet)
                                                        ├─ CORS allowlist
                                                        ├─ JSON parsing and rate limit
                                                        └─ route modules
```

Frontend and backend are independent npm applications using ES modules. The browser receives no server secrets. `GEMINI_API_KEY` is backend-only and is optional until an AI feature is implemented.

## Backend boundaries

```text
backend/src/
  config/       Environment loading and validation
  modules/      HTTP route modules (health is implemented; investigation is future work)
  services/
    ai/         Server-side model integration boundary
    extraction/ Text and file content extraction boundary
    analysis/   Investigation analysis boundary
    graph/      Relationship graph construction boundary
  middleware/   Shared request/error middleware boundary
  utils/        Shared backend utilities
  app.js        Express middleware and route assembly
  server.js     HTTP listener and graceful shutdown
```

Keep HTTP concerns in route modules and application logic in services. Validate external input at the API boundary with Zod. Handle uploads with Multer only after file type, size, retention, and storage policies are agreed. Do not log submitted evidence or secrets.

## Frontend boundaries

```text
frontend/src/
  assets/ components/ layouts/ pages/ services/ hooks/ utils/ locales/
  App.jsx       Router/application shell
  main.jsx      Browser entry point
  index.css     Tailwind entry and global styles
```

Use `services/api.js` for HTTP calls. Keep API base URL configurable with `VITE_API_BASE_URL`; Vite variables are public and must never contain secrets. React Flow is available for a future investigation graph UI.

## Runtime and security

- Backend defaults to port 3001; frontend dev server defaults to 5173.
- Backend loads `.env` and validates `PORT`, `NODE_ENV`, `FRONTEND_ORIGIN`, and optional `GEMINI_API_KEY` on startup.
- Helmet sets standard security headers, CORS allows the configured frontend origin, JSON requests are limited to 1 MB, and a process-local rate limit is applied.
- Production deployments should terminate TLS at the hosting edge and set a production-specific origin and rate limit policy. The current in-memory limiter is per-process.
- There is no authentication or database in this MVP foundation.
