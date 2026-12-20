import { NextRequest, NextResponse } from 'next/server';
import {
  ACCESS_COOKIE,
  API_URL,
  clearAuthCookies,
  REFRESH_COOKIE,
  setAuthCookies,
  Tokens,
} from '@/lib/server/session';

/**
 * Backend-for-frontend proxy: forwards /api/proxy/<path> to the NestJS API with the
 * access token from the httpOnly cookie. On a 401 it refreshes once and retries.
 */
async function handler(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const target = `${API_URL}/${path.map(encodeURIComponent).join('/')}${req.nextUrl.search}`;
  const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await req.text();

  const send = (token?: string) =>
    fetch(target, {
      method: req.method,
      headers: {
        'content-type': req.headers.get('content-type') ?? 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body,
      cache: 'no-store',
    });

  let upstream = await send(req.cookies.get(ACCESS_COOKIE)?.value);
  let refreshed: Tokens | undefined;

  const refreshToken = req.cookies.get(REFRESH_COOKIE)?.value;
  if (upstream.status === 401 && refreshToken) {
    const r = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
    });
    if (r.ok) {
      refreshed = (await r.json()) as Tokens;
      upstream = await send(refreshed.accessToken);
    }
  }

  const res = new NextResponse(upstream.status === 204 ? null : await upstream.arrayBuffer(), {
    status: upstream.status,
    headers: { 'content-type': upstream.headers.get('content-type') ?? 'application/json' },
  });

  if (refreshed) setAuthCookies(res, refreshed);
  else if (upstream.status === 401) clearAuthCookies(res);
  return res;
}

export { handler as GET, handler as POST, handler as PATCH, handler as PUT, handler as DELETE };
