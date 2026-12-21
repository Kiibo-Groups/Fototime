import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { Category } from '@prisma/client';

const VALID_CATEGORIES = new Set<string>([
  'SPORTS',
  'RUNNING',
  'CYCLING',
  'WEDDING',
  'GRADUATION',
  'CORPORATE',
  'OTHER',
]);

const DEFAULT_COVERS: Record<string, string> = {
  RUNNING: 'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?w=1200&auto=format&fit=crop&q=80',
  CYCLING: 'https://images.unsplash.com/photo-1517649763962-0c623066013b?w=1200&auto=format&fit=crop&q=80',
  WEDDING: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=1200&auto=format&fit=crop&q=80',
  SPORTS: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=1200&auto=format&fit=crop&q=80',
  GRADUATION: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1200&auto=format&fit=crop&q=80',
  CORPORATE: 'https://images.unsplash.com/photo-1511578314322-379afb476865?w=1200&auto=format&fit=crop&q=80',
  OTHER: 'https://images.unsplash.com/photo-1452626038306-9aae5e071dd3?w=1200&auto=format&fit=crop&q=80',
};

function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const events = await prisma.event.findMany({
      where: { photographerId: user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { photos: true, orders: true },
        },
        alertSubscriptions: {
          select: { notifiedAt: true },
        },
      },
    });

    const formatted = events.map((ev) => {
      const pendingAlertsCount = ev.alertSubscriptions.filter((a) => !a.notifiedAt).length;
      const notifiedAlertsCount = ev.alertSubscriptions.filter((a) => Boolean(a.notifiedAt)).length;
      return {
        id: ev.id,
        slug: ev.slug,
        title: ev.title,
        description: ev.description,
        category: ev.category,
        date: ev.date.toISOString(),
        location: ev.location,
        coverImage: ev.coverImage || DEFAULT_COVERS[ev.category] || DEFAULT_COVERS.OTHER,
        pricePerPhoto: Number(ev.pricePerPhoto),
        fullAlbumPrice: ev.fullAlbumPrice ? Number(ev.fullAlbumPrice) : null,
        runnerPackPrice: ev.runnerPackPrice
          ? Number(ev.runnerPackPrice)
          : ev.fullAlbumPrice
          ? Number(ev.fullAlbumPrice)
          : null,
        runnerPackMinPhotos: ev.runnerPackMinPhotos,
        fullAlbumDiscountPct: ev.fullAlbumDiscountPct,
        galleryStatus: ev.galleryStatus,
        galleryReadyAt: ev.galleryReadyAt ? ev.galleryReadyAt.toISOString() : null,
        pendingAlertsCount,
        notifiedAlertsCount,
        isPublished: ev.isPublished,
        photoCount: ev._count.photos,
        ordersCount: ev._count.orders,
        createdAt: ev.createdAt.toISOString(),
      };
    });

    return NextResponse.json({ events: formatted });
  } catch (error) {
    console.error('Error in GET /api/events:', error);
    return NextResponse.json({ error: 'Error al cargar los álbumes.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const body = await req.json();
    const {
      title,
      description,
      category = 'RUNNING',
      date,
      location,
      pricePerPhoto,
      fullAlbumPrice,
      runnerPackPrice,
      runnerPackMinPhotos = 2,
      galleryStatus = 'COMING_SOON',
      coverImage,
      isPublished = true,
    } = body;

    if (!title?.trim() || !date || !location?.trim()) {
      return NextResponse.json(
        { error: 'Título, fecha y ubicación son obligatorios.' },
        { status: 400 }
      );
    }

    const parsedDate = new Date(date);
    if (Number.isNaN(parsedDate.getTime())) {
      return NextResponse.json({ error: 'La fecha del evento no es válida.' }, { status: 400 });
    }

    const parsedPrice = Number(pricePerPhoto);
    if (!parsedPrice || parsedPrice <= 0) {
      return NextResponse.json(
        { error: 'El precio por foto debe ser mayor a $0 MXN.' },
        { status: 400 }
      );
    }

    const safeCategory: Category = VALID_CATEGORIES.has(category)
      ? (category as Category)
      : 'OTHER';

    const baseSlug = slugify(title.trim()) || 'evento';
    const existingSlug = await prisma.event.findUnique({
      where: { slug: baseSlug },
      select: { id: true },
    });

    const finalSlug = existingSlug
      ? `${baseSlug}-${Math.floor(1000 + Math.random() * 9000)}`
      : baseSlug;

    const parsedAlbumPrice = fullAlbumPrice ? Number(fullAlbumPrice) : Math.round(parsedPrice * 5);
    const parsedRunnerPackPrice =
      runnerPackPrice !== undefined && runnerPackPrice !== '' && Number(runnerPackPrice) > 0
        ? Number(runnerPackPrice)
        : parsedAlbumPrice > 0
        ? parsedAlbumPrice
        : Math.round(parsedPrice * 4);
    const parsedMinPhotos =
      Number(runnerPackMinPhotos) >= 2 && Number(runnerPackMinPhotos) <= 20
        ? Math.floor(Number(runnerPackMinPhotos))
        : 2;
    const safeGalleryStatus = galleryStatus === 'READY' ? 'READY' : 'COMING_SOON';

    const created = await prisma.event.create({
      data: {
        slug: finalSlug,
        title: title.trim(),
        description: description?.trim() || null,
        category: safeCategory,
        date: parsedDate,
        location: location.trim(),
        coverImage: coverImage?.trim() || null,
        pricePerPhoto: parsedPrice,
        fullAlbumPrice: parsedAlbumPrice > 0 ? parsedAlbumPrice : null,
        runnerPackPrice: parsedRunnerPackPrice > 0 ? parsedRunnerPackPrice : null,
        runnerPackMinPhotos: parsedMinPhotos,
        galleryStatus: safeGalleryStatus,
        galleryReadyAt: safeGalleryStatus === 'READY' ? new Date() : null,
        isPublished: Boolean(isPublished),
        photographerId: user.id,
      },
      include: {
        _count: {
          select: { photos: true, orders: true },
        },
      },
    });

    return NextResponse.json(
      {
        success: true,
        event: {
          id: created.id,
          slug: created.slug,
          title: created.title,
          description: created.description,
          category: created.category,
          date: created.date.toISOString(),
          location: created.location,
          coverImage: created.coverImage || DEFAULT_COVERS[created.category] || DEFAULT_COVERS.OTHER,
          pricePerPhoto: Number(created.pricePerPhoto),
          fullAlbumPrice: created.fullAlbumPrice ? Number(created.fullAlbumPrice) : null,
          runnerPackPrice: created.runnerPackPrice ? Number(created.runnerPackPrice) : null,
          runnerPackMinPhotos: created.runnerPackMinPhotos,
          fullAlbumDiscountPct: created.fullAlbumDiscountPct,
          galleryStatus: created.galleryStatus,
          galleryReadyAt: created.galleryReadyAt ? created.galleryReadyAt.toISOString() : null,
          pendingAlertsCount: 0,
          notifiedAlertsCount: 0,
          isPublished: created.isPublished,
          photoCount: created._count.photos,
          ordersCount: created._count.orders,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error in POST /api/events:', error);
    return NextResponse.json({ error: 'Error al crear el álbum.' }, { status: 500 });
  }
}
