# Backend Implementation TODO

- [x] Inspect PRD, architecture diagrams, and React frontend
- [x] Create `/docs` AI context files
- [x] Backend `package.json`, `.env.example`, config (`env`, `database`, `logger`)
- [x] Core utilities (`AppError`, `asyncHandler`, `response`, `validators`)
- [x] Middlewares (`requestLogger`, `errorHandler`, `authenticate`, `authorize`, `rateLimit`, `upload`, `stripDollarKeys`)
- [x] Auth & Users module (`User` model, repo, service, controller, routes)
- [x] Study Groups & Memberships module (`StudyGroup`, `Membership`, `ActivityEvent`, guards, invite rotation, ownership transfer)
- [x] Tasks module (`Task` model, repo, service, controller, routes, point sync)
- [x] Resources module (`Resource` model, link + Multer upload/download, repo, service, controller, routes)
- [x] Study Planner & Gamification module (`StudyTarget`, `PointEvent`, streaks & badges summary)
- [x] Moderation & Admin module (`ModerationReport`, `AuditEvent`, WASG pilot metrics)
- [x] Express app, server entrypoint, `/api/v1/health`, and route bindings (`src/app.js`, `src/server.js`, `src/routes/`)
- [x] Seed script (`src/scripts/seed.js`)
- [x] Unit & HTTP integration tests (`backend/tests/`)
- [x] Update root `README.md` with backend setup & testing instructions
- [x] Configure `backend/.env` with a running MongoDB instance (`MONGODB_URI`) and run `npm run seed`
- [x] Connect React frontend (`src/`) to `/api/v1` endpoints when ready to replace `localStorage` demo mode
