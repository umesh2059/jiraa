# Troubleshooting Notes

> **Note (2026-12-28):** the project is now split into `backend/` (Express, port 5000) and
> `frontend/` (Next.js, port 3000); see README.md. In the notes below, files have moved:
> `lib/api.js` → `backend/src/lib/http.js` + `access.js`, `app/api/.../route.js` → `backend/src/routes/*.routes.js`,
> `prisma/` → `backend/prisma/`, `.env` → `backend/.env`, pages → `frontend/app/`.
> Prisma commands now run inside `backend/` (or with `npm run db:push` from the root).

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

---

## 3. Counting users in the database shows nothing

**Date checked:** 2026-12-25. The users **were** in the database. The query was wrong.

In Postgres, `user` without quotes is a **built-in keyword**. It returns the current
database login (e.g. `neondb_owner`), not your table. Prisma names the table
`User` with a capital U, so you must use **double quotes**:

```sql
SELECT * FROM user;          -- WRONG: shows the DB login name
SELECT * FROM "User";        -- RIGHT: shows your registered users
SELECT COUNT(*) FROM "User";
```
The same applies to every Prisma table: `"Project"`, `"ProjectMember"`, `"Issue"`, …
The easiest option is `npx prisma studio`, where you just click a table.

---

## 4. "Add member" in Project settings looks like it does nothing

**Date fixed:** 2026-12-27

### How adding a member works
- It happens in **Project → Settings → People**. Only the project **lead** or an **Admin** sees the form.
- You add people **by email**, and **that person must already have an account** (they sign up first).
  You can't invite someone who hasn't registered yet.
- The data is saved in the **`ProjectMember`** table (one row per user per project).
  This table **links** `User` and `Project`; that's why a new user doesn't show up in
  a project until someone adds them.
- **You don't need to do anything in the database.** The app creates the rows itself.

### What was wrong
The API was tested end to end and works (`201` on success, and
`404 "No user with that email. Ask them to sign up first."` for an unknown email).

The problem was on the **page**: the success and error messages were shown only at the **top**
of the Settings page, above the "Details" form. The People section is further
down, so after clicking **Add** you saw no feedback, and it looked like nothing happened.

### The fix
In `app/projects/[key]/settings/page.js`, the `run()` helper now takes a
`section` argument (`'top'` or `'people'`). The add and remove member actions pass `'people'`,
so their message shows **inside the People section**, right where you clicked.

### Checklist if a member still doesn't show up
1. Has that person **signed up**? Check with `SELECT email FROM "User";`
2. Is the email typed **exactly** the same? (spelling, e.g. `taxiii@gmail.com`)
3. Are **you** the project lead or an Admin? If not, you won't see the Add form.
4. The new member must **log in with their own account** to see the project in their list.

---

## 5. "Cannot read properties of undefined (reading 'call')" from webpack.js

**Date:** 2026-12-31

### Symptom
```
Uncaught TypeError: Cannot read properties of undefined (reading 'call')
    at options.factory (webpack.js:704:31)
    at __webpack_require__ (webpack.js:29:33)
```
Every line points to `webpack.js`, and none points to a file in `app/` or `components/`.

### How it works
1. The browser can't use your source files directly, so Next.js uses a tool called **webpack** to
   turn them into bundles of JavaScript.
2. In a bundle, every file (`Board.js`, `Avatar.js`, ...) becomes a **module**: a function stored in a
   big list under an id.
3. When your code says `import Avatar from './Avatar'`, the browser really runs
   `__webpack_require__(id)`. Simplified, that does:
   ```js
   const factory = modules[id];   // find the function for this file
   factory.call(...);             // run it
   ```
4. If the id is **not in the list**, `factory` is `undefined`, and `undefined.call` gives this error.

So the message means: "I was told to load a file, but that file isn't in the bundles I have."

It is the same mistake as this in normal JavaScript:
```js
const user = undefined;
user.name;   // TypeError: Cannot read properties of undefined (reading 'name')
```

### Most likely cause: old and new bundles got mixed
Next.js saved its bundles in the **`frontend/.next`** folder so that it starts faster next time.
The browser can also hold on to older bundles. If one part is old and another is new, the ids don't match.

This happened right after files were added and moved (`Board.js`, `AssigneePicker.js`, the `kanban` page),
and `npm run build` and `npm run dev` had both used the same `.next` folder.
The error did not come back when the pages were opened again in a fresh browser, and the imports are
correct, so no app code was changed. That fits an outdated cache, but it can't be proved afterwards.

### The fix
The error came back once, after a normal `npm run dev`. The old cache was still there: `.next` held
bundles from an earlier production build next to the development ones.

So `frontend/next.config.mjs` now gives each command its own folder:

| Command | Folder |
|---|---|
| `npm run dev` | `frontend/.next-dev` |
| `npm run build` and `npm start` | `frontend/.next` |

```js
export default function config(phase) {
  return { ...nextConfig, distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next' };
}
```
Next.js calls this function when it starts and passes in the **phase** (what it is doing now: developing,
building, ...). `distDir` is the folder where it saves the bundles. The two can no longer mix, and both
folders are in `.gitignore`.

### If you see it again
1. Press `Ctrl+Shift+R` in the browser, so it doesn't reuse old files.
2. Still there? Stop the app with `Ctrl+C` and run `npm run dev:clean` in the root folder. It deletes both
   folders and starts the app. This is safe: they only hold generated files.

### If it still happens after that
Then it is probably a real code problem. Check these:
- An import with the wrong name or path, or the wrong capital letters (`./avatar` instead of `./Avatar`).
- Two files that import each other (a "circular import").
- A broken install: delete `frontend/node_modules` and run `npm run install:all`.

### How to read an error like this
Look at the file names under the message. If they are **your** files, start at that line.
If they are only `webpack.js` or `node_modules`, try a clean restart first.
