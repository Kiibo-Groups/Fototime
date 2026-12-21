import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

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

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const limitParam = Number(searchParams.get('limit'));
    const take = limitParam > 0 && limitParam <= 50 ? limitParam : 50;

    const events = await prisma.event.findMany({
      where: { isPublished: true },
      orderBy: { date: 'desc' },
      take,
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
          },
        },
        _count: {
          select: { photos: true },
        },
      },
    });

    const formatted = events.map((ev) => ({
      id: ev.id,
      slug: ev.slug,
      title: ev.title,
      description: ev.description || '',
      category: ev.category,
      date: ev.date.toISOString().split('T')[0],
      location: ev.location,
      coverImage: ev.coverImage || DEFAULT_COVERS[ev.category] || DEFAULT_COVERS.OTHER,
      photographer: {
        id: ev.photographer.id,
        name: ev.photographer.name,
        username: ev.photographer.username || 'fotografo',
        avatar: ev.photographer.avatarUrl || DEFAULT_AVATAR,
        bio: ev.photographer.bio || '',
        instagram: ev.photographer.instagram || undefined,
        website: ev.photographer.website || undefined,
        rating: 4.9,
        totalSales: 0,
      },
      photoCount: ev._count.photos,
      pricePerPhoto: Number(ev.pricePerPhoto),
      fullAlbumPrice: ev.fullAlbumPrice
        ? Number(ev.fullAlbumPrice)
        : Math.round(Number(ev.pricePerPhoto) * 5),
      runnerPackPrice: ev.runnerPackPrice
        ? Number(ev.runnerPackPrice)
        : ev.fullAlbumPrice
        ? Number(ev.fullAlbumPrice)
        : Math.round(Number(ev.pricePerPhoto) * 4),
      runnerPackMinPhotos: ev.runnerPackMinPhotos,
      galleryStatus: ev.galleryStatus,
      fullAlbumDiscountPercent: ev.fullAlbumDiscountPct,
      tags: [ev.category.toLowerCase(), ev.location.toLowerCase()],
    }));

    return NextResponse.json({ events: formatted });
  } catch (error) {
    console.error('Error in GET /api/public/events:', error);
    return NextResponse.json({ error: 'Error al cargar eventos públicos.' }, { status: 500 });
  }
}
