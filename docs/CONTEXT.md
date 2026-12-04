# Project Context

## Project Name
Collaborative Study Hub (StudyHub)

## Project Purpose
A focused academic collaboration workspace where college students create or join private study groups, share subject resources, coordinate coursework tasks, track personal daily study targets and streaks, and maintain pilot safety through admin moderation.

## Target Users
- **Students (Organizers, Contributors, New Members):** Coordinate subject study groups, share resources, manage tasks, and track personal study targets/progress.
- **Platform Administrators:** Review abuse/broken-link reports, revoke invites, remove flagged resources, and inspect audit logs and aggregated pilot metrics.

## Core Modules
1. **Authentication & Authorization (`auth`)** — Registration, sign-in, sign-out, JWT verification, role & account-status enforcement.
2. **User & Profile (`users`)** — Profile editing, theme preference, onboarding state, account deletion request.
3. **Study Groups & Invitations (`groups`)** — Group creation, invite-code joining, invite rotation, ownership transfer, member removal, leaving with ownership safeguards.
4. **Task Management (`tasks`)** — Group tasks CRUD, member assignment, status lifecycle (`overdue`, `in_progress`, `completed`), point awards.
5. **Resources & Materials (`resources`)** — URL sharing and validated local file uploads/downloads (`pdf`, `docx`, `png` <= 10 MB).
6. **Study Planner, Activity & Gamification (`planner`, `activities`, `gamification`)** — Chronological group activity feed, personal daily study targets, streak/points calculation, badge evaluation.
7. **Admin Moderation & Pilot Reporting (`admin`)** — Moderation reports queue, reason-required audit events, aggregated pilot metrics (`WASG`, open reports, student count).

## Technology Stack
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4 (existing workspace `src/`)
- **Backend:** Node.js (v24 ESM), Express.js Modular Monolith (`backend/src/`)
- **Database:** MongoDB with Mongoose ODM

## Backend Architecture
Layered Modular Monolith: `Routes -> Middlewares (Auth, Validation, Group Access) -> Controllers -> Services -> Repositories -> Mongoose Models -> MongoDB`, with centralized error handling and structured request logging.

## Database
MongoDB (`Users`, `StudyGroups`, `Memberships`, `Tasks`, `Resources`, `ActivityEvents`, `StudyTargets`, `PointEvents`, `ModerationReports`, `AuditEvents`).

## Authentication Strategy
Stateless JWT Bearer access tokens signed with `JWT_SECRET`, paired with `bcryptjs` password hashing and server-side user status checks (`active` required on every protected request).

## Authorization Strategy
1. **Authentication Check:** Valid JWT + active `User` record.
2. **Role-Based Access Control (RBAC):** `admin` role strictly required for `/api/v1/admin/*`; students restricted from admin endpoints.
3. **Group/Tenant Access Checks:** Membership verified via `Memberships` collection before reading or mutating any private `StudyGroup`, `Task`, `Resource`, or `ActivityEvent`. Owner-only safeguards enforced for invite rotation, member removal, and ownership transfer.

## Important Integrations
- Local disk file storage (`backend/uploads/`) for optional uploaded study materials (`.pdf`, `.docx`, `.png`).
- Future optional AI Study Helper (`@google/genai`) deferred per PRD Phase 3 unless explicitly enabled via `GEMINI_API_KEY`.

## Current Implementation Status
- **Frontend:** Complete React + Vite workspace running on local demo state (`localStorage`).
- **Backend:** Modular monolith implemented in `backend/src/` (`app.js`, `server.js`, `routes/`, `controllers/`, `services/`, `repositories/`, `models/`, `middlewares/`, `validators/`, `scripts/seed.js`) with unit and HTTP integration tests in `backend/tests/`.

## Current Development Phase
Backend implementation complete for Phase 1 MVP + Phase 2 Moderation/Planner alignment; ready for MongoDB environment provisioning and optional frontend API integration.

## Important Constraints
- MERN stack (`MongoDB`, `Express.js`, `React`, `Node.js`) — manageable academic/campus pilot scope.
- Never trust client-supplied `userId`, `role`, or `ownerId`; always derive identity from verified JWT.
- Private study groups by default; zero unauthorized cross-group data disclosure.
- Never expose `passwordHash`, secrets, or stack traces in API responses or logs.
