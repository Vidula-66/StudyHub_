# API Contract (`/api/v1`)

All responses use JSON. Successful payloads return `{ "success": true, "data": ... }` (plus optional `"message"`). Errors follow `/docs/ERROR_HANDLING.md`.

## Health
- `GET /api/v1/health` — Auth: Public — Returns `{ status: "ok", database: "connected" | "disconnected", timestamp }`.

## Auth (`/api/v1/auth`)
- `POST /api/v1/auth/register` — Public — Body: `{ name, email, password, academicContext? }` -> `201 { token, user }`
- `POST /api/v1/auth/login` — Public — Body: `{ email, password }` -> `200 { token, user }`
- `POST /api/v1/auth/logout` — Authenticated — -> `200 { loggedOut: true }`
- `GET /api/v1/auth/me` — Authenticated — -> `200 { user }`

## Users & Profile (`/api/v1/users`)
- `GET /api/v1/users/me` — Authenticated — -> `200 { user }`
- `PATCH /api/v1/users/me` — Authenticated — Body: `{ name?, academicContext?, theme?, onboardingCompleted?, avatarUrl? }` -> `200 { user }`
- `POST /api/v1/users/me/deletion-request` — Authenticated — Enforces BR-005 -> `200 { requested: true, user }`

## Study Groups & Memberships (`/api/v1/groups`)
- `GET /api/v1/groups` — Authenticated — Lists active groups where `req.user` is a member (with member/resource counts) -> `200 { groups }`
- `POST /api/v1/groups` — Authenticated — Body: `{ name, courseCode?, description?, isPrivate? }` -> `201 { group, membership }`
- `POST /api/v1/groups/join` — Authenticated — Body: `{ inviteCode }` -> `200 { group, membership, alreadyMember }`
- `GET /api/v1/groups/:groupId` — Member — -> `200 { group, members, role }`
- `GET /api/v1/groups/:groupId/members` — Member — -> `200 { members }`
- `POST /api/v1/groups/:groupId/invite/rotate` — Group Owner — -> `200 { inviteCode, group }`
- `POST /api/v1/groups/:groupId/transfer-ownership` — Group Owner — Body: `{ newOwnerId }` -> `200 { group, members }`
- `DELETE /api/v1/groups/:groupId/members/:memberUserId` — Group Owner — -> `200 { removedUserId }`
- `POST /api/v1/groups/:groupId/leave` — Member — Enforces BR-010/BR-011 -> `200 { left: true, archived }`
- `GET /api/v1/groups/:groupId/activities` — Member — -> `200 { activities }`

## Tasks (`/api/v1/tasks`, `/api/v1/groups/:groupId/tasks`)
- `GET /api/v1/tasks/assigned` — Authenticated — Tasks assigned to `req.user` across active groups -> `200 { tasks }`
- `GET /api/v1/groups/:groupId/tasks` — Member — Query: `status?`, `q?` -> `200 { tasks }`
- `POST /api/v1/groups/:groupId/tasks` — Member — Body: `{ title, description?, assigneeId?, dueDate? }` -> `201 { task }`
- `PATCH /api/v1/groups/:groupId/tasks/:taskId` — Member — Body: `{ title?, description?, assigneeId?, dueDate?, status? }` -> `200 { task, pointsDelta }`
- `POST /api/v1/groups/:groupId/tasks/:taskId/toggle` — Member — -> `200 { task, pointsDelta }`
- `DELETE /api/v1/groups/:groupId/tasks/:taskId` — Task Creator or Group Owner — -> `200 { deletedId }`

## Resources (`/api/v1/groups/:groupId/resources`)
- `GET /api/v1/groups/:groupId/resources` — Member — Query: `type?`, `q?` -> `200 { resources }`
- `POST /api/v1/groups/:groupId/resources` — Member — JSON `{ title, type: 'link', urlOrRef }` OR `multipart/form-data` (`file` + optional `title`) -> `201 { resource }`
- `GET /api/v1/groups/:groupId/resources/:resourceId/download` — Member — Streams stored local file (`400` if external link)
- `PATCH /api/v1/groups/:groupId/resources/:resourceId` — Resource Creator or Group Owner — Body: `{ title?, urlOrRef? }` -> `200 { resource }`
- `DELETE /api/v1/groups/:groupId/resources/:resourceId` — Resource Creator or Group Owner — -> `200 { deletedId }`

## Study Planner & Gamification (`/api/v1/planner`, `/api/v1/gamification`)
- `GET /api/v1/planner/targets` — Authenticated (owner only) — Query: `dateScope?`, `status?`, `subject?`, `q?` -> `200 { targets }`
- `POST /api/v1/planner/targets` — Authenticated — Body: `{ subject, title, plannedMinutes, targetDate }` -> `201 { target }`
- `PATCH /api/v1/planner/targets/:targetId` — Target Owner — Body: `{ subject?, title?, plannedMinutes?, targetDate?, completed? }` -> `200 { target, pointsDelta }`
- `POST /api/v1/planner/targets/:targetId/toggle` — Target Owner — -> `200 { target, pointsDelta }`
- `DELETE /api/v1/planner/targets/:targetId` — Target Owner — -> `200 { deletedId }`
- `GET /api/v1/gamification/summary` — Authenticated — -> `200 { streak, totalPoints, badges, earnedBadgesCount, recentPoints }`

## Reports & Admin Moderation (`/api/v1/reports`, `/api/v1/admin`)
- `POST /api/v1/reports` — Authenticated (if `groupId` provided, must be member or valid active group) — Body: `{ groupId?, resourceId?, title, category }` -> `201 { report }`
- `GET /api/v1/admin/overview` — Admin only — -> `200 { metrics: { openReportsCount, wasgCount, studentCount, auditEventsCount }, reports, auditEvents }`
- `POST /api/v1/admin/reports/:reportId/action` — Admin only — Body: `{ action, reason }` -> `200 { report, auditEvent }`
