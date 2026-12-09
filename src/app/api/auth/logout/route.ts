import { NextResponse } from 'next/server';
import { clearSessionCookie } from '@/lib/auth';

export async function POST(req: Request) {
  const response = NextResponse.json({ success: true });
  clearSessionCookie(response, req);
  return response;
}
