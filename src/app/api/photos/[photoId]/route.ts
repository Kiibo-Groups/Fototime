import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { deleteStorageObject } from '@/lib/storage';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ photoId: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const { photoId } = await context.params;
    const photo = await prisma.photo.findUnique({
      where: { id: photoId },
      include: { event: { select: { photographerId: true } } },
    });

    if (!photo) {
      return NextResponse.json({ error: 'Foto no encontrada.' }, { status: 404 });
    }
    if (photo.event.photographerId !== user.id) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 403 });
    }

    const body = await req.json();
    const data: Record<string, unknown> = {};

    if (body.dorsal !== undefined) {
      data.dorsal = typeof body.dorsal === 'string' && body.dorsal.trim()
        ? body.dorsal.trim()
        : null;
    }
    if (body.price !== undefined && Number(body.price) > 0) {
      data.price = Number(body.price);
    }

    const updated = await prisma.photo.update({
      where: { id: photoId },
      data,
      select: {
        id: true,
        previewUrl: true,
        dorsal: true,
        capturedAt: true,
        width: true,
        height: true,
        price: true,
        downloads: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      photo: {
        ...updated,
        price: updated.price ? Number(updated.price) : null,
        capturedAt: updated.capturedAt ? updated.capturedAt.toISOString() : null,
        createdAt: updated.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error('Error in PATCH /api/photos/[photoId]:', error);
    return NextResponse.json({ error: 'Error al actualizar la foto.' }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ photoId: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const { photoId } = await context.params;
    const photo = await prisma.photo.findUnique({
      where: { id: photoId },
      include: {
        event: { select: { id: true, photographerId: true, coverImage: true } },
        _count: { select: { orderItems: true } },
      },
    });

    if (!photo) {
      return NextResponse.json({ error: 'Foto no encontrada.' }, { status: 404 });
    }
    if (photo.event.photographerId !== user.id) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 403 });
    }
    if (photo._count.orderItems > 0) {
      return NextResponse.json(
        { error: 'No se puede eliminar una foto que ya forma parte de una orden.' },
        { status: 400 }
      );
    }

    await prisma.photo.delete({ where: { id: photoId } });

    // If this photo was the album cover, fallback to another photo or null
    if (photo.event.coverImage === photo.previewUrl) {
      const nextPhoto = await prisma.photo.findFirst({
        where: { eventId: photo.event.id },
        orderBy: { createdAt: 'asc' },
        select: { previewUrl: true },
      });
      await prisma.event.update({
        where: { id: photo.event.id },
        data: { coverImage: nextPhoto ? nextPhoto.previewUrl : null },
      });
    }

    // Clean up DigitalOcean Spaces objects in background
    await Promise.allSettled([
      deleteStorageObject(photo.originalUrl),
      deleteStorageObject(photo.previewUrl),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error in DELETE /api/photos/[photoId]:', error);
    return NextResponse.json({ error: 'Error al eliminar la foto.' }, { status: 500 });
  }
}
