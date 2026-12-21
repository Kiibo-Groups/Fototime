import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { dispatchEventReadyAlerts, getPublicBaseUrl } from '@/lib/notifications';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const { id } = await context.params;
    const event = await prisma.event.findUnique({
      where: { id },
      include: {
        _count: { select: { photos: true } },
      },
    });

    if (!event) {
      return NextResponse.json({ error: 'Álbum no encontrado.' }, { status: 404 });
    }

    if (event.photographerId !== user.id && user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'No tienes permiso sobre este álbum.' }, { status: 403 });
    }

    if (event._count.photos === 0) {
      return NextResponse.json(
        { error: 'Sube al menos una foto antes de marcar la galería como lista y enviar avisos.' },
        { status: 400 }
      );
    }

    // Mark gallery ready & published
    const updatedEvent = await prisma.event.update({
      where: { id: event.id },
      data: {
        isPublished: true,
        galleryStatus: 'READY',
        galleryReadyAt: event.galleryReadyAt || new Date(),
      },
      select: {
        id: true,
        galleryStatus: true,
        galleryReadyAt: true,
        isPublished: true,
      },
    });

    const baseUrl = getPublicBaseUrl(req);
    const dispatch = await dispatchEventReadyAlerts({
      eventId: event.id,
      baseUrl,
    });

    const [pendingAlertsCount, notifiedAlertsCount] = await Promise.all([
      prisma.photoAlertSubscription.count({ where: { eventId: event.id, notifiedAt: null } }),
      prisma.photoAlertSubscription.count({ where: { eventId: event.id, notifiedAt: { not: null } } }),
    ]);

    return NextResponse.json({
      success: true,
      event: {
        id: updatedEvent.id,
        isPublished: updatedEvent.isPublished,
        galleryStatus: updatedEvent.galleryStatus,
        galleryReadyAt: updatedEvent.galleryReadyAt?.toISOString() || null,
        pendingAlertsCount,
        notifiedAlertsCount,
      },
      dispatch,
    });
  } catch (error) {
    console.error('Error in POST /api/events/[id]/notify-ready:', error);
    return NextResponse.json(
      { error: 'Error al marcar galería lista y enviar avisos.' },
      { status: 500 }
    );
  }
}
