# Security Policy & Controls

## 1. Authentication & Passwords
- Passwords hashed using `bcryptjs` (`10` salt rounds minimum). Never store or return `password` or `passwordHash`.
- Signed JWTs (`HS256`) using `process.env.JWT_SECRET` (minimum 32 chars in production) with configurable `JWT_EXPIRES_IN` (default `7d`).
- On every protected request, `authenticate` middleware verifies signature + expiry, loads user by `sub`, and verifies `status === 'active'`.

## 2. Authorization & Tenant Isolation
- **Never trust client identity fields:** `userId`, `ownerId`, `creatorId`, `actorId`, and `role` are always derived from `req.user`.
- **RBAC:** `requireRole('admin')` enforces admin-only boundaries on `/api/v1/admin/*`.
- **Object-level group access:** `requireGroupMember` queries `Memberships` (`{ groupId, userId: req.user.id }`) before accessing any group resource, task, or activity.
- **Owner-level checks:** `requireGroupOwner` verifies `group.ownerId === req.user.id` or `membership.role === 'owner'`.

## 3. HTTP & Input Hardening
- `helmet()` sets secure HTTP response headers (disabling `X-Powered-By`).
- Strict `cors()` origin allowlist configured via `CORS_ORIGIN`.
- `express.json({ limit: '1mb' })` prevents oversized JSON payloads.
- `express-rate-limit` on `/api/v1/auth/*` (stricter limit) and general `/api/v1/*`.
- Reject malformed MongoDB `ObjectId` parameters with `400 Bad Request` instead of letting CastErrors bubble as `500`.
- Sanitize regex/search inputs (`escapeRegExp`) to prevent ReDoS/NoSQL operator injection; strip `$`-prefixed keys where applicable.

## 4. File Upload Security
- Enforce allowlist of MIME types and extensions (`.pdf`, `.docx`, `.png`) and max `10 MB` file size.
- Store uploaded files in `backend/uploads/` (not statically served) using randomized `crypto.randomUUID()` filenames so path traversal or script execution is impossible.
- Serve downloads strictly through authenticated, membership-checked endpoints with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.

## 5. Secrets & Logging Hygiene
- All secrets loaded via `backend/src/config/env.js` from `.env` (git-ignored).
- Structured logs redact `password`, `passwordHash`, `token`, `authorization`, and `JWT_SECRET`.
- Production error responses never leak stack traces, database URIs, or internal file paths.
