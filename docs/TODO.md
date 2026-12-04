# Backend Implementation TODO

- [x] Inspect PRD, architecture diagrams, and React frontend
- [x] Create `/docs` AI context files
- [ ] Backend `package.json`, `.env.example`, config (`env`, `database`, `logger`)
- [ ] Core utilities (`AppError`, `asyncHandler`, `response`, `validators`)
- [ ] Middlewares (`requestLogger`, `errorHandler`, `authenticate`, `authorize`, `rateLimit`, `upload`)
- [ ] Auth & Users module (`User` model, repo, service, controller, routes)
- [ ] Study Groups & Memberships module (`StudyGroup`, `Membership`, `ActivityEvent`, guards, invite rotation, ownership transfer)
- [ ] Tasks module (`Task` model, repo, service, controller, routes, point sync)
- [ ] Resources module (`Resource` model, link + Multer upload/download, repo, service, controller, routes)
- [ ] Study Planner & Gamification module (`StudyTarget`, `PointEvent`, streaks & badges summary)
- [ ] Moderation & Admin module (`ModerationReport`, `AuditEvent`, WASG pilot metrics)
- [ ] Seed script (`src/scripts/seed.js`)
- [ ] Unit & HTTP integration tests (`backend/tests/`)
- [ ] Update root `README.md` with backend setup & testing instructions
