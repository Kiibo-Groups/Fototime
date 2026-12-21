import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.event.findUnique({
      where: { id },
      select: { id: true, photographerId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Álbum no encontrado.' }, { status: 404 });
    }

    if (existing.photographerId !== user.id) {
      return NextResponse.json({ error: 'No tienes permiso sobre este álbum.' }, { status: 403 });
    }

    const body = await req.json();
    const data: Record<string, unknown> = {};

    if (typeof body.isPublished === 'boolean') data.isPublished = body.isPublished;
    if (typeof body.title === 'string' && body.title.trim()) data.title = body.title.trim();
    if (typeof body.location === 'string' && body.location.trim()) data.location = body.location.trim();
    if (typeof body.description === 'string') data.description = body.description.trim() || null;
    if (typeof body.coverImage === 'string' && body.coverImage.trim()) {
      data.coverImage = body.coverImage.trim();
    }
    if (body.pricePerPhoto !== undefined && Number(body.pricePerPhoto) > 0) {
      data.pricePerPhoto = Number(body.pricePerPhoto);
    }
    if (body.fullAlbumPrice !== undefined && Number(body.fullAlbumPrice) > 0) {
      data.fullAlbumPrice = Number(body.fullAlbumPrice);
    }
    if (body.runnerPackPrice !== undefined) {
      data.runnerPackPrice =
        body.runnerPackPrice === null || body.runnerPackPrice === ''
          ? null
          : Number(body.runnerPackPrice) > 0
          ? Number(body.runnerPackPrice)
          : null;
    }
    if (body.runnerPackMinPhotos !== undefined && Number(body.runnerPackMinPhotos) >= 2) {
      data.runnerPackMinPhotos = Math.floor(Number(body.runnerPackMinPhotos));
    }
    if (body.galleryStatus === 'COMING_SOON' || body.galleryStatus === 'READY') {
      data.galleryStatus = body.galleryStatus;
      if (body.galleryStatus === 'READY') {
        data.galleryReadyAt = new Date();
      }
    }

    const updated = await prisma.event.update({
      where: { id },
      data,
      include: {
        _count: { select: { photos: true, orders: true } },
        alertSubscriptions: { select: { notifiedAt: true } },
      },
    });

    return NextResponse.json({
      success: true,
      event: {
        id: updated.id,
        slug: updated.slug,
        title: updated.title,
        description: updated.description,
        category: updated.category,
        date: updated.date.toISOString(),
        location: updated.location,
        coverImage: updated.coverImage,
        pricePerPhoto: Number(updated.pricePerPhoto),
        fullAlbumPrice: updated.fullAlbumPrice ? Number(updated.fullAlbumPrice) : null,
        runnerPackPrice: updated.runnerPackPrice ? Number(updated.runnerPackPrice) : null,
        runnerPackMinPhotos: updated.runnerPackMinPhotos,
        galleryStatus: updated.galleryStatus,
        galleryReadyAt: updated.galleryReadyAt ? updated.galleryReadyAt.toISOString() : null,
        pendingAlertsCount: updated.alertSubscriptions.filter((a) => !a.notifiedAt).length,
        notifiedAlertsCount: updated.alertSubscriptions.filter((a) => Boolean(a.notifiedAt)).length,
        isPublished: updated.isPublished,
        photoCount: updated._count.photos,
        ordersCount: updated._count.orders,
      },
    });
  } catch (error) {
    console.error('Error in PATCH /api/events/[id]:', error);
    return NextResponse.json({ error: 'Error al actualizar el álbum.' }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.event.findUnique({
      where: { id },
      select: { id: true, photographerId: true, _count: { select: { orders: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Álbum no encontrado.' }, { status: 404 });
    }

    if (existing.photographerId !== user.id) {
      return NextResponse.json({ error: 'No tienes permiso sobre este álbum.' }, { status: 403 });
    }

    if (existing._count.orders > 0) {
      return NextResponse.json(
        { error: 'No puedes eliminar un álbum con órdenes registradas. Puedes ocultarlo.' },
        { status: 400 }
      );
    }

    await prisma.event.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error in DELETE /api/events/[id]:', error);
    return NextResponse.json({ error: 'Error al eliminar el álbum.' }, { status: 500 });
  }
}
