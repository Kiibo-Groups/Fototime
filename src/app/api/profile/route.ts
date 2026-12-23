import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser, USER_PUBLIC_SELECT } from '@/lib/auth';

export async function PATCH(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const body = await req.json();
    const {
      name,
      username,
      phone,
      bio,
      instagram,
      website,
      clabe,
      watermarkText,
      watermarkOpacity,
      watermarkMode,
      payoutMpAcc,
      payoutStripe,
      activateTrial,
    } = body;

    const data: Record<string, unknown> = {};

    if (typeof name === 'string' && name.trim()) {
      data.name = name.trim();
    }

    if (typeof username === 'string' && username.trim()) {
      const cleanUsername = username
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');

      if (!cleanUsername || cleanUsername.length < 3) {
        return NextResponse.json(
          { error: 'El usuario de vitrina debe tener al menos 3 caracteres válidos.' },
          { status: 400 }
        );
      }

      if (cleanUsername !== user.username) {
        const existing = await prisma.user.findUnique({
          where: { username: cleanUsername },
          select: { id: true },
        });
        if (existing && existing.id !== user.id) {
          return NextResponse.json(
            { error: 'Ese usuario de vitrina ya está en uso por otro fotógrafo.' },
            { status: 400 }
          );
        }
      }
      data.username = cleanUsername;
    }

    if (typeof phone === 'string') data.phone = phone.trim() || null;
    if (typeof bio === 'string') data.bio = bio.trim() || null;
    if (typeof instagram === 'string') data.instagram = instagram.trim() || null;
    if (typeof website === 'string') data.website = website.trim() || null;

    if (typeof clabe === 'string') {
      const cleanClabe = clabe.replace(/\s+/g, '').trim();
      if (cleanClabe && !/^\d{18}$/.test(cleanClabe)) {
        return NextResponse.json(
          { error: 'La CLABE interbancaria debe tener exactamente 18 dígitos.' },
          { status: 400 }
        );
      }
      data.clabe = cleanClabe || null;
    }

    if (typeof watermarkText === 'string') {
      data.watermarkText = watermarkText.trim() || 'FOTOTIME • PREVIEW';
    }

    if (typeof watermarkOpacity === 'number' && !Number.isNaN(watermarkOpacity)) {
      data.watermarkOpacity = Math.min(85, Math.max(10, Math.round(watermarkOpacity)));
    }

    if (watermarkMode === 'ANTI_AI_SCAN' || watermarkMode === 'CLASSIC') {
      data.watermarkMode = watermarkMode;
    }

    if (typeof payoutMpAcc === 'string') {
      data.payoutMpAcc = payoutMpAcc.trim() || null;
    }

    if (typeof payoutStripe === 'string') {
      data.payoutStripe = payoutStripe.trim() || null;
    }

    if (activateTrial === true && !user.trialEndsAt) {
      const ends = new Date();
      ends.setDate(ends.getDate() + 7);
      data.trialEndsAt = ends;
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data,
      select: USER_PUBLIC_SELECT,
    });

    return NextResponse.json({
      success: true,
      user: updatedUser,
    });
  } catch (error) {
    console.error('Error in PATCH /api/profile:', error);
    return NextResponse.json(
      { error: 'Error al guardar los cambios del perfil.' },
      { status: 500 }
    );
  }
}
