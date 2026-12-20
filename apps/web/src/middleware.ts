import { NextRequest, NextResponse } from 'next/server';

const REFRESH_COOKIE = 'physio_refresh';

/**
 * Route protection for pages. This only checks that a session cookie exists;
 * the API validates the token itself on every request.
 */
export function middleware(req: NextRequest) {
  const loggedIn = Boolean(req.cookies.get(REFRESH_COOKIE)?.value);
  const onLogin = req.nextUrl.pathname === '/login';

  if (!loggedIn && !onLogin) {
    const url = new URL('/login', req.url);
    if (req.nextUrl.pathname !== '/') url.searchParams.set('next', req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  if (loggedIn && onLogin) return NextResponse.redirect(new URL('/', req.url));
  return NextResponse.next();
}

export const config = {
  // Everything except Next internals, static files and our own API routes.
  matcher: ['/((?!api/|_next/|favicon.ico).*)'],
};
