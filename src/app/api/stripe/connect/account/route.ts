import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { createOrRetrieveConnectedAccountV2 } from '@/lib/stripe';

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }
    if (user.role !== 'PHOTOGRAPHER' && user.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Solo fotógrafos registrados pueden activar Stripe Connect.' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    // Default MX for Fototime Mexico; allow US for Stripe Sandbox test identity walkthrough
    const country: 'MX' | 'US' = body.country === 'US' ? 'US' : 'MX';

    const readiness = await createOrRetrieveConnectedAccountV2({
      userId: user.id,
      email: user.email,
      name: user.name,
      username: user.username,
      website: user.website,
      country,
    });

    return NextResponse.json({
      success: true,
      readiness,
    });
  } catch (error: unknown) {
    console.error('Error in POST /api/stripe/connect/account:', error);
    const message =
      error instanceof Error ? error.message : 'Error al crear la cuenta Stripe Connect.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
