import { NextResponse } from 'next/server';
import crypto from 'crypto';
import sharp from 'sharp';
import { prisma } from '@/lib/db';
import { getSessionUser, USER_PUBLIC_SELECT } from '@/lib/auth';
import { deleteStorageObject, uploadPublicPreview } from '@/lib/storage';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_AVATAR_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Selecciona una imagen válida.' }, { status: 400 });
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: 'Formato no soportado. Usa JPG, PNG o WEBP.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_AVATAR_BYTES) {
      return NextResponse.json(
        { error: 'La imagen de perfil no debe superar 10 MB.' },
        { status: 400 }
      );
    }

    const inputBuffer = Buffer.from(await file.arrayBuffer());

    // Resize and crop to square 400x400 WebP for crisp, fast avatar loading
    const avatarBuffer = await sharp(inputBuffer)
      .rotate()
      .resize(400, 400, { fit: 'cover', position: 'attention' })
      .webp({ quality: 85 })
      .toBuffer();

    const key = `avatars/${user.id}/${crypto.randomUUID()}.webp`;
    const avatarUrl = await uploadPublicPreview(key, avatarBuffer, 'image/webp');

    const previousAvatar = user.avatarUrl;

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { avatarUrl },
      select: USER_PUBLIC_SELECT,
    });

    // Clean up previous Space avatar if it was hosted in our Spaces avatars folder
    if (previousAvatar && previousAvatar.includes('/avatars/')) {
      await deleteStorageObject(previousAvatar).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      avatarUrl,
      user: updatedUser,
    });
  } catch (error) {
    console.error('Error in POST /api/profile/avatar:', error);
    return NextResponse.json(
      { error: 'Error al subir la foto de perfil.' },
      { status: 500 }
    );
  }
}
