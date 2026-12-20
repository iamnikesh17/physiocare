import 'server-only';
import { NextResponse } from 'next/server';

/** Server-only helpers for the auth cookies. Tokens never reach browser JavaScript. */

export const ACCESS_COOKIE = 'physio_access';
export const REFRESH_COOKIE = 'physio_refresh';

export const API_URL = process.env.API_URL ?? 'http://localhost:3001/api/v1';

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

const base = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

export function setAuthCookies(res: NextResponse, tokens: Tokens): void {
  res.cookies.set(ACCESS_COOKIE, tokens.accessToken, { ...base, maxAge: 15 * 60 });
  res.cookies.set(REFRESH_COOKIE, tokens.refreshToken, { ...base, maxAge: 7 * 24 * 60 * 60 });
}

export function clearAuthCookies(res: NextResponse): void {
  res.cookies.set(ACCESS_COOKIE, '', { ...base, maxAge: 0 });
  res.cookies.set(REFRESH_COOKIE, '', { ...base, maxAge: 0 });
}
