import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const body = await req.json();
    const currentPassword =
      typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword =
      typeof body.newPassword === 'string' ? body.newPassword : '';
    const confirmPassword =
      typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

    if (!currentPassword || !newPassword || !confirmPassword) {
      return NextResponse.json(
        { error: 'Completa tu contraseña actual y la nueva contraseña.' },
        { status: 400 }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: 'La nueva contraseña debe tener al menos 8 caracteres.' },
        { status: 400 }
      );
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { error: 'La confirmación no coincide con la nueva contraseña.' },
        { status: 400 }
      );
    }

    if (newPassword === currentPassword) {
      return NextResponse.json(
        { error: 'La nueva contraseña debe ser diferente a la actual.' },
        { status: 400 }
      );
    }

    const userRecord = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: { id: true, passwordHash: true },
    });

    if (!userRecord || !userRecord.passwordHash) {
      return NextResponse.json(
        { error: 'Tu cuenta no tiene una contraseña local configurada.' },
        { status: 400 }
      );
    }

    const isCurrentValid = await bcrypt.compare(currentPassword, userRecord.passwordHash);
    if (!isCurrentValid) {
      return NextResponse.json(
        { error: 'La contraseña actual es incorrecta.' },
        { status: 400 }
      );
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: sessionUser.id },
      data: { passwordHash: newHash },
    });

    return NextResponse.json({
      success: true,
      message: '¡Tu contraseña se actualizó correctamente!',
    });
  } catch (error) {
    console.error('Error in POST /api/profile/password:', error);
    return NextResponse.json(
      { error: 'Error del servidor al actualizar la contraseña.' },
      { status: 500 }
    );
  }
}
