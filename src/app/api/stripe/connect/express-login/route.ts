import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { executeStripeCall, getStripeClient } from '@/lib/stripe';

export async function POST() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }
    if (!user.payoutStripe || !user.payoutStripe.startsWith('acct_')) {
      return NextResponse.json(
        { error: 'Primero completa tu alta en Stripe Connect.' },
        { status: 400 }
      );
    }

    const { stripe } = await getStripeClient();
    const loginLink = await executeStripeCall('accounts.createLoginLink', () =>
      stripe.accounts.createLoginLink(
        user.payoutStripe!,
        {},
        {
          idempotencyKey: `fototime-express-login-${user.id}-${crypto.randomUUID()}`,
        }
      )
    );

    return NextResponse.json({
      success: true,
      url: loginLink.url,
    });
  } catch (error: unknown) {
    console.error('Error in POST /api/stripe/connect/express-login:', error);
    const message =
      error instanceof Error
        ? error.message
        : 'No se pudo generar el enlace al Express Dashboard (asegúrate de completar el onboarding primero).';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
