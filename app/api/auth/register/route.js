import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { handler, json, readJson, HttpError, userSelect } from '@/lib/api';
import { setAuthCookie } from '@/lib/auth';

export const POST = handler(async (req) => {
  const { name, email, password } = await readJson(req);
  if (!name?.trim() || !email?.trim() || !password) {
    throw new HttpError(400, 'Name, email and password are required');
  }
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) throw new HttpError(400, 'Enter a valid email address');
  if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');

  const normalized = email.trim().toLowerCase();
  const exists = await prisma.user.findUnique({ where: { email: normalized } });
  if (exists) throw new HttpError(409, 'An account with this email already exists');

  const user = await prisma.user.create({
    data: { name: name.trim(), email: normalized, password: await bcrypt.hash(password, 10) },
    select: userSelect,
  });
  await setAuthCookie(user);
  return json({ user }, 201);
});
