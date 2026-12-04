# Validation Rules

All request params, query parameters, and bodies are validated before reaching services.

## Common Rules
- `:groupId`, `:taskId`, `:resourceId`, `:targetId`, `:memberUserId`, `:reportId` (when ObjectId) validated with `mongoose.Types.ObjectId.isValid`. Invalid IDs fail with `400 BAD_REQUEST`.
- Unknown/empty required strings trimmed; missing/invalid payloads return `422 VALIDATION_ERROR` with `{ field, message }` items.

## Module Rules
- **Auth (`register`):** `name` (2..100 chars), `email` (valid email regex, lowercase), `password` (8..128 chars), `academicContext` (optional <= 160 chars).
- **Auth (`login`):** `email` (valid email), `password` (>= 6 chars).
- **Profile (`PATCH /users/me`):** `name` (if provided, >= 2 chars), `academicContext` (<= 160), `theme` (`'light' | 'dark'`), `onboardingCompleted` (boolean).
- **Groups (`create`):** `name` (3..120 chars), `courseCode` (optional <= 20 chars), `description` (optional <= 600 chars), `isPrivate` (boolean).
- **Groups (`join`):** `inviteCode` (4..32 chars, trimmed uppercase).
- **Tasks:** `title` (1..200 chars), `description` (optional <= 1000 chars), `status` (`'overdue' | 'in_progress' | 'completed'`), `assigneeId` (null or valid member ObjectId), `dueDate` (non-empty <= 40 chars).
- **Resources:** `title` (1..200 chars); for links: `urlOrRef` must be valid `http://` or `https://` URL (or non-empty safe ref); for uploads: `.pdf`, `.docx`, `.png` only, `<= 10 MB`.
- **Study Targets:** `subject` (1..120 chars), `title` (1..200 chars), `plannedMinutes` (integer 5..600), `targetDate` (strict `YYYY-MM-DD`).
- **Reports & Moderation:** `title` (3..200 chars), `category` enum; moderation `action` in `['Remove resource', 'Revoke invite', 'Resolve report', 'Dismiss']`, `reason` required (2..400 chars).
