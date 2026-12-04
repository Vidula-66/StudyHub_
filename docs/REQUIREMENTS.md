# Backend Requirements

Derived from `public/assets/aistudio/Collaborative_Study_Hub_PRD_MERN__2__f322a7d4.pdf` and existing frontend workflows (`src/`).

## Authentication & Onboarding
- **REQ-001 (FR-AUTH-01)**
  - Description: Students can register with name, unique campus email, password (min 8 chars), and optional academic context.
  - Source: PRD 8.1 (`FR-AUTH-01`), `LandingScreen.tsx`
  - Priority: P0 (High)
  - Backend impact: `POST /api/v1/auth/register`, `User` model, `bcryptjs` hashing, duplicate email `409 Conflict`
  - Status: Completed (verified via unit & HTTP integration tests)

- **REQ-002 (FR-AUTH-02, FR-AUTH-03)**
  - Description: Registered users can sign in, sign out, and access protected endpoints; suspended/pending-deletion accounts are blocked; unauthenticated access returns `401`.
  - Source: PRD 8.1 (`FR-AUTH-02`, `FR-AUTH-03`), `AppContext.tsx`
  - Priority: P0 (High)
  - Backend impact: `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`, `authenticate` middleware
  - Status: Completed (verified via unit & HTTP integration tests)

- **REQ-003 (FR-AUTH-04, FR-USER-01, FR-USER-02, FR-USER-03)**
  - Description: Authenticated users can view/update their own profile (`name`, `academicContext`, `theme`, `onboardingCompleted`) and request account deletion subject to ownership transfer safeguards.
  - Source: PRD 8.1–8.2, `ProfileScreen.tsx`
  - Priority: P0/P1/P2
  - Backend impact: `GET/PATCH /api/v1/users/me`, `POST /api/v1/users/me/deletion-request`
  - Status: Completed (verified via unit & HTTP integration tests)

## Study Groups & Memberships
- **REQ-004 (FR-GRP-01 to FR-GRP-04)**
  - Description: Students can create private study groups (becoming `owner` with generated invite code), join active groups via invite code (rejecting invalid/revoked codes and preventing duplicate memberships), and view group details/members only if active members.
  - Source: PRD 8.3, `CreateJoinGroupScreen.tsx`, `GroupWorkspaceScreen.tsx`
  - Priority: P0 (High)
  - Backend impact: `StudyGroup` & `Membership` models, `requireGroupMember` middleware, `GET/POST /api/v1/groups`, `POST /api/v1/groups/join`
  - Status: Completed (verified via unit & HTTP integration tests)

- **REQ-005 (FR-GRP-05, FR-GRP-06)**
  - Description: Group owners can rotate invite codes, remove members (flagging assigned tasks as unassigned), and transfer ownership; members can leave groups (owners with >1 member must transfer ownership first; last member leaving archives the group).
  - Source: PRD 8.3 & Section 9 Edge Cases, `GroupMembersScreen.tsx`
  - Priority: P1 (Medium)
  - Backend impact: `requireGroupOwner` middleware, `POST .../invite/rotate`, `POST .../transfer-ownership`, `DELETE .../members/:userId`, `POST .../leave`
  - Status: Completed (verified via unit & HTTP integration tests)

## Resources & Materials
- **REQ-006 (FR-RES-01 to FR-RES-05)**
  - Description: Group members can share link resources or upload `.pdf`/`.docx`/`.png` files (<= 10 MB), list/search/filter group resources, download stored files safely, and creators/group owners can edit or delete resources.
  - Source: PRD 8.4, `GroupResourcesScreen.tsx`
  - Priority: P0/P1
  - Backend impact: `Resource` model, `multer` upload middleware, `/api/v1/groups/:groupId/resources` CRUD + download route
  - Status: Completed (verified via unit & HTTP integration tests)

## Tasks & Coordination
- **REQ-007 (FR-TASK-01 to FR-TASK-06)**
  - Description: Group members can create tasks, assign them to active group members, toggle/update status (`overdue`, `in_progress`, `completed`), filter tasks, and creators/owners can edit or delete tasks.
  - Source: PRD 8.5, `GroupTasksScreen.tsx`
  - Priority: P0/P1
  - Backend impact: `Task` model, `/api/v1/groups/:groupId/tasks` CRUD, `/api/v1/tasks/assigned`
  - Status: Completed (verified via unit & HTTP integration tests)

## Activity, Study Planner & Gamification
- **REQ-008 (FR-ACT-01)**
  - Description: Chronological group activity feed visible only to group members, recording group creation, joins, invite rotation, ownership transfer, resource sharing, and task creation/completion.
  - Source: PRD 8.6 (`FR-ACT-01`), `GroupWorkspaceScreen.tsx`
  - Priority: P1
  - Backend impact: `ActivityEvent` model, `GET /api/v1/groups/:groupId/activities`
  - Status: Completed (verified via unit & HTTP integration tests)

- **REQ-009 (ASSUMPTION — Frontend Study Sphere Alignment, FR-GAM-01)**
  - Description: Students can manage personal daily `StudyTarget` items (subject, title, plannedMinutes, targetDate, completion), earn points without duplicate awards (`+20` per target, `+30` per group task), and retrieve computed streaks and badges.
  - Source: Existing frontend (`StudyPlannerScreen.tsx`, `gamification.ts`), PRD 8.7 (`FR-GAM-01`)
  - Priority: P1/P2
  - Backend impact: `StudyTarget` & `PointEvent` models, `/api/v1/planner/targets` CRUD, `GET /api/v1/gamification/summary`
  - Status: Completed (verified via unit & HTTP integration tests)

## Admin Moderation & Pilot Reporting
- **REQ-010 (FR-ADM-01, FR-ADM-02, FR-REP-01)**
  - Description: Group members can submit moderation reports; only `admin` users can view reports, apply actions (`Remove resource`, `Revoke invite`, `Resolve report`, `Dismiss`) with mandatory audit reason, inspect audit logs, and view aggregated pilot metrics (`WASG`, open reports, active student count).
  - Source: PRD 8.6, `AdminConsoleScreen.tsx`
  - Priority: P1
  - Backend impact: `ModerationReport` & `AuditEvent` models, `requireRole('admin')`, `/api/v1/reports`, `/api/v1/admin/*`
  - Status: Completed (verified via unit & HTTP integration tests)
