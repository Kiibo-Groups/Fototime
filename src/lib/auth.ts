import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  SessionPayload,
  signSessionToken,
  verifySessionToken,
} from '@/lib/jwt';

export const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  username: true,
  avatarUrl: true,
  bio: true,
  instagram: true,
  website: true,
  phone: true,
  clabe: true,
  watermarkText: true,
  watermarkOpacity: true,
  watermarkMode: true,
  plan: true,
  trialEndsAt: true,
  payoutMpAcc: true,
  payoutStripe: true,
  stripeAccountCountry: true,
  stripeTransfersStatus: true,
  stripeRequirementsStatus: true,
  stripeRequirementsDue: true,
  stripeLastPayoutError: true,
  stripeAccountUpdatedAt: true,
  isBanned: true,
  bannedReason: true,
  customStorageGb: true,
  createdAt: true,
} as const;

export function isHttpsRequest(req?: Request): boolean {
  if (!req) return process.env.COOKIE_SECURE === 'true';
  const proto = req.headers.get('x-forwarded-proto');
  if (proto) return proto.split(',')[0].trim() === 'https';
  return req.url.startsWith('https://');
}

export async function setSessionCookie(
  res: NextResponse,
  payload: SessionPayload,
  req?: Request
) {
  const token = await signSessionToken(payload);
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isHttpsRequest(req),
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(res: NextResponse, req?: Request) {
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: isHttpsRequest(req),
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export async function getSessionPayload(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function getSessionUser() {
  const payload = await getSessionPayload();
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: USER_PUBLIC_SELECT,
  });

  if (!user || user.isBanned) return null;
  return user;
}

export async function requireAdminUser() {
  const user = await getSessionUser();
  if (!user || user.role !== 'ADMIN') return null;
  return user;
}
