import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSignedDownloadUrl } from '@/lib/storage';

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string; photoId: string }> }
) {
  try {
    const { token, photoId } = await context.params;

    const order = await prisma.order.findUnique({
      where: { downloadToken: token },
      include: {
        items: {
          where: { photoId },
          include: {
            photo: {
              select: {
                id: true,
                originalUrl: true,
                dorsal: true,
              },
            },
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Token de descarga no válido.' }, { status: 404 });
    }

    if (order.status !== 'PAID') {
      return NextResponse.json(
        { error: 'El pago de esta orden aún no ha sido confirmado.' },
        { status: 403 }
      );
    }

    const orderItem = order.items[0];
    if (!orderItem) {
      return NextResponse.json(
        { error: 'Esta fotografía no pertenece a tu orden.' },
        { status: 404 }
      );
    }

    const photo = orderItem.photo;

    // Increment download counter
    await prisma.photo.update({
      where: { id: photo.id },
      data: { downloads: { increment: 1 } },
    });

    // If originalUrl is a DigitalOcean Spaces key (not a full external URL), sign it
    if (!photo.originalUrl.startsWith('http://') && !photo.originalUrl.startsWith('https://')) {
      const ext = photo.originalUrl.split('.').pop() || 'jpg';
      const filename = photo.dorsal
        ? `fototime-dorsal-${photo.dorsal}.${ext}`
        : `fototime-${photo.id.slice(0, 8)}.${ext}`;

      const signedUrl = await getSignedDownloadUrl(photo.originalUrl, filename, 300);
      return NextResponse.redirect(signedUrl);
    }

    return NextResponse.redirect(photo.originalUrl);
  } catch (error) {
    console.error('Error in GET /api/download/[token]/[photoId]:', error);
    return NextResponse.json({ error: 'Error al generar descarga.' }, { status: 500 });
  }
}
