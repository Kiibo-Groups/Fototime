import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { syncConnectedAccountReadiness } from '@/lib/stripe';
import { getStripeConfig } from '@/lib/settings';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const stripeCfg = await getStripeConfig();
    const stripeConfigured = Boolean(
      stripeCfg.secretKey &&
        (stripeCfg.secretKey.startsWith('sk_test_') || stripeCfg.secretKey.startsWith('rk_test_')) &&
        stripeCfg.publishableKey &&
        stripeCfg.publishableKey.startsWith('pk_test_')
    );

    if (!user.payoutStripe || !user.payoutStripe.startsWith('acct_')) {
      return NextResponse.json({
        connected: false,
        stripeConfigured,
        publishableKey: stripeConfigured ? stripeCfg.publishableKey : null,
        readiness: null,
        lastPayoutError: user.stripeLastPayoutError || null,
      });
    }

    if (!stripeConfigured) {
      return NextResponse.json({
        connected: true,
        stripeConfigured: false,
        publishableKey: null,
        readiness: {
          accountId: user.payoutStripe,
          country: user.stripeAccountCountry || null,
          transfersStatus: user.stripeTransfersStatus || 'inactive',
          isReady: user.stripeTransfersStatus === 'active',
          requirementsStatus: user.stripeRequirementsStatus || null,
          requirementsDue: Array.isArray(user.stripeRequirementsDue)
            ? user.stripeRequirementsDue
            : [],
          statusDetails: [],
        },
        lastPayoutError: user.stripeLastPayoutError || null,
      });
    }

    const readiness = await syncConnectedAccountReadiness(user.id, user.payoutStripe);

    return NextResponse.json({
      connected: true,
      stripeConfigured: true,
      publishableKey: stripeCfg.publishableKey,
      readiness,
      lastPayoutError: user.stripeLastPayoutError || null,
    });
  } catch (error: unknown) {
    console.error('Error in GET /api/stripe/connect/status:', error);
    const message =
      error instanceof Error ? error.message : 'Error consultando estado de Stripe Connect.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
