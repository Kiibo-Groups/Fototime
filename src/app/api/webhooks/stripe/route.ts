import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { prisma } from '@/lib/db';
import { getStripeClient, syncConnectedAccountReadiness } from '@/lib/stripe';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function claimEventIdempotently(eventId: string, eventType: string): Promise<boolean> {
  try {
    await prisma.stripeWebhookEvent.create({
      data: {
        id: eventId,
        type: eventType,
      },
    });
    return true;
  } catch (err: unknown) {
    // Prisma unique constraint violation (P2002) means this Stripe event was already processed
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: string }).code === 'P2002'
    ) {
      return false;
    }
    throw err;
  }
}

async function releaseEventClaim(eventId: string): Promise<void> {
  await prisma.stripeWebhookEvent.delete({ where: { id: eventId } }).catch(() => {});
}

function isThinAccountEvent(eventType: string): boolean {
  if (
    eventType === 'v2.core.account.updated' ||
    eventType === 'v2.core.account[requirements].updated' ||
    eventType === 'v2.core.account.created'
  ) {
    return true;
  }
  return (
    eventType.startsWith('v2.core.account[configuration.') &&
    (eventType.endsWith('].capability_status_updated') || eventType.endsWith('].updated'))
  );
}

export async function POST(req: Request) {
  let rawBody: string;
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json({ error: 'Invalid raw body.' }, { status: 400 });
  }

  const sig = req.headers.get('stripe-signature');
  if (!sig) {
    return NextResponse.json({ error: 'Missing stripe-signature header.' }, { status: 400 });
  }

  let stripe: Stripe;
  let webhookSecret: string;
  let thinWebhookSecret: string;
  try {
    const clientBundle = await getStripeClient();
    stripe = clientBundle.stripe;
    webhookSecret = clientBundle.webhookSecret;
    thinWebhookSecret = clientBundle.thinWebhookSecret;
  } catch (err: unknown) {
    console.error('[Stripe Webhook] Configuration error:', err);
    return NextResponse.json(
      { error: 'Stripe webhook server configuration missing.' },
      { status: 500 }
    );
  }

  // Fail closed if no webhook signing secret is configured
  if (!webhookSecret && !thinWebhookSecret) {
    console.error('[Stripe Webhook] Failing closed: STRIPE_WEBHOOK_SECRET is not set.');
    return NextResponse.json(
      { error: 'Webhook signing secret not configured.' },
      { status: 500 }
    );
  }

  // Peek payload envelope type solely to choose v2 thin verifier vs v1 snapshot verifier
  // (Signature verification ALWAYS runs unconditionally before trusting any field!)
  let envelopeObject: string | null = null;
  try {
    const peek = JSON.parse(rawBody) as { object?: string };
    envelopeObject = typeof peek?.object === 'string' ? peek.object : null;
  } catch {
    return NextResponse.json({ error: 'Malformed JSON payload.' }, { status: 400 });
  }

  // =========================================================================
  // PATH 1: V2 THIN EVENTS (Accounts v2 readiness & requirements)
  // =========================================================================
  if (envelopeObject === 'v2.core.event') {
    const primarySecret = thinWebhookSecret || webhookSecret;
    let notification: Stripe.V2.Core.EventNotification;
    try {
      notification = stripe.parseEventNotification(rawBody, sig, primarySecret);
    } catch (primaryErr) {
      if (webhookSecret && webhookSecret !== primarySecret) {
        try {
          notification = stripe.parseEventNotification(rawBody, sig, webhookSecret);
        } catch (fallbackErr) {
          console.error('[Stripe Thin Webhook] Signature verification failed:', fallbackErr);
          return NextResponse.json({ error: 'Invalid thin webhook signature.' }, { status: 400 });
        }
      } else {
        console.error('[Stripe Thin Webhook] Signature verification failed:', primaryErr);
        return NextResponse.json({ error: 'Invalid thin webhook signature.' }, { status: 400 });
      }
    }

    const claimed = await claimEventIdempotently(notification.id, notification.type);
    if (!claimed) {
      return NextResponse.json({ received: true, duplicate: true });
    }

    try {
      if (isThinAccountEvent(notification.type)) {
        const maybeRelated = (
          notification as { related_object?: { id?: string } | null }
        ).related_object;
        let accountId = maybeRelated?.id;

        if (!accountId && typeof (notification as { fetchRelatedObject?: () => Promise<unknown> }).fetchRelatedObject === 'function') {
          const obj = await (notification as { fetchRelatedObject: () => Promise<unknown> }).fetchRelatedObject();
          if (obj && typeof obj === 'object' && 'id' in obj && typeof (obj as { id: unknown }).id === 'string') {
            accountId = (obj as { id: string }).id;
          }
        }

        if (accountId && accountId.startsWith('acct_')) {
          await syncConnectedAccountReadiness(null, accountId);
        }
      }

      return NextResponse.json({ received: true, thin: true, type: notification.type });
    } catch (err) {
      await releaseEventClaim(notification.id);
      console.error(`[Stripe Thin Webhook] Handler failed for ${notification.type}:`, err);
      return NextResponse.json({ error: 'Thin webhook handler error.' }, { status: 500 });
    }
  }

  // =========================================================================
  // PATH 2: V1 SNAPSHOT EVENTS (Payments, Refunds, Disputes, Payouts)
  // =========================================================================
  const snapshotSecret = webhookSecret || thinWebhookSecret;
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, sig, snapshotSecret);
  } catch (err) {
    console.error('[Stripe Webhook] Signature verification failed:', err);
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 400 });
  }

  const claimed = await claimEventIdempotently(event.id, event.type);
  if (!claimed) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  try {
    switch (event.type) {
      case 'payment_intent.succeeded': {
        const pi = event.data.object as Stripe.PaymentIntent;
        const orderId = pi.metadata?.orderId;

        const order = orderId
          ? await prisma.order.findUnique({
              where: { id: orderId },
              select: { id: true, status: true, couponId: true },
            })
          : await prisma.order.findFirst({
              where: { stripePaymentIntentId: pi.id },
              select: { id: true, status: true, couponId: true },
            });

        if (order && order.status !== 'PAID') {
          let transferId: string | null = null;
          if (typeof pi.latest_charge === 'string') {
            try {
              const ch = await stripe.charges.retrieve(pi.latest_charge);
              if (typeof ch.transfer === 'string') transferId = ch.transfer;
            } catch {
              // Non-fatal: still mark order PAID immediately
            }
          }

          await prisma.$transaction(async (tx) => {
            await tx.order.update({
              where: { id: order.id },
              data: {
                status: 'PAID',
                stripePaymentIntentId: pi.id,
                gatewayPaymentId: pi.id,
                ...(transferId ? { stripeTransferId: transferId } : {}),
                paymentFailureMessage: null,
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
        break;
      }

      case 'payment_intent.payment_failed': {
        const pi = event.data.object as Stripe.PaymentIntent;
        const orderId = pi.metadata?.orderId;
        const failureMsg =
          pi.last_payment_error?.message || 'El pago fue rechazado por el banco emisor.';

        const order = orderId
          ? await prisma.order.findUnique({
              where: { id: orderId },
              select: { id: true, status: true },
            })
          : await prisma.order.findFirst({
              where: { stripePaymentIntentId: pi.id },
              select: { id: true, status: true },
            });

        if (order && order.status === 'PENDING') {
          await prisma.order.update({
            where: { id: order.id },
            data: {
              status: 'FAILED',
              paymentFailureMessage: failureMsg.slice(0, 400),
            },
          });
        }
        break;
      }

      case 'charge.refunded': {
        const charge = event.data.object as Stripe.Charge;
        const paymentIntentId =
          typeof charge.payment_intent === 'string'
            ? charge.payment_intent
            : charge.payment_intent?.id;

        if (paymentIntentId) {
          const order = await prisma.order.findFirst({
            where: { stripePaymentIntentId: paymentIntentId },
            select: { id: true },
          });
          if (order && charge.refunded) {
            const refundId = charge.refunds?.data?.[0]?.id || null;
            await prisma.order.update({
              where: { id: order.id },
              data: {
                status: 'REFUNDED',
                ...(refundId ? { stripeRefundId: refundId } : {}),
              },
            });
          }
        }
        break;
      }

      case 'charge.dispute.created': {
        const dispute = event.data.object as Stripe.Dispute;
        const paymentIntentId =
          typeof dispute.payment_intent === 'string'
            ? dispute.payment_intent
            : dispute.payment_intent?.id;

        if (paymentIntentId) {
          const order = await prisma.order.findFirst({
            where: { stripePaymentIntentId: paymentIntentId },
            select: { id: true },
          });
          if (order) {
            await prisma.order.update({
              where: { id: order.id },
              data: {
                status: 'DISPUTED',
                stripeDisputeId: dispute.id,
                stripeDisputeStatus: dispute.status,
                stripeDisputeReason: dispute.reason,
              },
            });
          }
        }
        console.warn('[Stripe Dispute Created]', {
          disputeId: dispute.id,
          paymentIntentId,
          reason: dispute.reason,
          amount: dispute.amount,
          currency: dispute.currency,
        });
        break;
      }

      case 'payout.failed': {
        const payout = event.data.object as Stripe.Payout;
        const connectedAccountId = event.account;
        const errMsg =
          payout.failure_message ||
          payout.failure_code ||
          'El depósito bancario falló. Revisa tu cuenta en Stripe Express Dashboard.';

        if (connectedAccountId && connectedAccountId.startsWith('acct_')) {
          await prisma.user.updateMany({
            where: { payoutStripe: connectedAccountId },
            data: {
              stripeLastPayoutError: errMsg.slice(0, 400),
              stripeAccountUpdatedAt: new Date(),
            },
          });
        }
        console.warn('[Stripe Payout Failed]', {
          account: connectedAccountId,
          payoutId: payout.id,
          code: payout.failure_code,
          message: errMsg,
        });
        break;
      }

      default:
        break;
    }

    return NextResponse.json({ received: true, type: event.type });
  } catch (err) {
    await releaseEventClaim(event.id);
    console.error(`[Stripe Webhook] Handler failed for ${event.type}:`, err);
    return NextResponse.json({ error: 'Webhook handler error.' }, { status: 500 });
  }
}
