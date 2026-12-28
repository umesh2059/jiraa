import { NextResponse } from 'next/server';
import { AUTH_COOKIE, verifyToken } from './lib/jwt';

export async function middleware(req) {
  const token = req.cookies.get(AUTH_COOKIE)?.value;
  const session = token ? await verifyToken(token) : null;
  const { pathname } = req.nextUrl;
  const isAuthPage = pathname.startsWith('/login') || pathname.startsWith('/register');

  if (!session && !isAuthPage) return NextResponse.redirect(new URL('/login', req.url));
  if (session && isAuthPage) return NextResponse.redirect(new URL('/projects', req.url));
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
