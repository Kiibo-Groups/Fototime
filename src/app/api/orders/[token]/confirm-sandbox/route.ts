import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getMercadoPagoConfig } from '@/lib/settings';

export async function POST(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    // Only allowed when MERCADOPAGO_ACCESS_TOKEN is not yet configured
    const mpConfig = await getMercadoPagoConfig();
    if (mpConfig.accessToken) {
      return NextResponse.json(
        { error: 'Modo sandbox local deshabilitado: Mercado Pago está activo.' },
        { status: 403 }
      );
    }

    const { token } = await context.params;
    const order = await prisma.order.findUnique({
      where: { downloadToken: token },
      select: { id: true, status: true, couponId: true },
    });

    if (!order) {
      return NextResponse.json({ error: 'Orden no encontrada.' }, { status: 404 });
    }

    if (order.status !== 'PAID') {
      await prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: 'PAID',
            gatewayPaymentId: `SANDBOX-${Date.now()}`,
          },
        });

        if (order.couponId) {
          await tx.coupon.update({
            where: { id: order.couponId },
            data: { uses: { increment: 1 } },
          });
        }
      });
    }

    return NextResponse.json({ success: true, status: 'PAID' });
  } catch (error) {
    console.error('Error in POST /api/orders/[token]/confirm-sandbox:', error);
    return NextResponse.json({ error: 'Error al aprobar orden sandbox.' }, { status: 500 });
  }
}
