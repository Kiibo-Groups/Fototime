import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import bcrypt from 'bcryptjs';
import { setSessionCookie, USER_PUBLIC_SELECT } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, email, password, role = 'PHOTOGRAPHER', username, phone } = body;

    if (!email || !password || !name) {
      return NextResponse.json(
        { error: 'Por favor completa todos los campos requeridos.' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'La contraseña debe tener al menos 6 caracteres.' },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();

    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'Ya existe una cuenta registrada con este correo electrónico.' },
        { status: 400 }
      );
    }

    const userRole = role === 'CUSTOMER' ? 'CUSTOMER' : 'PHOTOGRAPHER';
    const baseUsername = (username?.trim() || cleanEmail.split('@')[0])
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'user';

    const existingUsername = await prisma.user.findUnique({
      where: { username: baseUsername },
      select: { id: true },
    });

    const finalUsername = existingUsername
      ? `${baseUsername}-${Math.floor(1000 + Math.random() * 9000)}`
      : baseUsername;

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: cleanEmail,
        passwordHash,
        role: userRole,
        username: finalUsername,
        phone: phone?.trim() || null,
        avatarUrl:
          'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80',
      },
      select: USER_PUBLIC_SELECT,
    });

    const response = NextResponse.json({
      success: true,
      message: 'Cuenta creada con éxito en Fototime México.',
      user,
    });

    await setSessionCookie(
      response,
      {
        userId: user.id,
        email: user.email,
        role: user.role,
      },
      req
    );

    return response;
  } catch (error: unknown) {
    console.error('Error in /api/auth/register:', error);
    const message = error instanceof Error ? error.message : 'Error interno del servidor al crear la cuenta.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
