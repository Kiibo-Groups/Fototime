import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import bcrypt from 'bcryptjs';
import { setSessionCookie, USER_PUBLIC_SELECT } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Por favor ingresa tu correo y contraseña.' },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();

    const userRecord = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: {
        ...USER_PUBLIC_SELECT,
        passwordHash: true,
      },
    });

    if (!userRecord || !userRecord.passwordHash) {
      return NextResponse.json(
        { error: 'Credenciales inválidas. Verifica tu correo y contraseña.' },
        { status: 401 }
      );
    }

    const isValid = await bcrypt.compare(password, userRecord.passwordHash);
    if (!isValid) {
      return NextResponse.json(
        { error: 'Credenciales inválidas. Verifica tu correo y contraseña.' },
        { status: 401 }
      );
    }

    if (userRecord.isBanned) {
      return NextResponse.json(
        {
          error: userRecord.bannedReason
            ? `Tu cuenta ha sido suspendida. Motivo: ${userRecord.bannedReason}`
            : 'Tu cuenta ha sido suspendida por el administrador.',
        },
        { status: 403 }
      );
    }

    const { passwordHash: _, ...publicUser } = userRecord;

    const response = NextResponse.json({
      success: true,
      user: publicUser,
    });

    await setSessionCookie(
      response,
      {
        userId: publicUser.id,
        email: publicUser.email,
        role: publicUser.role,
      },
      req
    );

    return response;
  } catch (error) {
    console.error('Error in /api/auth/login:', error);
    return NextResponse.json(
      { error: 'Error del servidor al intentar iniciar sesión.' },
      { status: 500 }
    );
  }
}
