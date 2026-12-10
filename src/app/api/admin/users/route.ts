import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdminUser } from '@/lib/auth';

export async function GET() {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return NextResponse.json({ error: 'Acceso denegado.' }, { status: 403 });
    }

    const users = await prisma.user.findMany({
      where: { role: { not: 'ADMIN' } },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        username: true,
        role: true,
        plan: true,
        isBanned: true,
        bannedReason: true,
        customStorageGb: true,
        clabe: true,
        payoutMpAcc: true,
        trialEndsAt: true,
        createdAt: true,
        _count: {
          select: {
            events: true,
            coupons: true,
          },
        },
      },
    });

    return NextResponse.json({
      users: users.map((u) => ({
        ...u,
        trialEndsAt: u.trialEndsAt ? u.trialEndsAt.toISOString() : null,
        createdAt: u.createdAt.toISOString(),
        eventsCount: u._count.events,
        couponsCount: u._count.coupons,
      })),
    });
  } catch (error) {
    console.error('Error in GET /api/admin/users:', error);
    return NextResponse.json({ error: 'Error al listar usuarios.' }, { status: 500 });
  }
}
