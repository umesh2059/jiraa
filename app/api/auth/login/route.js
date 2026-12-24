import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { handler, json, readJson, HttpError } from '@/lib/api';
import { setAuthCookie } from '@/lib/auth';

export const POST = handler(async (req) => {
  const { email, password } = await readJson(req);
  if (!email || !password) throw new HttpError(400, 'Email and password are required');

  const user = await prisma.user.findUnique({ where: { email: String(email).trim().toLowerCase() } });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new HttpError(401, 'Incorrect email or password');
  }
  await setAuthCookie(user);
  return json({ user: { id: user.id, name: user.name, email: user.email } });
});
