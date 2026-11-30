import { NextResponse } from 'next/server';
import { LEADS_COOKIE, LEADS_COOKIE_PATH } from '@/lib/leads-lock';

export async function POST(req: Request) {
  const url = new URL('/admin/login', req.url);
  const response = NextResponse.redirect(url, { status: 302 });
  response.cookies.delete('admin_token');
  response.cookies.set(LEADS_COOKIE, '', { path: LEADS_COOKIE_PATH, maxAge: 0, httpOnly: true });
  return response;
}
