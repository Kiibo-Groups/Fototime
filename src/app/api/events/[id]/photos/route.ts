import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { processPhotoBuffer } from '@/lib/image-processor';
import { uploadPrivateOriginal, uploadPublicPreview } from '@/lib/storage';

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

function extractDorsalFromFilename(filename: string): string | null {
  // Matches patterns like dorsal-104.jpg, bib_2045.jpg, #342.jpg
  const match = filename.match(/(?:dorsal|bib|#)[-_ ]?(\d{1,6})/i);
  return match ? match[1] : null;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const { id: eventId } = await context.params;
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, photographerId: true },
    });

    if (!event) {
      return NextResponse.json({ error: 'Álbum no encontrado.' }, { status: 404 });
    }
    if (event.photographerId !== user.id) {
      return NextResponse.json({ error: 'No tienes permiso sobre este álbum.' }, { status: 403 });
    }

    const photos = await prisma.photo.findMany({
      where: { eventId },
      orderBy: { createdAt: 'desc' },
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
      photos: photos.map((p) => ({
        ...p,
        price: p.price ? Number(p.price) : null,
        capturedAt: p.capturedAt ? p.capturedAt.toISOString() : null,
        createdAt: p.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error('Error in GET /api/events/[id]/photos:', error);
    return NextResponse.json({ error: 'Error al cargar las fotos del álbum.' }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const { id: eventId } = await context.params;
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, photographerId: true, pricePerPhoto: true, coverImage: true },
    });

    if (!event) {
      return NextResponse.json({ error: 'Álbum no encontrado.' }, { status: 404 });
    }
    if (event.photographerId !== user.id) {
      return NextResponse.json({ error: 'No tienes permiso sobre este álbum.' }, { status: 403 });
    }

    const formData = await req.formData();
    const file = formData.get('file');
    const explicitDorsal = formData.get('dorsal');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Archivo de imagen requerido.' }, { status: 400 });
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: 'Formato no soportado. Sube imágenes JPG, PNG o WEBP.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: 'El archivo excede el límite de 25 MB.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const inputBuffer = Buffer.from(arrayBuffer);

    // Process watermarked WebP preview + EXIF extraction
    const processed = await processPhotoBuffer(
      inputBuffer,
      user.watermarkText || 'FOTOTIME • PREVIEW',
      typeof user.watermarkOpacity === 'number' ? user.watermarkOpacity : 35
    );

    const photoId = crypto.randomUUID();
    const originalKey = `originals/${event.id}/${photoId}.${ext}`;
    const previewKey = `previews/${event.id}/${photoId}.webp`;

    // Upload private encrypted original & public watermarked preview in parallel
    const [storedOriginalKey, previewUrl] = await Promise.all([
      uploadPrivateOriginal(originalKey, inputBuffer, file.type),
      uploadPublicPreview(previewKey, processed.previewBuffer, 'image/webp'),
    ]);

    const dorsalValue =
      typeof explicitDorsal === 'string' && explicitDorsal.trim()
        ? explicitDorsal.trim()
        : extractDorsalFromFilename(file.name);

    const createdPhoto = await prisma.photo.create({
      data: {
        id: photoId,
        eventId: event.id,
        originalUrl: storedOriginalKey,
        previewUrl,
        thumbnailUrl: previewUrl,
        dorsal: dorsalValue,
        capturedAt: processed.capturedAt,
        width: processed.width,
        height: processed.height,
        price: event.pricePerPhoto,
      },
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

    // Replace generic/empty album cover with the first real uploaded photo
    const hasGenericCover =
      !event.coverImage || event.coverImage.startsWith('https://images.unsplash.com/');
    if (hasGenericCover) {
      await prisma.event.update({
        where: { id: event.id },
        data: { coverImage: previewUrl },
      });
    }

    return NextResponse.json(
      {
        success: true,
        photo: {
          ...createdPhoto,
          price: createdPhoto.price ? Number(createdPhoto.price) : null,
          capturedAt: createdPhoto.capturedAt ? createdPhoto.capturedAt.toISOString() : null,
          createdAt: createdPhoto.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error('Error in POST /api/events/[id]/photos:', error);
    const message = error instanceof Error ? error.message : 'Error al subir la fotografía.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
