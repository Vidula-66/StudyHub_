# Deployment & Environment Guide

## Environment Variables (`backend/.env`)
See `backend/.env.example`:
- `NODE_ENV` — `development` | `production` | `test`
- `PORT` — HTTP port (default `5000`)
- `MONGODB_URI` — MongoDB connection string (e.g. `mongodb://127.0.0.1:27017/studyhub`)
- `JWT_SECRET` — HMAC secret for signing JWTs (required, >= 32 chars in production)
- `JWT_EXPIRES_IN` — Token lifetime (default `7d`)
- `CORS_ORIGIN` — Comma-separated allowed frontend origins (default `http://localhost:3000,http://localhost:5173`)
- `UPLOAD_DIR` — Local upload storage directory (default `./uploads`)
- `LOG_LEVEL` — `debug` | `info` | `warn` | `error`

## Local Development
1. Ensure MongoDB is running locally or provide an Atlas URI in `backend/.env`.
2. Install dependencies: `cd backend && npm install`.
3. Seed sample campus pilot data (optional): `npm run seed`.
4. Start dev server: `npm run dev` (or `npm start` for production).
5. Verify health endpoint: `GET http://localhost:5000/api/v1/health`.

## Production Notes
- Run behind HTTPS/TLS reverse proxy (Nginx, Render, Railway, Cloud Run).
- Set `NODE_ENV=production` and a strong `JWT_SECRET`.
- Replace local `UPLOAD_DIR` with managed object storage before scaling horizontally across multiple instances.
