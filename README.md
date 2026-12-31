# Jira Clone

A project-tracking app inspired by Jira, split into two separate apps:

| Folder | What it is | Tech | Port |
|---|---|---|---|
| [`backend/`](backend/) | REST API and database | **Express 5**, **Prisma**, **PostgreSQL** | **http://localhost:5000** |
| [`frontend/`](frontend/) | Website (UI) | **Next.js 15**, **React 19** | **http://localhost:3000** |

## Features

- **Accounts**: sign up, log in and log out (JWT stored in an httpOnly cookie)
- **Projects**: create projects with a key (e.g. `WEB`), edit their details, add or remove members, delete projects
- **Summary**: project progress, active sprint, issues by status, priority and assignee, and recent updates
- **Kanban board**: all open work in To Do, In Progress, In Review and Done columns, with drag and drop, swimlanes (group by assignee or priority) and column limits (saved in your browser)
- **Sprint board**: the same columns, showing only the active sprint
- **Assigning**: click the avatar on any board card, or use the Assignee field in an issue. Add people first in Project settings → People
- **Backlog and sprints**: create, start and complete sprints; drag issues between the backlog and sprints
- **Issues**: Task, Bug, Story and Epic types, priorities, story points, assignee and auto-numbered keys (`WEB-12`)
- **Issue detail**: edit any field in place; add, edit and delete comments
- **Issues list**: search, filters and sorting

## How the two apps talk to each other

```
Browser ──► http://localhost:3000  (frontend, Next.js)
               │  pages: /login, /projects, /projects/WEB/board ...
               │  /api/*  is forwarded (proxied) by next.config.mjs ──┐
               ▼                                                      │
            http://localhost:5000  (backend, Express)  ◄──────────────┘
               │  /api/auth, /api/projects, /api/issues, /api/sprints, /api/comments
               ▼
            PostgreSQL (Neon, in the cloud)   ← backend/.env → DATABASE_URL
```

- The browser only talks to **port 3000**. Next.js forwards every `/api/...` request to the
  backend on **port 5000** (see `rewrites()` in `frontend/next.config.mjs`).
  Because of that, the login cookie works and no CORS setup is needed in the browser.
- You can also call the backend **directly** on port 5000 (e.g. from Postman):
  `GET http://localhost:5000/api/health`
- The backend **creates** the login token. The frontend's `middleware.js` only **checks** it, to send
  logged-out users to `/login`. That's why both `.env` files need the **same `JWT_SECRET`**.

## Setup

1. **Install dependencies** (root, backend and frontend):
   ```bash
   npm run install:all
   ```

2. **Backend env**: copy `backend/.env.example` to `backend/.env` and fill it in:
   ```env
   DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require&connect_timeout=30"
   JWT_SECRET="any-long-random-string"
   PORT=5000
   FRONTEND_URL="http://localhost:3000"
   ```

3. **Frontend env**: copy `frontend/.env.example` to `frontend/.env.local`:
   ```env
   BACKEND_URL="http://localhost:5000"
   JWT_SECRET="the-same-value-as-in-backend/.env"
   ```

4. **Create the tables** (first time only, or after you change `schema.prisma`):
   ```bash
   npm run db:push
   ```

5. **(Optional) Demo data**: `npm run db:seed`, then log in with `demo@jira.local` / `password123`

6. **Run both apps with one command:**
   ```bash
   npm run dev
   ```
   Backend logs are shown in **blue** (`[backend]`) and frontend logs in **green** (`[frontend]`).
   Open **http://localhost:3000**.

   Or run them separately, in two terminals:
   ```bash
   cd backend && npm run dev     # terminal 1 → port 5000
   cd frontend && npm run dev    # terminal 2 → port 3000
   ```

## Commands (from the root folder)

| Command | What it does |
|---|---|
| `npm run install:all` | Install everything |
| `npm run dev` | Start backend (5000) and frontend (3000) together |
| `npm run dev:clean` | Delete the frontend cache (`.next-dev` and `.next`), then start both. Stop the running app first |
| `npm run dev:backend` / `npm run dev:frontend` | Start just one of them |
| `npm run db:push` | Apply `backend/prisma/schema.prisma` to the database |
| `npm run db:seed` | Add the demo data |
| `npm run db:studio` | Database viewer at http://localhost:5555 |
| `npm run build` then `npm start` | Production build and run |

## Project structure

```
jira/
├── package.json              Root scripts: run both apps together (uses "concurrently")
│
├── backend/                  ── API server, port 5000 ──
│   ├── .env                  DATABASE_URL, JWT_SECRET, PORT, FRONTEND_URL  (not in git)
│   ├── prisma/
│   │   ├── schema.prisma     Database tables
│   │   └── seed.js           Demo data
│   └── src/
│       ├── server.js         Entry point: creates the Express app, middleware, mounts routes, listens on 5000
│       ├── routes/           One file per resource; each file = a group of endpoints
│       │   ├── auth.routes.js       /api/auth      register, login, logout, me
│       │   ├── projects.routes.js   /api/projects  projects + their members, issues, sprints
│       │   ├── issues.routes.js     /api/issues    one issue + its comments
│       │   ├── sprints.routes.js    /api/sprints   start, complete, edit, delete a sprint
│       │   └── comments.routes.js   /api/comments  edit or delete a comment
│       └── lib/
│           ├── prisma.js     Database client
│           ├── jwt.js        Create and verify login tokens
│           ├── auth.js       Login cookie + requireUser middleware (sets req.user)
│           ├── access.js     Permission checks + issue validation
│           ├── http.js       HttpError + the error handler (turns errors into JSON)
│           └── constants.js  Issue types, statuses, priorities
│
└── frontend/                 ── Website, port 3000 ──
    ├── .env.local            BACKEND_URL, JWT_SECRET  (not in git)
    ├── next.config.mjs       Forwards /api/* to the backend
    ├── middleware.js         Logged out → /login; logged in → /projects
    ├── app/                  Pages: login, register, projects, summary, kanban, board, backlog, issues, settings
    ├── components/           UI pieces: modals, avatars, icons, filters, ProjectContext
    └── lib/
        ├── client.js         api() helper that calls fetch('/api/...')
        ├── jwt.js            Only checks the token (for middleware.js)
        └── constants.js      Labels for issue types, statuses, priorities
```

## API endpoints (backend)

| Endpoint | Methods |
|---|---|
| `/api/health` | GET |
| `/api/auth/register`, `/login`, `/logout` | POST |
| `/api/auth/me` | GET |
| `/api/projects` | GET, POST |
| `/api/projects/:key` | GET, PATCH, DELETE |
| `/api/projects/:key/members` | POST, DELETE (`?userId=`) |
| `/api/projects/:key/issues` | GET, POST |
| `/api/projects/:key/sprints` | POST |
| `/api/issues/:id` | GET, PATCH, DELETE |
| `/api/issues/:id/comments` | POST |
| `/api/sprints/:id` | PATCH, DELETE |
| `/api/comments/:id` | PATCH, DELETE |

See [TROUBLESHOOTING.md](TROUBLESHOOTING.md) for problems that came up and how they were fixed.
