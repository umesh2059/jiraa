// /api/auth: sign up, log in, log out, who am I
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';
import { userSelect } from '../lib/access.js';
import { setAuthCookie, clearAuthCookie, requireUser } from '../lib/auth.js';

const router = Router();

// POST /api/auth/register  { name, email, password }
router.post('/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name?.trim() || !email?.trim() || !password) {
    throw new HttpError(400, 'Name, email and password are required');
  }
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) throw new HttpError(400, 'Enter a valid email address');
  if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');

  const normalized = email.trim().toLowerCase();
  const exists = await prisma.user.findUnique({ where: { email: normalized } });
  if (exists) throw new HttpError(409, 'An account with this email already exists');

  const user = await prisma.user.create({
    // Never store the real password: bcrypt turns it into a one-way hash.
    data: { name: name.trim(), email: normalized, password: await bcrypt.hash(password, 10) },
    select: userSelect,
  });
  await setAuthCookie(res, user);
  res.status(201).json({ user });
});

// POST /api/auth/login  { email, password }
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new HttpError(400, 'Email and password are required');

  const user = await prisma.user.findUnique({ where: { email: String(email).trim().toLowerCase() } });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new HttpError(401, 'Incorrect email or password');
  }
  await setAuthCookie(res, user);
  res.json({ user: { id: user.id, name: user.name, email: user.email } });
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

// GET /api/auth/me
router.get('/me', requireUser, (req, res) => {
  res.json({ user: req.user });
});

export default router;
