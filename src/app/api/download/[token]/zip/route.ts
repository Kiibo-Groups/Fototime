import { NextResponse } from 'next/server';
import JSZip from 'jszip';
import { prisma } from '@/lib/db';
import { getPrivateObjectBuffer } from '@/lib/storage';

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;

    const order = await prisma.order.findUnique({
      where: { downloadToken: token },
      include: {
        event: {
          select: { slug: true, title: true },
        },
        items: {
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

    if (order.items.length === 0) {
      return NextResponse.json({ error: 'La orden no contiene fotografías.' }, { status: 400 });
    }

    const zip = new JSZip();
    const photoIds: string[] = [];

    for (let i = 0; i < order.items.length; i++) {
      const photo = order.items[i].photo;
      photoIds.push(photo.id);

      let fileBuffer: Buffer;
      let ext = 'jpg';

      if (photo.originalUrl.startsWith('http://') || photo.originalUrl.startsWith('https://')) {
        const res = await fetch(photo.originalUrl);
        if (!res.ok) continue;
        fileBuffer = Buffer.from(await res.arrayBuffer());
      } else {
        ext = photo.originalUrl.split('.').pop() || 'jpg';
        fileBuffer = await getPrivateObjectBuffer(photo.originalUrl);
      }

      const filename = photo.dorsal
        ? `fototime-dorsal-${photo.dorsal}-${i + 1}.${ext}`
        : `fototime-foto-${i + 1}.${ext}`;

      zip.file(filename, fileBuffer);
    }

    await prisma.photo.updateMany({
      where: { id: { in: photoIds } },
      data: { downloads: { increment: 1 } },
    });

    const zipArrayBuffer = await zip.generateAsync({
      type: 'uint8array',
      compression: 'DEFLATE',
      compressionOptions: { level: 3 },
    });

    const safeSlug = (order.event.slug || 'fototime').replace(/[^a-z0-9-_]/gi, '-');

    return new NextResponse(Buffer.from(zipArrayBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="fototime-${safeSlug}.zip"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Error in GET /api/download/[token]/zip:', error);
    return NextResponse.json({ error: 'Error al generar archivo ZIP.' }, { status: 500 });
  }
}
