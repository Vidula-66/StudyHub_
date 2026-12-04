# PROJECT MEMORY

## Current State
- **Backend status:** Running and verified against live local MongoDB (`mongodb://127.0.0.1:27017/studyhub`) and seeded (`npm --prefix backend run seed`).
- **Frontend status:** Connected to `/api/v1` via Vite `/api` proxy (`vite.config.ts`), `src/api/client.ts`, `src/context/AppContext.tsx`, and async screen handlers.
- **Current phase:** End-to-end verification complete (`tsc --noEmit`, `vite build`, `backend` unit + integration tests, and live MongoDB API checks).

## Completed
- `/docs` AI context documentation suite including `MEMORY.md`.
- Complete Express modular monolith (`backend/src/`), `backend/.env` (git-ignored), and idempotent `backend/src/scripts/seed.js`.
- Unit and HTTP integration tests (`backend/tests/` — 12/12 passing).
- Frontend API integration: Vite `/api` proxy (`vite.config.ts`), typed REST client (`src/api/client.ts`), JWT session restoration + workspace hydration in `src/context/AppContext.tsx`, multipart upload + authorized download support in `GroupResourcesScreen.tsx` / `GroupWorkspaceScreen.tsx`, and live admin metrics in `AdminConsoleScreen.tsx`.

## In Progress
- None (all known backend and frontend integration tasks completed).

## Important Decisions
- `DEC-001`–`DEC-006` in `docs/DECISIONS.md`.
- Frontend stores JWT in `localStorage` (`studyhub_auth_token`), proxies `/api/*` in Vite dev (`:3000` -> `:5000`), and hydrates `AppContext` from `/api/v1` endpoints while preserving `AppState` UI shapes.

## Important Constraints
- Never commit `backend/.env` or expose `passwordHash`, `storageKey`, or secrets.
- Never trust client-supplied `userId`, `role`, `ownerId`, `creatorId`, or `actorId`.
- Do not commit or push automatically.

## Known Issues
- `tsc --noEmit` (`typescript-go` v7) may hit Windows virtual memory limits if run with unbounded parallel workers; `--singleThreaded` succeeds cleanly.

## Next Actions
- Start backend (`cd backend && npm run dev`) and frontend (`npm run dev`) in separate terminals when testing interactively in a browser.

## Important Files
- `backend/.env` — Local MongoDB URI and JWT secret (git-ignored).
- `backend/src/app.js`, `backend/src/server.js`, `backend/src/routes/index.js` — Express API server.
- `vite.config.ts`, `src/api/client.ts`, `src/context/AppContext.tsx` — Frontend proxy and REST API integration.
- `docs/TODO.md`, `docs/MEMORY.md` — Task checklist and session memory.
