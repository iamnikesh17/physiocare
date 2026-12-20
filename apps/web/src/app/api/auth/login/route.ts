import { NextRequest, NextResponse } from 'next/server';
import { API_URL, setAuthCookies } from '@/lib/server/session';

export async function POST(req: NextRequest) {
  const upstream = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: await req.text(),
    cache: 'no-store',
  });
  const data = await upstream.json().catch(() => ({}));

  if (!upstream.ok) {
    return NextResponse.json(data, { status: upstream.status });
  }

  // Hand the user to the browser, keep the tokens in httpOnly cookies.
  const res = NextResponse.json({ user: data.user });
  setAuthCookies(res, data);
  return res;
}
