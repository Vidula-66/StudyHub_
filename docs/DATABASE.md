# Database Design (MongoDB + Mongoose)

All schemas normalize `_id` -> `id` (string) and strip `__v` in `toJSON` transforms to stay compatible with the React frontend.

## Collections & Schemas

### 1. `users` (`User`)
- `name`: String, required, trim, 2..100
- `email`: String, required, unique, lowercase, trim
- `passwordHash`: String, required (`select: false`)
- `academicContext`: String, default `'Undergraduate Student · Campus Pilot'`
- `role`: Enum `['student', 'admin']`, default `'student'`
- `status`: Enum `['active', 'suspended', 'pending_deletion']`, default `'active'`
- `onboardingCompleted`: Boolean, default `false`
- `theme`: Enum `['light', 'dark']`, default `'light'`
- `avatarUrl`: String, optional
- Indexes: `{ email: 1 }` unique, `{ role: 1, status: 1 }`

### 2. `studygroups` (`StudyGroup`)
- `courseCode`: String, required, uppercase, trim, max 20
- `name`: String, required, trim, 3..120
- `description`: String, trim, max 600
- `isPrivate`: Boolean, default `true`
- `inviteCode`: String, required, unique, uppercase
- `inviteRevoked`: Boolean, default `false`
- `ownerId`: ObjectId ref `User`, required
- `status`: Enum `['active', 'archived']`, default `'active'`
- `coverImage`: String, optional
- Indexes: `{ inviteCode: 1 }` unique, `{ ownerId: 1, status: 1 }`

### 3. `memberships` (`Membership`)
- `groupId`: ObjectId ref `StudyGroup`, required
- `userId`: ObjectId ref `User`, required
- `role`: Enum `['owner', 'member']`, default `'member'`
- `joinedAt`: Date, default `Date.now`
- Indexes: `{ groupId: 1, userId: 1 }` unique, `{ userId: 1 }`

### 4. `tasks` (`Task`)
- `groupId`: ObjectId ref `StudyGroup`, required
- `title`: String, required, trim, 1..200
- `description`: String, trim, max 1000
- `assigneeId`: ObjectId ref `User`, nullable
- `assigneeUnassignedNote`: String, optional
- `creatorId`: ObjectId ref `User`, required
- `dueDate`: String, required
- `status`: Enum `['overdue', 'in_progress', 'completed']`, default `'in_progress'`
- `completedAt`: String, optional
- Indexes: `{ groupId: 1, status: 1 }`, `{ assigneeId: 1, status: 1 }`

### 5. `resources` (`Resource`)
- `groupId`: ObjectId ref `StudyGroup`, required
- `title`: String, required, trim, 1..200
- `type`: Enum `['pdf', 'docx', 'png', 'link']`, required
- `urlOrRef`: String, required
- `storageKey`: String, optional (`select: false`, local UUID filename when uploaded)
- `mimeType`: String, optional
- `fileSizeBytes`: Number, optional
- `fileSizeLabel`: String, required
- `creatorId`: ObjectId ref `User`, required
- `pinned`: Boolean, default `false`
- `unavailable`: Boolean, default `false`
- Indexes: `{ groupId: 1, createdAt: -1 }`, `{ groupId: 1, type: 1 }`

### 6. `activityevents` (`ActivityEvent`)
- `groupId`: ObjectId ref `StudyGroup`, required
- `actorId`: ObjectId ref `User`, required
- `actorName`: String, required
- `actionType`: Enum `['resource_shared', 'task_completed', 'task_created', 'member_joined', 'ownership_transferred', 'invite_rotated']`
- `summary`: String, required
- `targetName`: String, required
- Indexes: `{ groupId: 1, createdAt: -1 }`

### 7. `studytargets` (`StudyTarget`)
- `userId`: ObjectId ref `User`, required
- `subject`: String, required, trim, 1..120
- `title`: String, required, trim, 1..200
- `plannedMinutes`: Number, required, min 5, max 600
- `targetDate`: String (`YYYY-MM-DD`), required
- `completed`: Boolean, default `false`
- `completedAt`: String (`YYYY-MM-DD`), optional
- Indexes: `{ userId: 1, targetDate: 1 }`

### 8. `pointevents` (`PointEvent`)
- `userId`: ObjectId ref `User`, required
- `sourceId`: String, required (e.g. `target:<id>`, `task:<id>`)
- `kind`: Enum `['study_target', 'group_task']`, required
- `title`: String, required
- `points`: Number, required
- `isoDate`: String (`YYYY-MM-DD`), required
- `earnedAt`: String, required
- Indexes: `{ userId: 1, sourceId: 1 }` unique (prevents duplicate point awards per completion), `{ userId: 1, createdAt: -1 }`

### 9. `moderationreports` (`ModerationReport`)
- `code`: String, unique (e.g. `RPT-104`)
- `reporterId`: ObjectId ref `User`, required
- `reporterName`: String, required
- `groupId`: ObjectId ref `StudyGroup`, optional
- `resourceId`: ObjectId ref `Resource`, optional
- `title`: String, required
- `category`: Enum `['broken_link', 'unauthorized_invite', 'inappropriate_content', 'other']`
- `status`: Enum `['open', 'resolved', 'dismissed']`, default `'open'`
- Indexes: `{ status: 1, createdAt: -1 }`

### 10. `auditevents` (`AuditEvent`)
- `actorId`: ObjectId ref `User`, required
- `actorLabel`: String, required
- `action`: String, required
- `target`: String, required
- `reason`: String, required
- Indexes: `{ createdAt: -1 }` (append-only)
