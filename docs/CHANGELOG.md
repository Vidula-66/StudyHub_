# Changelog

## [2026-12-04]
### Added
- Created `/docs` AI context documentation system (`CONTEXT.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `API_CONTRACT.md`, `DATABASE.md`, `DECISIONS.md`, `BUSINESS_RULES.md`, `SECURITY.md`, `ERROR_HANDLING.md`, `VALIDATION.md`, `TESTING.md`, `DEPLOYMENT.md`, `CHANGELOG.md`, `TODO.md`).
- Scaffolded `backend/` Express modular monolith structure, core config, MongoDB connection, security middlewares, and centralized error handling.
- Implemented all domain models, repositories, services, controllers, validators, Express route bindings (`src/routes/`), `src/app.js`, `src/server.js`, `src/scripts/seed.js`, and unit + HTTP integration tests (`backend/tests/`).

### Fixed
- Added `$`-key sanitization middleware (`stripDollarKeys`), local upload cleanup on moderation resource removal (`BR-022`), solo-group archival on account deletion, and validator/controller alignment (`task.validator.js`, `resource.validator.js`, `planner.validator.js`, `resource.controller.js`).
- Provisioned local `backend/.env` (git-ignored), seeded MongoDB (`studyhub`), created `docs/MEMORY.md`, added Vite `/api` proxy (`vite.config.ts`), implemented `src/api/client.ts`, and wired `src/context/AppContext.tsx` and all screens to `/api/v1`.
