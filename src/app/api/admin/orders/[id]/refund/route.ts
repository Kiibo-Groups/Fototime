import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { prisma } from '@/lib/db';
import { requireAdminUser } from '@/lib/auth';
import { refundDestinationPayment } from '@/lib/stripe';

const ALLOWED_REASONS = new Set<string>(['duplicate', 'fraudulent', 'requested_by_customer']);

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return NextResponse.json({ error: 'Acceso denegado.' }, { status: 403 });
    }

    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const reason =
      typeof body.reason === 'string' && ALLOWED_REASONS.has(body.reason)
        ? (body.reason as Stripe.RefundCreateParams.Reason)
        : 'requested_by_customer';
    const refundApplicationFee = body.refundApplicationFee !== false;

    const order = await prisma.order.findUnique({
      where: { id },
      select: {
        id: true,
        gateway: true,
        status: true,
        stripePaymentIntentId: true,
        stripeRefundId: true,
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Orden no encontrada.' }, { status: 404 });
    }

    if (order.gateway !== 'stripe' || !order.stripePaymentIntentId) {
      return NextResponse.json(
        { error: 'Esta orden no corresponde a un PaymentIntent de Stripe.' },
        { status: 400 }
      );
    }

    if (order.status === 'REFUNDED' && order.stripeRefundId) {
      return NextResponse.json({
        success: true,
        alreadyRefunded: true,
        refundId: order.stripeRefundId,
      });
    }

    if (order.status !== 'PAID' && order.status !== 'DISPUTED') {
      return NextResponse.json(
        { error: `No se puede reembolsar una orden en estado ${order.status}.` },
        { status: 400 }
      );
    }

    const refund = await refundDestinationPayment({
      orderId: order.id,
      paymentIntentId: order.stripePaymentIntentId,
      refundApplicationFee,
      reason,
    });

    await prisma.order.update({
      where: { id: order.id },
      data: {
        status: 'REFUNDED',
        stripeRefundId: refund.id,
      },
    });

    return NextResponse.json({
      success: true,
      refundId: refund.id,
      status: refund.status,
      reverseTransfer: true,
      refundApplicationFee,
    });
  } catch (error: unknown) {
    console.error('Error in POST /api/admin/orders/[id]/refund:', error);
    const message =
      error instanceof Error ? error.message : 'Error al procesar el reembolso en Stripe.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
