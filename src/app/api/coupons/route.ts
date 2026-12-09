import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const coupons = await prisma.coupon.findMany({
      where: { photographerId: user.id },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ coupons });
  } catch (error) {
    console.error('Error in GET /api/coupons:', error);
    return NextResponse.json({ error: 'Error al cargar los cupones.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const body = await req.json();
    const rawCode = typeof body.code === 'string' ? body.code : '';
    const cleanCode = rawCode.toUpperCase().replace(/[^A-Z0-9_-]/g, '').trim();
    const discountPct = Number(body.discountPct);
    const maxUses = body.maxUses ? Number(body.maxUses) : null;

    if (!cleanCode || cleanCode.length < 3) {
      return NextResponse.json(
        { error: 'El código del cupón debe tener al menos 3 caracteres alfanuméricos.' },
        { status: 400 }
      );
    }

    if (!discountPct || discountPct < 1 || discountPct > 90) {
      return NextResponse.json(
        { error: 'El descuento debe estar entre 1% y 90%.' },
        { status: 400 }
      );
    }

    const existing = await prisma.coupon.findUnique({
      where: {
        photographerId_code: {
          photographerId: user.id,
          code: cleanCode,
        },
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: `Ya tienes un cupón registrado con el código ${cleanCode}.` },
        { status: 400 }
      );
    }

    const coupon = await prisma.coupon.create({
      data: {
        code: cleanCode,
        discountPct: Math.round(discountPct),
        maxUses: maxUses && maxUses > 0 ? Math.round(maxUses) : null,
        photographerId: user.id,
      },
    });

    return NextResponse.json({ success: true, coupon }, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/coupons:', error);
    return NextResponse.json({ error: 'Error al crear el cupón.' }, { status: 500 });
  }
}
