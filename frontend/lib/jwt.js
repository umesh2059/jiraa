// Used only by middleware.js to check the login cookie before showing a page.
// The backend creates the token; the frontend only checks it, so both need the same JWT_SECRET.
import { jwtVerify } from 'jose';

export const AUTH_COOKIE = 'jira_token';

function secret() {
  return new TextEncoder().encode(process.env.JWT_SECRET || 'dev-secret-change-me');
}

export async function verifyToken(token) {
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload;
  } catch {
    return null;
  }
}
