import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { prisma } from '@/lib/db';
import { getFeeRates, getMercadoPagoConfig } from '@/lib/settings';
import {
  createDestinationPaymentIntent,
  syncConnectedAccountReadiness,
} from '@/lib/stripe';

function getPlatformFeeRate(plan?: string | null): number {
  if (plan === 'AGENCY') return 0.035;
  if (plan === 'PRO') return 0.06;
  return 0.12; // STARTER default
}

function getBaseUrl(req: Request): string {
  const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || req.headers.get('host') || 'localhost:3000';
  const proto =
    req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ||
    (host.includes('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      customerName,
      customerEmail,
      customerPhone,
      photoIds,
      couponCode,
      gateway = 'mercadopago',
      runnerPack,
    } = body;

    if (!customerName?.trim() || !customerEmail?.trim()) {
      return NextResponse.json(
        { error: 'Nombre y correo electrónico son obligatorios.' },
        { status: 400 }
      );
    }

    if (!Array.isArray(photoIds) || photoIds.length === 0) {
      return NextResponse.json(
        { error: 'Tu carrito está vacío.' },
        { status: 400 }
      );
    }

    const uniquePhotoIds = Array.from(new Set(photoIds.filter((id) => typeof id === 'string')));

    // Load real photos and event from PostgreSQL (never trust client prices)
    const photos = await prisma.photo.findMany({
      where: { id: { in: uniquePhotoIds } },
      include: {
        event: {
          include: {
            photographer: {
              select: {
                id: true,
                plan: true,
                trialEndsAt: true,
                payoutStripe: true,
                stripeTransfersStatus: true,
              },
            },
          },
        },
      },
    });

    if (photos.length === 0) {
      return NextResponse.json(
        { error: 'Las fotografías seleccionadas no existen en el servidor.' },
        { status: 400 }
      );
    }

    const primaryEvent = photos[0].event;
    const defaultPrice = Number(primaryEvent.pricePerPhoto);

    // Calculate subtotal from DB prices
    const itemEntries = photos.map((p) => ({
      photoId: p.id,
      unitPrice: p.price ? Number(p.price) : defaultPrice,
    }));

    const subtotal = itemEntries.reduce((acc, item) => acc + item.unitPrice, 0);

    // Pack discount (3-4 photos: 15%, 5+ photos: 25%)
    let packDiscountPct = 0;
    if (photos.length >= 5) packDiscountPct = 25;
    else if (photos.length >= 3) packDiscountPct = 15;

    let afterPackTotal = subtotal - Math.round((subtotal * packDiscountPct) / 100);
    let orderType: 'INDIVIDUAL' | 'RUNNER_PACK' | 'FULL_ALBUM' = 'INDIVIDUAL';
    let runnerDorsal: string | null = null;

    // 1. Validate & apply fixed "Todas mis fotos" Runner Pack (server-verified)
    if (
      runnerPack &&
      typeof runnerPack === 'object' &&
      runnerPack.eventId === primaryEvent.id &&
      typeof runnerPack.matchValue === 'string' &&
      runnerPack.matchValue.trim().length > 0
    ) {
      const normalizedDorsal = runnerPack.matchValue
        .trim()
        .replace(/^#+/, '')
        .toUpperCase();
      const minPhotos = primaryEvent.runnerPackMinPhotos || 2;
      const fixedPackPrice = primaryEvent.runnerPackPrice
        ? Number(primaryEvent.runnerPackPrice)
        : primaryEvent.fullAlbumPrice
        ? Number(primaryEvent.fullAlbumPrice)
        : 0;

      const allSameEvent = photos.every((p) => p.eventId === primaryEvent.id);
      const allMatchDorsal =
        runnerPack.matchType === 'DORSAL' &&
        photos.every((p) => (p.dorsal || '').trim().toUpperCase() === normalizedDorsal);

      if (allSameEvent && allMatchDorsal && photos.length >= minPhotos && fixedPackPrice > 0) {
        afterPackTotal = Math.min(subtotal, afterPackTotal, fixedPackPrice);
        orderType = 'RUNNER_PACK';
        runnerDorsal = normalizedDorsal;
      }
    }

    // 2. Fallback: Apply fixed Full Album Price cap if not already a Runner Pack
    if (orderType !== 'RUNNER_PACK' && primaryEvent.fullAlbumPrice) {
      const fullAlbumPrice = Number(primaryEvent.fullAlbumPrice);
      const totalEventPhotos = await prisma.photo.count({
        where: { eventId: primaryEvent.id },
      });
      const hasAllPhotos = totalEventPhotos > 1 && photos.length >= totalEventPhotos;
      if (fullAlbumPrice > 0 && (hasAllPhotos || (photos.length > 1 && afterPackTotal > fullAlbumPrice))) {
        afterPackTotal = Math.min(afterPackTotal, fullAlbumPrice);
        if (hasAllPhotos) orderType = 'FULL_ALBUM';
      }
    }

    // Optional coupon validation
    let appliedCoupon: { id: string; discountPct: number } | null = null;
    if (typeof couponCode === 'string' && couponCode.trim()) {
      const cleanCode = couponCode.toUpperCase().trim();
      const coupon = await prisma.coupon.findFirst({
        where: {
          code: cleanCode,
          photographerId: primaryEvent.photographerId,
          isActive: true,
        },
      });
      if (coupon && (coupon.maxUses === null || coupon.uses < coupon.maxUses)) {
        appliedCoupon = { id: coupon.id, discountPct: coupon.discountPct };
      }
    }

    const couponDiscountAmount = appliedCoupon
      ? Math.round((afterPackTotal * appliedCoupon.discountPct) / 100)
      : 0;

    const totalAmount = Math.max(1, afterPackTotal - couponDiscountAmount);
    const totalDiscount = subtotal - totalAmount;

    // Platform fee (0% if photographer has an active Free Trial)
    const isTrialActive =
      primaryEvent.photographer.trialEndsAt &&
      primaryEvent.photographer.trialEndsAt > new Date();
    const feeRates = await getFeeRates();
    const planKey = primaryEvent.photographer.plan || 'STARTER';
    const feeRate = isTrialActive
      ? 0
      : feeRates[planKey as keyof typeof feeRates] ?? getPlatformFeeRate(planKey);
    const platformFee = Math.round(totalAmount * feeRate * 100) / 100;
    const netAmount = Math.round((totalAmount - platformFee) * 100) / 100;

    // Create Order in PostgreSQL (status: PENDING)
    const order = await prisma.order.create({
      data: {
        eventId: primaryEvent.id,
        customerName: customerName.trim(),
        customerEmail: customerEmail.toLowerCase().trim(),
        customerPhone: customerPhone?.trim() || null,
        totalAmount,
        discountAmount: totalDiscount,
        platformFee,
        netAmount,
        couponId: appliedCoupon?.id || null,
        gateway: gateway === 'stripe' ? 'stripe' : 'mercadopago',
        orderType,
        runnerDorsal,
        status: 'PENDING',
        items: {
          create: itemEntries.map((item) => ({
            photoId: item.photoId,
            unitPrice: item.unitPrice,
          })),
        },
      },
    });

    const baseUrl = getBaseUrl(req);
    const downloadPageUrl = `${baseUrl}/descargas/${order.downloadToken}`;

    // =========================================================================
    // GATEWAY 1: STRIPE CONNECT — DESTINATION CHARGE (PaymentIntent)
    // =========================================================================
    if (gateway === 'stripe') {
      const sellerStripeAccountId = primaryEvent.photographer.payoutStripe;
      if (!sellerStripeAccountId || !sellerStripeAccountId.startsWith('acct_')) {
        await prisma.order.update({
          where: { id: order.id },
          data: {
            status: 'FAILED',
            paymentFailureMessage: 'Fotógrafo sin cuenta Stripe Connect configurada.',
          },
        });
        return NextResponse.json(
          {
            error:
              'El fotógrafo de este evento aún no ha conectado su cuenta de Stripe. Elige Mercado Pago o intenta más tarde.',
          },
          { status: 400 }
        );
      }

      // Strict readiness check: configuration.recipient.capabilities.stripe_balance.stripe_transfers.status === 'active'
      let isTransfersActive = primaryEvent.photographer.stripeTransfersStatus === 'active';
      if (!isTransfersActive) {
        try {
          const liveReadiness = await syncConnectedAccountReadiness(
            primaryEvent.photographer.id,
            sellerStripeAccountId
          );
          isTransfersActive = liveReadiness.isReady;
        } catch (readinessErr) {
          console.error('Error verifying live Stripe readiness:', readinessErr);
        }
      }

      if (!isTransfersActive) {
        await prisma.order.update({
          where: { id: order.id },
          data: {
            status: 'FAILED',
            paymentFailureMessage: 'stripe_transfers capability no está activa.',
          },
        });
        return NextResponse.json(
          {
            error:
              'El fotógrafo de este evento aún está completando su verificación de pagos en Stripe (stripe_transfers pendiente).',
          },
          { status: 400 }
        );
      }

      const amountCents = Math.round(totalAmount * 100);
      const applicationFeeCents = Math.round(platformFee * 100);
      const itemDesc =
        orderType === 'RUNNER_PACK' && runnerDorsal
          ? `Paquete Todas mis fotos (#${runnerDorsal}) - ${primaryEvent.title} (${photos.length} fotos HD)`
          : `${primaryEvent.title} (${photos.length} foto${photos.length > 1 ? 's' : ''} HD)`;

      try {
        const pi = await createDestinationPaymentIntent({
          orderId: order.id,
          amountCents,
          applicationFeeCents,
          currency: 'mxn',
          destinationAccountId: sellerStripeAccountId,
          customerEmail: customerEmail.toLowerCase().trim(),
          description: itemDesc,
          metadata: {
            orderId: order.id,
            eventId: primaryEvent.id,
            photographerId: primaryEvent.photographerId,
            orderType,
            ...(runnerDorsal ? { runnerDorsal } : {}),
          },
        });

        await prisma.order.update({
          where: { id: order.id },
          data: {
            stripePaymentIntentId: pi.paymentIntentId,
            gatewayPaymentId: pi.paymentIntentId,
          },
        });

        return NextResponse.json({
          success: true,
          orderId: order.id,
          downloadToken: order.downloadToken,
          paymentIntentId: pi.paymentIntentId,
          clientSecret: pi.clientSecret,
          publishableKey: pi.publishableKey,
          amountCents,
          currency: 'mxn',
          mode: 'stripe_elements',
        });
      } catch (stripeErr: unknown) {
        const msg =
          stripeErr instanceof Stripe.errors.StripeCardError
            ? stripeErr.message
            : stripeErr instanceof Error
            ? stripeErr.message
            : 'No se pudo iniciar el pago con Stripe.';

        await prisma.order.update({
          where: { id: order.id },
          data: { status: 'FAILED', paymentFailureMessage: msg.slice(0, 400) },
        });

        return NextResponse.json(
          { error: msg },
          { status: stripeErr instanceof Stripe.errors.StripeCardError ? 402 : 502 }
        );
      }
    }

    // =========================================================================
    // GATEWAY 2: MERCADO PAGO MÉXICO
    // =========================================================================
    const mpConfig = await getMercadoPagoConfig();
    const mpAccessToken = mpConfig.accessToken;
    if (gateway === 'mercadopago' && mpAccessToken) {
      const mpItemTitle =
        orderType === 'RUNNER_PACK' && runnerDorsal
          ? `Paquete Todas mis fotos (#${runnerDorsal}) - ${primaryEvent.title} (${photos.length} fotos HD)`
          : `${primaryEvent.title} (${photos.length} foto${photos.length > 1 ? 's' : ''} HD)`;

      const mpPayload = {
        items: [
          {
            id: order.id,
            title: mpItemTitle,
            quantity: 1,
            currency_id: 'MXN',
            unit_price: totalAmount,
          },
        ],
        payer: {
          name: customerName.trim(),
          email: customerEmail.toLowerCase().trim(),
        },
        external_reference: order.id,
        notification_url: `${baseUrl}/api/webhooks/mercadopago`,
        back_urls: {
          success: `${downloadPageUrl}?status=approved`,
          pending: `${downloadPageUrl}?status=pending`,
          failure: `${baseUrl}/checkout?status=failure`,
        },
        auto_return: baseUrl.startsWith('https://') ? 'approved' : undefined,
      };

      const mpRes = await fetch('https://api.mercadopago.com/checkout/preferences', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${mpAccessToken}`,
        },
        body: JSON.stringify(mpPayload),
      });

      const mpData = await mpRes.json();
      if (!mpRes.ok) {
        console.error('Mercado Pago Preference Error:', mpData);
        return NextResponse.json(
          { error: 'Error al generar preferencia de pago en Mercado Pago México.' },
          { status: 502 }
        );
      }

      const checkoutUrl =
        mpConfig.mode === 'production'
          ? mpData.init_point || mpData.sandbox_init_point
          : mpData.sandbox_init_point || mpData.init_point;
      return NextResponse.json({
        success: true,
        orderId: order.id,
        downloadToken: order.downloadToken,
        checkoutUrl,
        mode: mpConfig.mode === 'production' ? 'mercadopago_production' : 'mercadopago_sandbox',
      });
    }

    // Sandbox Demo Mode (when MERCADOPAGO_ACCESS_TOKEN is not yet configured in .env)
    return NextResponse.json({
      success: true,
      orderId: order.id,
      downloadToken: order.downloadToken,
      checkoutUrl: `/descargas/${order.downloadToken}?sandbox=1`,
      mode: 'sandbox_demo',
    });
  } catch (error) {
    console.error('Error in POST /api/checkout:', error);
    return NextResponse.json(
      { error: 'Error al procesar la orden de compra.' },
      { status: 500 }
    );
  }
}
