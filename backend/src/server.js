// Backend entry point: an Express REST API on http://localhost:5000
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { prisma } from './lib/prisma.js';
import { notFound, errorHandler } from './lib/http.js';
import authRoutes from './routes/auth.routes.js';
import projectRoutes from './routes/projects.routes.js';
import issueRoutes from './routes/issues.routes.js';
import sprintRoutes from './routes/sprints.routes.js';
import commentRoutes from './routes/comments.routes.js';

const PORT = Number(process.env.PORT) || 5000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

const app = express();

// ---- Middleware: runs on every request, in this order ----
app.use(cors({ origin: FRONTEND_URL, credentials: true })); // lets the frontend call us directly, with cookies
app.use(express.json()); // turns a JSON request body into req.body
app.use((req, res, next) => { req.body ??= {}; next(); }); // requests without a body get {} instead of undefined
app.use(cookieParser()); // turns the Cookie header into req.cookies

// Logs every request, e.g. "POST /api/auth/login 200 - 312 ms"
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => console.log(`${req.method} ${req.originalUrl} ${res.statusCode} - ${Date.now() - start} ms`));
  next();
});

// ---- Routes ----
app.get('/api/health', (req, res) => res.json({ ok: true, service: 'jira-clone-backend' }));
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/issues', issueRoutes);
app.use('/api/sprints', sprintRoutes);
app.use('/api/comments', commentRoutes);

// ---- Errors (must come after the routes) ----
app.use(notFound);
app.use(errorHandler);

const server = app.listen(PORT, () => {
  console.log(`Backend API running on http://localhost:${PORT}  (frontend allowed: ${FRONTEND_URL})`);
});

// Close database connections cleanly on Ctrl+C
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close();
    prisma.$disconnect().finally(() => process.exit(0));
  });
}
