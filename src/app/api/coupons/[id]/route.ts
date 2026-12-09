import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.coupon.findUnique({
      where: { id },
      select: { id: true, photographerId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Cupón no encontrado.' }, { status: 404 });
    }
    if (existing.photographerId !== user.id) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 403 });
    }

    const body = await req.json();
    const coupon = await prisma.coupon.update({
      where: { id },
      data: {
        isActive: typeof body.isActive === 'boolean' ? body.isActive : undefined,
      },
    });

    return NextResponse.json({ success: true, coupon });
  } catch (error) {
    console.error('Error in PATCH /api/coupons/[id]:', error);
    return NextResponse.json({ error: 'Error al actualizar el cupón.' }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.coupon.findUnique({
      where: { id },
      select: { id: true, photographerId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Cupón no encontrado.' }, { status: 404 });
    }
    if (existing.photographerId !== user.id) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 403 });
    }

    await prisma.coupon.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error in DELETE /api/coupons/[id]:', error);
    return NextResponse.json({ error: 'Error al eliminar el cupón.' }, { status: 500 });
  }
}
