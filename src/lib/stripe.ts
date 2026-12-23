import crypto from 'crypto';
import Stripe from 'stripe';
import { prisma } from '@/lib/db';
import { getStripeConfig } from '@/lib/settings';
import { Prisma } from '@prisma/client';

// Explicitly pinned Stripe API version matching installed stripe@23.4.0 SDK
export const STRIPE_API_VERSION: Stripe.LatestApiVersion = '2026-12-16.endive';

let cachedClient: { key: string; client: Stripe } | null = null;

/**
 * Guardrail: Sandbox keys only (sk_test_ / rk_test_). Never allow live keys here.
 */
export function assertSandboxSecretKey(secretKey: string): void {
  if (!secretKey) {
    throw new Error(
      'STRIPE_SECRET_KEY no está configurada. Agrega una llave Sandbox (sk_test_... o rk_test_...) en .env.'
    );
  }
  if (!secretKey.startsWith('sk_test_') && !secretKey.startsWith('rk_test_')) {
    throw new Error(
      'Bloqueo de seguridad: solo se permiten llaves Stripe Sandbox (sk_test_ o rk_test_). No uses llaves live.'
    );
  }
}

export function assertSandboxPublishableKey(publishableKey: string): void {
  if (!publishableKey) {
    throw new Error(
      'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY no está configurada. Agrega una llave pública Sandbox (pk_test_...) en .env.'
    );
  }
  if (!publishableKey.startsWith('pk_test_')) {
    throw new Error(
      'Bloqueo de seguridad: solo se permiten llaves públicas Stripe Sandbox (pk_test_...).'
    );
  }
}

export async function getStripeClient(): Promise<{
  stripe: Stripe;
  publishableKey: string;
  webhookSecret: string;
  thinWebhookSecret: string;
}> {
  const cfg = await getStripeConfig();
  assertSandboxSecretKey(cfg.secretKey);

  if (!cachedClient || cachedClient.key !== cfg.secretKey) {
    cachedClient = {
      key: cfg.secretKey,
      client: new Stripe(cfg.secretKey, {
        apiVersion: STRIPE_API_VERSION,
        maxNetworkRetries: 3,
        typescript: true,
      }),
    };
  }

  return {
    stripe: cachedClient.client,
    publishableKey: cfg.publishableKey,
    webhookSecret: cfg.webhookSecret,
    thinWebhookSecret: cfg.thinWebhookSecret,
  };
}

/**
 * Retries transient Stripe connection/rate-limit errors with exponential backoff.
 * Logs StripeInvalidRequestError as an internal integration bug.
 */
export async function executeStripeCall<T>(
  operationName: string,
  fn: () => Promise<T>,
  maxAttempts = 3
): Promise<T> {
  let attempt = 0;
  while (true) {
    attempt++;
    try {
      return await fn();
    } catch (err: unknown) {
      if (err instanceof Stripe.errors.StripeInvalidRequestError) {
        console.error(`[Stripe BUG - InvalidRequestError] ${operationName}:`, {
          code: err.code,
          param: err.param,
          message: err.message,
          requestId: err.requestId,
        });
        throw err;
      }

      const isTransient =
        err instanceof Stripe.errors.StripeConnectionError ||
        err instanceof Stripe.errors.StripeRateLimitError ||
        err instanceof Stripe.errors.StripeAPIError;

      if (isTransient && attempt < maxAttempts) {
        const delayMs = 250 * Math.pow(2, attempt - 1);
        console.warn(
          `[Stripe Transient Retry ${attempt}/${maxAttempts}] ${operationName} in ${delayMs}ms:`,
          err instanceof Error ? err.message : err
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }

      throw err;
    }
  }
}

export interface StripeReadinessSnapshot {
  accountId: string;
  country: string | null;
  transfersStatus: string;
  isReady: boolean;
  requirementsStatus: string | null;
  requirementsDue: Array<{
    description: string;
    status: string;
    errorCode?: string;
  }>;
  statusDetails: Array<{ code: string; resolution: string }>;
}

/**
 * Extracts readiness strictly from:
 * configuration.recipient.capabilities.stripe_balance.stripe_transfers.status === 'active'
 * Never relies on charges_enabled or return_url.
 */
export function extractReadinessFromV2Account(
  account: Stripe.V2.Core.Account
): StripeReadinessSnapshot {
  const stripeTransfers =
    account.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers;
  const transfersStatus = stripeTransfers?.status || 'inactive';
  const statusDetails = (stripeTransfers?.status_details || []).map((d) => ({
    code: String(d.code),
    resolution: String(d.resolution),
  }));

  const requirementsStatus = account.requirements?.summary?.minimum_deadline?.status || 'none';
  const requirementsDue = (account.requirements?.entries || []).map((entry) => ({
    description:
      entry.description ||
      entry.requested_reasons?.[0]?.code ||
      'Requisito pendiente',
    status: entry.minimum_deadline?.status || 'currently_due',
    errorCode: entry.errors?.[0]?.code ? String(entry.errors[0].code) : undefined,
  }));

  return {
    accountId: account.id,
    country: account.identity?.country || null,
    transfersStatus,
    isReady: transfersStatus === 'active',
    requirementsStatus,
    requirementsDue,
    statusDetails,
  };
}

/**
 * Creates a seller Connected Account using Accounts v2 (POST /v2/core/accounts)
 * strictly matching Fototime's locked Connect configuration:
 * - dashboard: "express"
 * - defaults.responsibilities: { fees_collector: "application", losses_collector: "application" }
 * - configurations: ["recipient"] with stripe_balance.stripe_transfers requested
 * Stores account ID directly on User in PostgreSQL (never accepted from client).
 */
export async function createOrRetrieveConnectedAccountV2(params: {
  userId: string;
  email: string;
  name: string;
  username?: string | null;
  website?: string | null;
  country: 'MX' | 'US';
}): Promise<StripeReadinessSnapshot> {
  const existingUser = await prisma.user.findUnique({
    where: { id: params.userId },
    select: { payoutStripe: true },
  });

  if (existingUser?.payoutStripe && existingUser.payoutStripe.startsWith('acct_')) {
    return syncConnectedAccountReadiness(params.userId, existingUser.payoutStripe);
  }

  const { stripe } = await getStripeClient();

  const validWebsite =
    params.website && /^https?:\/\//i.test(params.website.trim())
      ? params.website.trim()
      : params.username
      ? `https://fototime.mx/p/${params.username}`
      : 'https://fototime.mx';

  const account = await executeStripeCall('v2.core.accounts.create', () =>
    stripe.v2.core.accounts.create(
      {
        contact_email: params.email,
        display_name: params.name,
        dashboard: 'express',
        identity: {
          country: params.country,
        },
        defaults: {
          locales: params.country === 'MX' ? ['es-419'] : ['en-US', 'es-419'],
          profile: {
            business_url: validWebsite,
            doing_business_as: params.name,
            product_description:
              'Venta de fotografía y video digital deportivo y de eventos mediante Fototime MX',
          },
          responsibilities: {
            fees_collector: 'application',
            losses_collector: 'application',
          },
        },
        configuration: {
          recipient: {
            capabilities: {
              stripe_balance: {
                stripe_transfers: {
                  requested: true,
                },
              },
            },
          },
        },
        include: ['configuration.recipient', 'identity', 'requirements'],
        metadata: {
          fototime_user_id: params.userId,
        },
      },
      {
        idempotencyKey: `fototime-v2-acct-${params.userId}`,
      }
    )
  );

  const snapshot = extractReadinessFromV2Account(account);

  await prisma.user.update({
    where: { id: params.userId },
    data: {
      payoutStripe: account.id,
      stripeAccountCountry: snapshot.country || params.country,
      stripeTransfersStatus: snapshot.transfersStatus,
      stripeRequirementsStatus: snapshot.requirementsStatus,
      stripeRequirementsDue: snapshot.requirementsDue as unknown as Prisma.InputJsonValue,
      stripeAccountUpdatedAt: new Date(),
    },
  });

  return snapshot;
}

/**
 * Retrieves latest Accounts v2 state from Stripe and syncs readiness into PostgreSQL.
 */
export async function syncConnectedAccountReadiness(
  userId: string | null,
  stripeAccountId: string
): Promise<StripeReadinessSnapshot> {
  const { stripe } = await getStripeClient();

  const account = await executeStripeCall('v2.core.accounts.retrieve', () =>
    stripe.v2.core.accounts.retrieve(stripeAccountId, {
      include: ['configuration.recipient', 'identity', 'requirements'],
    })
  );

  const snapshot = extractReadinessFromV2Account(account);

  const where = userId ? { id: userId } : { payoutStripe: stripeAccountId };
  if (userId) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        stripeAccountCountry: snapshot.country || undefined,
        stripeTransfersStatus: snapshot.transfersStatus,
        stripeRequirementsStatus: snapshot.requirementsStatus,
        stripeRequirementsDue: snapshot.requirementsDue as unknown as Prisma.InputJsonValue,
        stripeAccountUpdatedAt: new Date(),
      },
    });
  } else {
    await prisma.user.updateMany({
      where,
      data: {
        stripeAccountCountry: snapshot.country || undefined,
        stripeTransfersStatus: snapshot.transfersStatus,
        stripeRequirementsStatus: snapshot.requirementsStatus,
        stripeRequirementsDue: snapshot.requirementsDue as unknown as Prisma.InputJsonValue,
        stripeAccountUpdatedAt: new Date(),
      },
    });
  }

  return snapshot;
}

/**
 * Creates an Account Session for Connect.js embedded components
 * (`account_onboarding` + `notification_banner`). Returns ONLY `client_secret`.
 */
export async function createEmbeddedAccountSession(
  stripeAccountId: string
): Promise<{ clientSecret: string; publishableKey: string }> {
  const { stripe, publishableKey } = await getStripeClient();
  assertSandboxPublishableKey(publishableKey);

  const session = await executeStripeCall('accountSessions.create', () =>
    stripe.accountSessions.create(
      {
        account: stripeAccountId,
        components: {
          account_onboarding: {
            enabled: true,
          },
          notification_banner: {
            enabled: true,
          },
        },
      },
      {
        idempotencyKey: `fototime-acct-session-${stripeAccountId}-${crypto.randomUUID()}`,
      }
    )
  );

  return {
    clientSecret: session.client_secret,
    publishableKey,
  };
}

/**
 * Creates a Destination Charge PaymentIntent on the platform.
 * - `transfer_data.destination`: seller's connected account ID
 * - `application_fee_amount`: platform cut in smallest currency unit (centavos MXN)
 * - Does NOT set `on_behalf_of` (per locked configuration)
 * - Uses deterministic idempotencyKey per order
 */
export async function createDestinationPaymentIntent(params: {
  orderId: string;
  amountCents: number;
  applicationFeeCents: number;
  currency?: string;
  destinationAccountId: string;
  customerEmail: string;
  description: string;
  metadata: Record<string, string>;
}): Promise<{ paymentIntentId: string; clientSecret: string; publishableKey: string }> {
  const { stripe, publishableKey } = await getStripeClient();
  assertSandboxPublishableKey(publishableKey);

  if (!Number.isInteger(params.amountCents) || params.amountCents <= 0) {
    throw new Error('Monto inválido en centavos para PaymentIntent.');
  }

  const safeFeeCents = Math.min(
    Math.max(0, Math.round(params.applicationFeeCents)),
    Math.max(0, params.amountCents - 1)
  );

  const pi = await executeStripeCall('paymentIntents.create', () =>
    stripe.paymentIntents.create(
      {
        amount: params.amountCents,
        currency: (params.currency || 'mxn').toLowerCase(),
        automatic_payment_methods: { enabled: true },
        transfer_data: {
          destination: params.destinationAccountId,
        },
        ...(safeFeeCents > 0 ? { application_fee_amount: safeFeeCents } : {}),
        receipt_email: params.customerEmail,
        description: params.description,
        metadata: params.metadata,
      },
      {
        idempotencyKey: `fototime-pi-order-${params.orderId}`,
      }
    )
  );

  if (!pi.client_secret) {
    throw new Error('Stripe no devolvió client_secret para el PaymentIntent.');
  }

  return {
    paymentIntentId: pi.id,
    clientSecret: pi.client_secret,
    publishableKey,
  };
}

/**
 * Refunds a destination charge on the platform and reverses the transfer
 * (`reverse_transfer: true`) + refunds application fee to recover the seller's share.
 */
export async function refundDestinationPayment(params: {
  orderId: string;
  paymentIntentId: string;
  refundApplicationFee?: boolean;
  reason?: Stripe.RefundCreateParams.Reason;
}): Promise<Stripe.Refund> {
  const { stripe } = await getStripeClient();

  return executeStripeCall('refunds.create', () =>
    stripe.refunds.create(
      {
        payment_intent: params.paymentIntentId,
        reverse_transfer: true,
        refund_application_fee: params.refundApplicationFee ?? true,
        reason: params.reason || 'requested_by_customer',
        metadata: {
          fototime_order_id: params.orderId,
        },
      },
      {
        idempotencyKey: `fototime-refund-order-${params.orderId}`,
      }
    )
  );
}
