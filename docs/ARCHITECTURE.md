# Architecture Overview

Derived from `public/assets/aistudio/mermaid-diagram_88976711.png`, `mermaid-diagram__2__90c61dbd.png`, and `mermaid-diagram__3__14c9ece9.png`.

## System Topology
```text
Students / Platform Admin
        │
        ▼
React Web App (Vite + TypeScript)
        │  HTTPS / JSON (Bearer JWT)
        ▼
Node.js + Express REST API (Modular Monolith: /api/v1)
        │
        ├──► Helmet / CORS / Rate Limiter / Request Logger
        │
        ├──► Authentication Middleware (JWT -> User lookup -> active check)
        │
        ├──► Authorization Guards
        │       ├── Role Check (admin vs student)
        │       └── Group/Tenant Access Check (Membership + Owner check)
        │
        ├──► Domain Modules (Routes -> Controllers -> Services -> Repositories)
        │       ├── auth
        │       ├── users
        │       ├── groups (Study Groups & Invitations)
        │       ├── tasks (Task Management)
        │       ├── resources (Materials + Local File Storage)
        │       ├── planner (Daily Study Targets + Progress)
        │       ├── gamification (Streaks, Points, Badges)
        │       └── admin (Moderation Queue, Audit Trail, Pilot Metrics)
        │
        ▼
MongoDB (Mongoose Models) + Local File Storage (backend/uploads/)
```

## Request Lifecycle Flow
```text
Client Request
   │
   ▼
Express Router (/api/v1/...)
   │
   ▼
Middlewares (authenticate -> authorizeRole / requireGroupMember -> validate)
   │
   ▼
Controller (parse validated req, call service, format JSON response)
   │
   ▼
Service (enforce business rules, cross-entity checks, audit/activity side effects)
   │
   ▼
Repository (Mongoose queries scoped by userId / groupId)
   │
   ▼
MongoDB
```

## Key Architectural Principles
1. **Modular Monolith:** Clean domain separation without premature microservice overhead.
2. **Tenant/Group Isolation:** Every group-scoped query filters by verified `groupId` and active `Membership` for `req.user.id`.
3. **Centralized Error Handling:** Controllers forward errors via `next(err)` to a single Express error middleware producing consistent JSON payloads.
4. **Structured Observability:** Request logger assigns a correlation `requestId` and logs method, path, status, duration, and safe user context (no secrets/passwords/tokens).
