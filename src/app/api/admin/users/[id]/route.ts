import { NextResponse } from 'next/server';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { requireAdminUser } from '@/lib/auth';
import { PlanTier, Role } from '@prisma/client';

const VALID_ROLES = new Set<string>(['PHOTOGRAPHER', 'CUSTOMER', 'ADMIN']);
const VALID_PLANS = new Set<string>(['STARTER', 'PRO', 'AGENCY']);

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return NextResponse.json({ error: 'Acceso denegado.' }, { status: 403 });
    }

    const { id } = await context.params;
    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, role: true },
    });

    if (!target) {
      return NextResponse.json({ error: 'Usuario no encontrado.' }, { status: 404 });
    }

    if (target.role === 'ADMIN') {
      return NextResponse.json(
        { error: 'Las cuentas SuperAdmin están protegidas y no pueden editarse o banearse aquí.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const data: Record<string, unknown> = {};
    let tempPassword: string | null = null;

    if (typeof body.name === 'string' && body.name.trim()) {
      data.name = body.name.trim();
    }

    if (typeof body.role === 'string' && VALID_ROLES.has(body.role)) {
      if (target.id === admin.id && body.role !== 'ADMIN') {
        return NextResponse.json(
          { error: 'No puedes quitarte tu propio rol SuperAdmin.' },
          { status: 400 }
        );
      }
      data.role = body.role as Role;
    }

    if (typeof body.plan === 'string' && VALID_PLANS.has(body.plan)) {
      data.plan = body.plan as PlanTier;
    }

    if (body.customStorageGb !== undefined) {
      if (body.customStorageGb === null || body.customStorageGb === '') {
        data.customStorageGb = null;
      } else {
        const gb = Number(body.customStorageGb);
        if (!Number.isNaN(gb) && gb >= 1 && gb <= 10000) {
          data.customStorageGb = Math.round(gb);
        }
      }
    }

    if (typeof body.isBanned === 'boolean') {
      if (target.id === admin.id && body.isBanned) {
        return NextResponse.json(
          { error: 'No puedes banear tu propia cuenta SuperAdmin.' },
          { status: 400 }
        );
      }
      data.isBanned = body.isBanned;
      data.bannedReason = body.isBanned
        ? (typeof body.bannedReason === 'string' && body.bannedReason.trim()) ||
          'Suspendido por administración'
        : null;
    }

    if (body.generateTempPassword === true) {
      // Generate a 12-character temporary password
      tempPassword = `FT-${crypto.randomBytes(5).toString('hex')}`;
      data.passwordHash = await bcrypt.hash(tempPassword, 10);
    }

    const updated = await prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        username: true,
        role: true,
        plan: true,
        isBanned: true,
        bannedReason: true,
        customStorageGb: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      user: updated,
      ...(tempPassword ? { tempPassword } : {}),
    });
  } catch (error) {
    console.error('Error in PATCH /api/admin/users/[id]:', error);
    return NextResponse.json({ error: 'Error al actualizar usuario.' }, { status: 500 });
  }
}
