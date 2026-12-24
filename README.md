# Jira Clone

A project-tracking app inspired by Jira, built with **Next.js 15 (React 19)**, **Prisma** and **PostgreSQL**.

## Features

- **Accounts**: sign up, log in and log out (JWT stored in an httpOnly cookie)
- **Projects**: create projects with a key (e.g. `WEB`), edit their details, add or remove members, delete projects
- **Board**: Kanban board (To Do, In Progress, In Review, Done) with drag and drop between and within columns
- **Backlog and sprints**: create, edit, start and complete sprints; drag issues between the backlog and sprints; create issues inline
- **Issues**: Task, Bug, Story and Epic types, priorities, story points, assignee, reporter and auto-numbered keys (`WEB-12`)
- **Issue detail**: edit any field in place; add, edit and delete comments; delete the issue
- **Issues list**: a table with search and filters for assignee, status, type and priority, plus sorting
- **Filters**: search text, assignee avatars and "Only my issues"

## Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Add your database URL.** Copy `.env.example` to `.env` and fill it in:
   ```env
   DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public"
   JWT_SECRET="any-long-random-string"
   ```
   Any PostgreSQL database works: local Postgres, Neon, Supabase, Railway, Render and others.

3. **Create the tables**
   ```bash
   npm run db:push
   ```

4. **(Optional) Load demo data**
   ```bash
   npm run db:seed
   ```
   Then log in with `demo@jira.local` / `password123`.

5. **Run the app**
   ```bash
   npm run dev
   ```
   Open http://localhost:3000

## Production

```bash
npm run build
npm start
```

## Project structure

```
app/
  api/                  REST API (auth, projects, issues, sprints, comments, members)
  login/, register/     Auth pages
  projects/             Projects list
  projects/[key]/       Board, Backlog, Issues and Settings pages
components/             UI: modals, avatars, icons, filters, project context
lib/                    Prisma client, auth, validation, shared constants
prisma/schema.prisma    Database schema
prisma/seed.js          Demo data
middleware.js           Sends logged-out users to /login
```

## Using MySQL instead of PostgreSQL

In `prisma/schema.prisma`, change `provider = "postgresql"` to `provider = "mysql"`, use a `mysql://` URL, then run `npm run db:push`.
