// Edge-safe token helpers (used by middleware and server code).
import { SignJWT, jwtVerify } from 'jose';

export const AUTH_COOKIE = 'jira_token';

function secret() {
  return new TextEncoder().encode(process.env.JWT_SECRET || 'dev-secret-change-me');
}

export async function createToken(user) {
  return new SignJWT({ name: user.name })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secret());
}

export async function verifyToken(token) {
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload;
  } catch {
    return null;
  }
}
