import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { getPrefixStorageStats } from '@/lib/storage';

const PLAN_LIMITS_GB: Record<string, { storageGb: number; maxEvents: number | null; maxPhotosLabel: string }> = {
  STARTER: { storageGb: 5, maxEvents: 3, maxPhotosLabel: '1,500 por evento (50 en prueba Free)' },
  PRO: { storageGb: 100, maxEvents: null, maxPhotosLabel: 'Ilimitadas hasta 100 GB' },
  AGENCY: { storageGb: 500, maxEvents: null, maxPhotosLabel: 'Ilimitadas hasta 500 GB' },
};

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const events = await prisma.event.findMany({
      where: { photographerId: user.id },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        slug: true,
        title: true,
        category: true,
        isPublished: true,
        _count: { select: { photos: true } },
      },
    });

    const albumBreakdown = await Promise.all(
      events.map(async (ev) => {
        const [origStats, prevStats] = await Promise.all([
          getPrefixStorageStats(`originals/${ev.id}/`).catch(() => ({ count: 0, bytes: 0 })),
          getPrefixStorageStats(`previews/${ev.id}/`).catch(() => ({ count: 0, bytes: 0 })),
        ]);
        return {
          id: ev.id,
          slug: ev.slug,
          title: ev.title,
          category: ev.category,
          isPublished: ev.isPublished,
          photosCount: ev._count.photos,
          originalsBytes: origStats.bytes,
          previewsBytes: prevStats.bytes,
          totalBytes: origStats.bytes + prevStats.bytes,
        };
      })
    );

    const originalsBytes = albumBreakdown.reduce((acc, a) => acc + a.originalsBytes, 0);
    const previewsBytes = albumBreakdown.reduce((acc, a) => acc + a.previewsBytes, 0);
    const usedBytes = originalsBytes + previewsBytes;
    const totalPhotos = albumBreakdown.reduce((acc, a) => acc + a.photosCount, 0);

    const planKey = user.plan || 'STARTER';
    const limits = PLAN_LIMITS_GB[planKey] || PLAN_LIMITS_GB.STARTER;
    const limitBytes = limits.storageGb * 1024 * 1024 * 1024;
    const remainingBytes = Math.max(0, limitBytes - usedBytes);
    const usagePercent = Math.min(100, Number(((usedBytes / limitBytes) * 100).toFixed(2)));

    return NextResponse.json({
      plan: planKey,
      storageGbLimit: limits.storageGb,
      maxEvents: limits.maxEvents,
      maxPhotosLabel: limits.maxPhotosLabel,
      limitBytes,
      usedBytes,
      originalsBytes,
      previewsBytes,
      remainingBytes,
      usagePercent,
      albumsCount: events.length,
      totalPhotos,
      albums: albumBreakdown,
    });
  } catch (error) {
    console.error('Error in GET /api/dashboard/storage:', error);
    return NextResponse.json(
      { error: 'Error al consultar el almacenamiento en DigitalOcean Spaces.' },
      { status: 500 }
    );
  }
}
