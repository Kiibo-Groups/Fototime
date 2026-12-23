import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdminUser } from '@/lib/auth';
import { OrderStatus } from '@prisma/client';

const VALID_STATUSES = new Set<string>(['PENDING', 'PAID', 'FAILED', 'REFUNDED', 'DISPUTED']);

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
    const body = await req.json();
    if (typeof body.status !== 'string' || !VALID_STATUSES.has(body.status)) {
      return NextResponse.json({ error: 'Estado de orden inválido.' }, { status: 400 });
    }

    const updated = await prisma.order.update({
      where: { id },
      data: { status: body.status as OrderStatus },
      select: { id: true, status: true },
    });

    return NextResponse.json({ success: true, order: updated });
  } catch (error) {
    console.error('Error in PATCH /api/admin/orders/[id]:', error);
    return NextResponse.json({ error: 'Error al actualizar orden.' }, { status: 500 });
  }
}
