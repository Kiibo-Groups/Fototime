import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getWatermarkShieldConfig, getWhatsAppConfig } from '@/lib/settings';

const DEFAULT_COVERS: Record<string, string> = {
  RUNNING: 'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?w=1200&auto=format&fit=crop&q=80',
  CYCLING: 'https://images.unsplash.com/photo-1517649763962-0c623066013b?w=1200&auto=format&fit=crop&q=80',
  WEDDING: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=1200&auto=format&fit=crop&q=80',
  SPORTS: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=1200&auto=format&fit=crop&q=80',
  GRADUATION: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1200&auto=format&fit=crop&q=80',
  CORPORATE: 'https://images.unsplash.com/photo-1511578314322-379afb476865?w=1200&auto=format&fit=crop&q=80',
  OTHER: 'https://images.unsplash.com/photo-1452626038306-9aae5e071dd3?w=1200&auto=format&fit=crop&q=80',
};

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80';

function formatTimeHHMM(date: Date | null): string {
  if (!date) return '';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;

    const event = await prisma.event.findUnique({
      where: { slug },
      include: {
        photographer: {
          select: {
            id: true,
            name: true,
            username: true,
            avatarUrl: true,
            bio: true,
            instagram: true,
            website: true,
            watermarkMode: true,
            watermarkText: true,
            watermarkOpacity: true,
          },
        },
        photos: {
          orderBy: [{ capturedAt: 'asc' }, { createdAt: 'desc' }],
          select: {
            id: true,
            eventId: true,
            previewUrl: true,
            dorsal: true,
            capturedAt: true,
            width: true,
            height: true,
            price: true,
          },
        },
      },
    });

    if (!event || !event.isPublished) {
      return NextResponse.json({ error: 'Evento no encontrado.' }, { status: 404 });
    }

    const pricePerPhoto = Number(event.pricePerPhoto);
    const fullAlbumPrice = event.fullAlbumPrice
      ? Number(event.fullAlbumPrice)
      : Math.round(pricePerPhoto * 5);
    const runnerPackPrice = event.runnerPackPrice
      ? Number(event.runnerPackPrice)
      : fullAlbumPrice;
    const [waConfig, watermarkShield] = await Promise.all([
      getWhatsAppConfig(),
      getWatermarkShieldConfig(),
    ]);

    const resolvedWatermarkMode: 'ANTI_AI_SCAN' | 'CLASSIC' =
      watermarkShield.policy === 'force_all'
        ? 'ANTI_AI_SCAN'
        : watermarkShield.policy === 'disabled'
        ? 'CLASSIC'
        : event.photographer.watermarkMode === 'CLASSIC'
        ? 'CLASSIC'
        : 'ANTI_AI_SCAN';

    return NextResponse.json({
      event: {
        id: event.id,
        slug: event.slug,
        title: event.title,
        description: event.description || '',
        category: event.category,
        date: event.date.toISOString().split('T')[0],
        location: event.location,
        coverImage: event.coverImage || DEFAULT_COVERS[event.category] || DEFAULT_COVERS.OTHER,
        photographer: {
          id: event.photographer.id,
          name: event.photographer.name,
          username: event.photographer.username || 'fotografo',
          avatar: event.photographer.avatarUrl || DEFAULT_AVATAR,
          bio: event.photographer.bio || '',
          instagram: event.photographer.instagram || undefined,
          website: event.photographer.website || undefined,
          watermarkMode: resolvedWatermarkMode,
          watermarkText: event.photographer.watermarkText || 'FOTOTIME • PREVIEW',
          watermarkOpacity: event.photographer.watermarkOpacity ?? 35,
          rating: 4.9,
          totalSales: 0,
        },
        watermarkShield,
        photoCount: event.photos.length,
        pricePerPhoto,
        fullAlbumPrice,
        runnerPackPrice,
        runnerPackMinPhotos: event.runnerPackMinPhotos,
        galleryStatus: event.galleryStatus,
        whatsappAlertsEnabled: waConfig.enabled,
        fullAlbumDiscountPercent: event.fullAlbumDiscountPct,
        tags: [event.category.toLowerCase(), event.location.toLowerCase()],
      },
      // NEVER expose originalUrl in public gallery responses
      photos: event.photos.map((p) => ({
        id: p.id,
        eventId: p.eventId,
        url: p.previewUrl,
        highResUrl: '',
        dorsal: p.dorsal || undefined,
        capturedAt: formatTimeHHMM(p.capturedAt),
        price: p.price ? Number(p.price) : pricePerPhoto,
        width: p.width,
        height: p.height,
      })),
    });
  } catch (error) {
    console.error('Error in GET /api/public/events/[slug]:', error);
    return NextResponse.json({ error: 'Error al cargar la galería.' }, { status: 500 });
  }
}
