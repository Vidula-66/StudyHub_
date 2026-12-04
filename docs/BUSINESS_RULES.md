# Business Rules

All rules below must be enforced in backend services/middlewares regardless of frontend validation.

## Authentication & Account Lifecycle
- **BR-001:** Registration requires a unique campus email (case-insensitive normalized to lowercase). Duplicate emails are rejected (`409 Conflict`).
- **BR-002:** Newly registered accounts always receive `role: 'student'` and `status: 'active'`. Clients cannot self-assign `admin` role.
- **BR-003:** Users with `status: 'suspended'` or `status: 'pending_deletion'` cannot sign in or invoke any protected endpoint (`403 Forbidden`).
- **BR-004:** Users can only view or update their own profile (`req.user.id`).
- **BR-005:** Requesting account deletion is blocked (`409 Conflict`) if the user owns any active study group that still has other members; ownership must be transferred first.

## Study Groups & Memberships
- **BR-006:** Study groups are private by default (`isPrivate: true`). Only active members in `Memberships` can view group details, members, tasks, resources, or activity feeds (`403 Forbidden`).
- **BR-007:** Creating a group automatically creates an `owner` membership for the creator and generates a unique uppercase invite code.
- **BR-008:** Joining via invite code rejects unknown, archived, or `inviteRevoked: true` groups (`404`/`403`). Joining a group where the user is already a member is idempotent (returns existing group without creating duplicate membership).
- **BR-009:** Only the group `owner` can rotate the invite code, transfer ownership, or remove another member (`403 Forbidden`).
- **BR-010:** An owner cannot remove themselves. An owner with other active members cannot leave the group until ownership is transferred (`409 Conflict`).
- **BR-011:** When the last remaining member leaves a group, the group status transitions to `'archived'`.
- **BR-012:** When a member is removed or leaves a group, any tasks in that group assigned to them have `assigneeId` cleared to `null` and `assigneeUnassignedNote` populated so owners see the task needs reassignment.

## Tasks & Study Targets
- **BR-013:** Tasks belong to a group; `assigneeId` (if non-null) must belong to an active member of that same group (`400`/`422`).
- **BR-014:** Only the task creator or the group owner can delete a task (`403 Forbidden`). Any active group member can create tasks or toggle/update task status.
- **BR-015:** Personal `StudyTarget` records belong exclusively to `req.user.id`; users cannot view, edit, toggle, or delete another user's targets (`403 Forbidden`).

## Resources & Materials
- **BR-016:** Uploaded files are restricted to `.pdf`, `.docx`, and `.png` up to `10 MB` (validated by extension, MIME type, and Multer size limit).
- **BR-017:** Only the resource creator or the group owner can edit or delete a resource (`403 Forbidden`).

## Points, Streaks & Activity
- **BR-018:** Completing a `StudyTarget` awards `+20` points and completing a group `Task` awards `+30` points. Awards are idempotent per `sourceId` (`target:<id>` / `task:<id>`) so repeated toggles never award duplicate points; reopening or deleting removes that completion's point event.
- **BR-019:** Study streaks count consecutive local calendar days with at least one completed `StudyTarget` or completed assigned `Task`.

## Admin Moderation & Audit
- **BR-020:** Only users with `role === 'admin'` can access `/api/v1/admin/*` endpoints (`403 Forbidden`).
- **BR-021:** Every moderation action requires a non-empty `reason` and appends an immutable `AuditEvent` record.
- **BR-022:** `Remove resource` deletes the target resource (and any local file if present); `Revoke invite` sets `inviteRevoked: true` on the target group.
- **BR-023:** Pilot metrics (`WASG`) count active groups with `>= 2` members and `>= 1` task, resource, or activity event without exposing personal user contents.
