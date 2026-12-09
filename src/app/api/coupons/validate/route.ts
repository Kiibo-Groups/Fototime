import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawCode = typeof body.code === 'string' ? body.code : '';
    const cleanCode = rawCode.toUpperCase().trim();
    const eventId = typeof body.eventId === 'string' ? body.eventId : '';

    if (!cleanCode) {
      return NextResponse.json({ error: 'Ingresa un código de cupón.' }, { status: 400 });
    }

    let photographerId: string | undefined;
    if (eventId) {
      const event = await prisma.event.findUnique({
        where: { id: eventId },
        select: { photographerId: true },
      });
      photographerId = event?.photographerId;
    }

    const coupon = await prisma.coupon.findFirst({
      where: {
        code: cleanCode,
        isActive: true,
        ...(photographerId ? { photographerId } : {}),
      },
    });

    if (!coupon) {
      return NextResponse.json(
        { error: 'El cupón no existe o ya no está activo.' },
        { status: 404 }
      );
    }

    if (coupon.maxUses !== null && coupon.uses >= coupon.maxUses) {
      return NextResponse.json(
        { error: 'Este cupón ya alcanzó su límite máximo de usos.' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      valid: true,
      coupon: {
        id: coupon.id,
        code: coupon.code,
        discountPct: coupon.discountPct,
      },
    });
  } catch (error) {
    console.error('Error in POST /api/coupons/validate:', error);
    return NextResponse.json({ error: 'Error al validar el cupón.' }, { status: 500 });
  }
}
