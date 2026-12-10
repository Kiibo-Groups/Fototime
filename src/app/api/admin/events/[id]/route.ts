import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdminUser } from '@/lib/auth';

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

    if (typeof body.isPublished !== 'boolean') {
      return NextResponse.json({ error: 'Valor inválido.' }, { status: 400 });
    }

    const updated = await prisma.event.update({
      where: { id },
      data: { isPublished: body.isPublished },
      select: { id: true, isPublished: true },
    });

    return NextResponse.json({ success: true, event: updated });
  } catch (error) {
    console.error('Error in PATCH /api/admin/events/[id]:', error);
    return NextResponse.json({ error: 'Error al moderar evento.' }, { status: 500 });
  }
}
