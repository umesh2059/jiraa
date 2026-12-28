// Login cookie helpers and the `requireUser` middleware.
import { prisma } from './prisma.js';
import { AUTH_COOKIE, createToken, verifyToken } from './jwt.js';
import { HttpError } from './http.js';
import { userSelect } from './access.js';

const cookieOptions = {
  httpOnly: true, // browser JavaScript can't read it, which protects it from being stolen
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production', // HTTPS only in production
  path: '/',
};

/** Creates a JWT for the user and stores it in the `jira_token` cookie (valid 7 days). */
export async function setAuthCookie(res, user) {
  const token = await createToken(user);
  res.cookie(AUTH_COOKIE, token, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, cookieOptions);
}

/**
 * Middleware: only lets logged-in users through.
 * It reads the cookie, checks the JWT, loads the user and puts it on `req.user`.
 */
export async function requireUser(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE];
  const payload = token ? await verifyToken(token) : null;
  const user = payload?.sub
    ? await prisma.user.findUnique({ where: { id: payload.sub }, select: userSelect })
    : null;
  if (!user) throw new HttpError(401, 'Please log in');
  req.user = user;
  next();
}
