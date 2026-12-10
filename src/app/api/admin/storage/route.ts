import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdminUser } from '@/lib/auth';
import { getPrefixStorageStats } from '@/lib/storage';

const PLAN_DEFAULT_GB: Record<string, number> = {
  STARTER: 5,
  PRO: 100,
  AGENCY: 500,
};

export async function GET() {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return NextResponse.json({ error: 'Acceso denegado.' }, { status: 403 });
    }

    const [globalOriginals, globalPreviews, globalAvatars, photographers] = await Promise.all([
      getPrefixStorageStats('originals/').catch(() => ({ count: 0, bytes: 0 })),
      getPrefixStorageStats('previews/').catch(() => ({ count: 0, bytes: 0 })),
      getPrefixStorageStats('avatars/').catch(() => ({ count: 0, bytes: 0 })),
      prisma.user.findMany({
        where: { role: 'PHOTOGRAPHER' },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          email: true,
          username: true,
          plan: true,
          customStorageGb: true,
          events: {
            select: {
              id: true,
              _count: { select: { photos: true } },
            },
          },
        },
      }),
    ]);

    const perUser = await Promise.all(
      photographers.map(async (u) => {
        let origBytes = 0;
        let prevBytes = 0;
        let photosCount = 0;

        for (const ev of u.events) {
          photosCount += ev._count.photos;
          const [o, p] = await Promise.all([
            getPrefixStorageStats(`originals/${ev.id}/`).catch(() => ({ count: 0, bytes: 0 })),
            getPrefixStorageStats(`previews/${ev.id}/`).catch(() => ({ count: 0, bytes: 0 })),
          ]);
          origBytes += o.bytes;
          prevBytes += p.bytes;
        }

        const totalBytes = origBytes + prevBytes;
        const limitGb = u.customStorageGb || PLAN_DEFAULT_GB[u.plan] || 5;
        const limitBytes = limitGb * 1024 * 1024 * 1024;
        const usagePercent = Math.min(100, Number(((totalBytes / limitBytes) * 100).toFixed(2)));

        return {
          id: u.id,
          name: u.name,
          email: u.email,
          username: u.username,
          plan: u.plan,
          customStorageGb: u.customStorageGb,
          limitGb,
          eventsCount: u.events.length,
          photosCount,
          originalsBytes: origBytes,
          previewsBytes: prevBytes,
          totalBytes,
          usagePercent,
        };
      })
    );

    perUser.sort((a, b) => b.totalBytes - a.totalBytes);

    return NextResponse.json({
      global: {
        originalsCount: globalOriginals.count,
        originalsBytes: globalOriginals.bytes,
        previewsCount: globalPreviews.count,
        previewsBytes: globalPreviews.bytes,
        avatarsCount: globalAvatars.count,
        avatarsBytes: globalAvatars.bytes,
        totalBytes: globalOriginals.bytes + globalPreviews.bytes + globalAvatars.bytes,
      },
      users: perUser,
    });
  } catch (error) {
    console.error('Error in GET /api/admin/storage:', error);
    return NextResponse.json({ error: 'Error al escanear almacenamiento.' }, { status: 500 });
  }
}
