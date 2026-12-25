# Troubleshooting Notes

## 1. Sign up shows "Something went wrong on the server"

**Date fixed:** 2026-12-24

### Symptom
Creating a new account on `/register` showed the error
**"Something went wrong on the server"**. The form itself looked fine.

### Root cause
The **database was empty**. It had no tables at all.

`.env` had a valid `DATABASE_URL` pointing at the Neon Postgres database. But the
Prisma schema (`prisma/schema.prisma`) had never been applied to it, so the
`User`, `Project`, `Issue`, … tables did not exist.

### Why the message was so vague
Follow the request step by step:

1. `app/register/page.js` sends `POST /api/auth/register`.
2. `app/api/auth/register/route.js` runs
   `prisma.user.findUnique(...)` to check whether the email is taken.
3. Postgres replies *"relation User does not exist"*, and Prisma throws an error.
4. That route is wrapped in `handler()` from `lib/api.js`:
   ```js
   catch (e) {
     if (e instanceof HttpError) return json({ error: e.message }, e.status);
     console.error(e);                       // real error is printed in the terminal
     return json({ error: 'Something went wrong on the server' }, 500);
   }
   ```
   Only `HttpError`s (the validation errors we throw on purpose) reach the user.
   Any other error becomes the generic 500 message, so the browser never sees
   the real cause. This is intentional: it avoids leaking server details.

**Lesson:** when you see "Something went wrong on the server", look at the
**terminal where `npm run dev` is running**. The `console.error(e)` line prints
the real error there.

### How it was diagnosed
```bash
npx prisma db pull --print
```
This command reads the live database. It returned `P4001 The introspected database was empty`,
which confirmed that no tables existed.

### The fix
```bash
npx prisma db push
```
This creates every table, enum and index from `prisma/schema.prisma` in the
database.

Optional: fill the database with demo data:
```bash
npm run db:seed
```

### Side notes seen during the fix
- **`P1001: Can't reach database server`** on the first try: Neon's free tier
  *suspends the database when idle*, and the first connection can time out
  while it wakes up. Run the command again and it works.
- **`EPERM: operation not permitted, rename ... query_engine-windows.dll.node`**:
  `db push` also runs `prisma generate`. On Windows, the running dev server
  locks the Prisma engine file. Stop `npm run dev`, run `npx prisma generate`,
  then start the server again. You only need this if the schema changed.

### Setup checklist for a new database (remember this!)
1. Put the connection string in `.env` → `DATABASE_URL=...`
2. `npm install` (this runs `prisma generate` automatically)
3. `npx prisma db push` ← **this was the missing step**
4. (optional) `npm run db:seed`
5. `npm run dev`

### `db push` vs `migrate dev`
| Command | What it does | When to use |
|---|---|---|
| `prisma db push` | Syncs the DB to the schema directly, with no migration files | Prototyping and solo projects (what this project uses) |
| `prisma migrate dev` | Creates versioned SQL migration files in `prisma/migrations/` and applies them | Team projects and production, when you need a history of DB changes |

---

## 2. Sign up still failing sometimes, and the user is not saved in the database

**Date fixed:** 2026-12-25

### Symptom
Even after the tables existed, sign up/login sometimes showed
"Something went wrong on the server". When this happened, the new user did **not** appear in the
database.

### What was checked
- **`prisma/schema.prisma`**: this file is **correct**. The `User` model has `id`,
  `name`, `email @unique`, `password` and `createdAt`, which is exactly what
  `app/api/auth/register/route.js` saves. No change was needed.
- **Database tables**: all 6 tables exist (`User`, `Project`, `ProjectMember`,
  `Sprint`, `Issue`, `Comment`).
- **A real sign up test** (`POST /api/auth/register`) returned `201`, the user
  row appeared in the database, and login worked.
- **But** the next database query failed with:
  `P1001: Can't reach database server at ep-...neon.tech:5432`

### Root cause: connection timeout
Timing showed that every new connection to Neon takes **2–4 seconds**, even
when the database is awake. When Neon is waking up from sleep (free tier
suspends idle databases), it takes longer still.

Prisma's default `connect_timeout` is **5 seconds**. A slow connection
goes over that limit, and Prisma gives up and throws `P1001`. The `handler()` in
`lib/api.js` turns that into the generic 500 message, and because the
`INSERT` never ran, the user is not saved.

So the error was **random**. It depended on how fast the connection was at that moment.

### The fix
1. **`.env`**: two parameters were added to the end of `DATABASE_URL`:
   ```
   ...?sslmode=require&channel_binding=require&connect_timeout=30&pool_timeout=30
   ```
   - `connect_timeout=30` waits up to 30 seconds to open a connection (default 5)
   - `pool_timeout=30` waits up to 30 seconds for a free connection from Prisma's pool (default 10)

   Remember to do the same on any hosting provider (e.g. Vercel environment variables),
   because `.env` is not committed to git.

2. **`lib/api.js`**: the error message is clearer now. If Prisma can't reach the database
   (`PrismaClientInitializationError`, `P1001`, `P1002`), the API returns
   **503 "Could not connect to the database. Please try again in a moment."**
   instead of the vague "Something went wrong".

3. **Restart `npm run dev`** after changing `.env`. The Prisma client is cached
   in `globalThis` (see `lib/prisma.js`), so it keeps using the old URL until
   the server restarts.

### How to check the database yourself
```bash
npx prisma studio      # opens a browser UI at http://localhost:5555 showing every table
```
Or open the Neon dashboard → your project → **Tables** → `User`.
Make sure you are looking at the same **branch** and **database** (`neondb`) that
`DATABASE_URL` points to.

### Useful Prisma error codes
| Code | Meaning |
|---|---|
| `P1001` | Can't reach the database server (down, asleep, timeout, wrong host) |
| `P1002` | The database server was reached but timed out |
| `P2002` | Unique constraint failed (e.g. the same email twice) |
| `P2021` | Table does not exist (you need to run `prisma db push`) — this was problem #1 |
