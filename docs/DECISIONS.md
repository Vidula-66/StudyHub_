# Architecture Decision Log

## DEC-001
- **Decision:** Use Node.js (v24 ESM) + Express.js Modular Monolith with Mongoose ODM and MongoDB.
- **Why:** Directly mandated by PRD Section 1.4/7.4 (`MERN`), architecture diagram (`Node.js + Express REST API Modular Monolith` + `MongoDB`), and root `package.json` (`"type": "module"`).
- **Alternatives considered:** PostgreSQL + Prisma, NestJS microservices. Rejected to stay faithful to the MERN PRD and avoid over-engineering for a campus pilot.
- **Impact:** Backend lives in `backend/` with clean `routes -> controllers -> services -> repositories -> models` separation.
- **Date:** 2026-12-04

## DEC-002
- **Decision:** Use stateless JWT Bearer access tokens (`jsonwebtoken`) + `bcryptjs` password hashing.
- **Why:** Clean fit for SPA + REST API (`/api/v1/*`), works across cross-origin Vite dev (`:3000`) and API (`:5000`), and avoids CSRF/session-store complexity in initial pilot deployment.
- **Alternatives considered:** Server-side cookie sessions (`express-session` + MongoStore). Can be added later if refresh-token revocation is required.
- **Impact:** `authenticate` middleware verifies JWT and checks current `User.status === 'active'` in MongoDB on every protected request so suspended accounts are blocked immediately.
- **Date:** 2026-12-04

## DEC-003
- **Decision:** Use Repository Pattern separating Mongoose queries from Service business logic.
- **Why:** Keeps business rules (ownership transfer guards, duplicate-point prevention, unassigned-task flagging) unit-testable without requiring a live MongoDB instance in every test run.
- **Alternatives considered:** Direct Mongoose calls inside controllers or services. Rejected because it couples domain rules to MongoDB driver calls.
- **Impact:** Every domain has `repositories/*.repository.js` and `services/*.service.js`.
- **Date:** 2026-12-04

## DEC-004
- **Decision:** Store uploaded resource files locally under `backend/uploads/` using `multer` disk storage with UUID filenames, while also supporting external URL links (`type: 'link'`).
- **Why:** Matches PRD Section 7.5 (`local prototype storage` vs external links) and architecture diagram (`File Storage: Optional if uploads are enabled`) without requiring paid S3/cloud credentials in local development.
- **Alternatives considered:** S3/Cloudflare R2 (deferred until production cloud credentials are provisioned) or link-only MVP.
- **Impact:** Files are stored outside public static directories and served only via authenticated, membership-checked download routes (`GET /api/v1/groups/:groupId/resources/:resourceId/download`).
- **Date:** 2026-12-04

## DEC-005
- **Decision:** Include `StudyTarget` (Study Planner) and `PointEvent` (Streaks/Points/Badges) modules alongside the core PRD modules, and transform Mongoose `_id` to `id` in JSON responses.
- **Why:** The existing React frontend (`src/types.ts`, `src/screens/StudyPlannerScreen.tsx`, `src/utils/gamification.ts`) already implements these models and expects `id`-keyed records.
- **Alternatives considered:** Dropping planner/gamification from backend or exposing raw MongoDB `_id`. Rejected because it would break frontend compatibility.
- **Impact:** Frontend and backend share consistent JSON shapes and field names.
- **Date:** 2026-12-04

## DEC-006
- **Decision:** Use Node.js built-in `node --test` + `node:assert/strict` for unit and HTTP integration tests, plus lightweight custom schema validation helpers in `backend/src/validators/`.
- **Why:** Node v24 includes a fast native test runner and `fetch`; zero-bloat validation helpers keep dependencies minimal and explicit.
- **Alternatives considered:** Jest/Vitest + Supertest + Joi/Zod. Kept minimal per dependency rules while still allowing easy swap later.
- **Impact:** `npm test` in `backend/` runs fast with zero native binary issues on Windows.
- **Date:** 2026-12-04
