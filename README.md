<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Collaborative Study Hub (StudyHub)

A focused academic collaboration workspace (MERN stack) for private study groups, shared subject resources, group tasks, daily study planning, streaks/badges, and admin moderation.

View original AI Studio app: https://ai.studio/apps/ce3beea0-a550-413e-a97e-ba7983779a8a

## Requirements
- Node.js `v20+` (developed on `v24.18.0`)
- MongoDB (`mongod` locally or MongoDB Atlas URI) for live backend persistence

## Run Frontend Locally
1. Install dependencies: `npm install`
2. Configure `.env.local` if using Gemini features (`GEMINI_API_KEY`)
3. Run the Vite dev server: `npm run dev` (serves on `http://localhost:3000`)

## Run Backend Locally (`backend/`)
1. Install backend dependencies:
   `cd backend && npm install`
2. Create `backend/.env` from [backend/.env.example](backend/.env.example) and set `MONGODB_URI` and a strong `JWT_SECRET`.
3. (Optional) Seed sample campus pilot data:
   `npm run seed`
4. Start the API server:
   `npm run dev` (watch mode) or `npm start` (production)
5. Verify health endpoint:
   `GET http://localhost:5000/api/v1/health`

## Testing
Run backend unit and HTTP integration tests:
```bash
cd backend
npm test
```

## Documentation & Architecture
- API Contract: [docs/API_CONTRACT.md](docs/API_CONTRACT.md)
- Requirements & Business Rules: [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md), [docs/BUSINESS_RULES.md](docs/BUSINESS_RULES.md)
- Database & Security: [docs/DATABASE.md](docs/DATABASE.md), [docs/SECURITY.md](docs/SECURITY.md)
- Deployment & Remaining Tasks: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), [docs/TODO.md](docs/TODO.md)

## Project Structure
- `src/` — React 19 + TypeScript + Vite frontend
- `backend/src/` — Express modular monolith (`config`, `routes`, `controllers`, `services`, `repositories`, `models`, `middlewares`, `validators`, `scripts`)
- `backend/tests/` — Node built-in `node --test` unit and integration suites
- `docs/` — Architecture, API contract, requirements, and decision logs
