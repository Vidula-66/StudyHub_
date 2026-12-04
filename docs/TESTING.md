# Testing Strategy

## Test Runner
Node.js built-in test runner (`node --test`) + `node:assert/strict` inside `backend/tests/`.

## Test Layers
1. **Unit Tests (`backend/tests/unit/`)**
   - Input validators (`auth`, `groups`, `tasks`, `resources`, `planner`, `admin`)
   - Streak, badge, and point-award domain logic
   - `AppError` & centralized error-handler status mapping (`ValidationError`, duplicate `11000`, `CastError`, `LIMIT_FILE_SIZE`)
   - Service-level business rules with in-memory repository doubles:
     - Duplicate registration rejection & password hash exclusion
     - Suspended/pending-deletion login blocking
     - Private group membership & owner-only safeguards (transfer ownership before leaving, last member archive, unassigned task flagging)
     - Duplicate-free point awarding & reversal on reopen/delete
     - Admin-only moderation & mandatory audit reason enforcement
2. **HTTP Integration Tests (`backend/tests/integration/`)**
   - Boots Express `app` against ephemeral local HTTP port (with injected/mocked repositories or live `MONGODB_URI` when configured) and exercises `/api/v1/health`, `/api/v1/auth/*`, `/api/v1/groups/*`, `/api/v1/tasks/*`, `/api/v1/planner/*`, `/api/v1/gamification/summary`, and `/api/v1/admin/*` end-to-end, including negative `401`/`403`/`422`/`409` cases.

## Commands
- `cd backend; npm test` — runs all unit and integration tests.
