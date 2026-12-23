import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  createEmbeddedAccountSession,
  createOrRetrieveConnectedAccountV2,
} from '@/lib/stripe';

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }
    if (user.role !== 'PHOTOGRAPHER' && user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Acceso denegado.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const requestedCountry: 'MX' | 'US' = body.country === 'US' ? 'US' : 'MX';

    // Always resolve accountId from server DB (never accept from client)
    let accountId = user.payoutStripe;
    if (!accountId || !accountId.startsWith('acct_')) {
      const created = await createOrRetrieveConnectedAccountV2({
        userId: user.id,
        email: user.email,
        name: user.name,
        username: user.username,
        website: user.website,
        country: requestedCountry,
      });
      accountId = created.accountId;
    }

    // Pass ONLY client_secret (+ publishable sandbox key) to frontend
    const session = await createEmbeddedAccountSession(accountId);

    return NextResponse.json({
      clientSecret: session.clientSecret,
      publishableKey: session.publishableKey,
    });
  } catch (error: unknown) {
    console.error('Error in POST /api/stripe/connect/account-session:', error);
    const message =
      error instanceof Error ? error.message : 'Error al crear sesión de onboarding embebido.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
