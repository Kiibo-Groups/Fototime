import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getMercadoPagoConfig } from '@/lib/settings';

export async function POST(req: Request) {
  try {
    const mpConfig = await getMercadoPagoConfig();
    const mpAccessToken = mpConfig.accessToken;
    if (!mpAccessToken) {
      return NextResponse.json({ error: 'Mercado Pago not configured' }, { status: 400 });
    }

    const url = new URL(req.url);
    const body = await req.json().catch(() => ({}));

    const topic = body.type || body.topic || url.searchParams.get('topic') || url.searchParams.get('type');
    const paymentId = body.data?.id || url.searchParams.get('data.id') || url.searchParams.get('id');

    if (topic !== 'payment' || !paymentId) {
      return NextResponse.json({ received: true });
    }

    // Verify payment directly with Mercado Pago API
    const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: {
        Authorization: `Bearer ${mpAccessToken}`,
      },
    });

    if (!mpRes.ok) {
      return NextResponse.json({ error: 'Unable to fetch payment from Mercado Pago' }, { status: 502 });
    }

    const payment = await mpRes.json();
    const orderId = payment.external_reference;

    if (!orderId) {
      return NextResponse.json({ received: true });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, status: true, couponId: true },
    });

    if (!order) {
      return NextResponse.json({ received: true });
    }

    if (payment.status === 'approved' && order.status !== 'PAID') {
      await prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: 'PAID',
            gatewayPaymentId: String(payment.id),
          },
        });

        if (order.couponId) {
          await tx.coupon.update({
            where: { id: order.couponId },
            data: { uses: { increment: 1 } },
          });
        }
      });
    } else if (payment.status === 'rejected' || payment.status === 'cancelled') {
      await prisma.order.update({
        where: { id: order.id },
        data: {
          status: 'FAILED',
          gatewayPaymentId: String(payment.id),
        },
      });
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Error in POST /api/webhooks/mercadopago:', error);
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 500 });
  }
}
