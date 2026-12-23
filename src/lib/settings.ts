import { prisma } from '@/lib/db';
import { safeDecryptSecret } from '@/lib/crypto';

export interface WatermarkShieldConfig {
  policy: 'default' | 'force_all' | 'disabled';
  speedSec: number;
  blurPx: number;
  bandPct: number;
  darkenPct: number;
  privacyLock: boolean;
  driftTextEnabled: boolean;
}

export async function getSystemSetting(key: string): Promise<string | null> {
  try {
    const row = await prisma.systemSetting.findUnique({
      where: { key },
    });
    if (!row || !row.value) return null;
    if (!row.isSecret) return row.value;
    const dec = safeDecryptSecret(row.value);
    return dec.ok ? dec.value : null;
  } catch {
    return null;
  }
}

export async function getMercadoPagoConfig() {
  const [dbToken, dbPublicKey, dbWebhookSecret, dbMode] = await Promise.all([
    getSystemSetting('MERCADOPAGO_ACCESS_TOKEN'),
    getSystemSetting('NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY'),
    getSystemSetting('MERCADOPAGO_WEBHOOK_SECRET'),
    getSystemSetting('MERCADOPAGO_MODE'),
  ]);

  return {
    accessToken: dbToken || process.env.MERCADOPAGO_ACCESS_TOKEN?.trim() || '',
    publicKey: dbPublicKey || process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY?.trim() || '',
    webhookSecret: dbWebhookSecret || process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim() || '',
    mode: (dbMode === 'production' ? 'production' : 'sandbox') as 'sandbox' | 'production',
  };
}

export async function getStripeConfig() {
  const [dbSecret, dbPublishable, dbWebhookSecret, dbThinWebhookSecret] = await Promise.all([
    getSystemSetting('STRIPE_SECRET_KEY'),
    getSystemSetting('NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY'),
    getSystemSetting('STRIPE_WEBHOOK_SECRET'),
    getSystemSetting('STRIPE_THIN_WEBHOOK_SECRET'),
  ]);

  // Prioritize environment variables (sandbox guardrail) with DB fallback
  const secretKey = (process.env.STRIPE_SECRET_KEY?.trim() || dbSecret || '').trim();
  const publishableKey = (
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim() ||
    dbPublishable ||
    ''
  ).trim();
  const webhookSecret = (
    process.env.STRIPE_WEBHOOK_SECRET?.trim() ||
    dbWebhookSecret ||
    ''
  ).trim();
  const thinWebhookSecret = (
    process.env.STRIPE_THIN_WEBHOOK_SECRET?.trim() ||
    dbThinWebhookSecret ||
    webhookSecret
  ).trim();

  return {
    secretKey,
    publishableKey,
    webhookSecret,
    thinWebhookSecret,
  };
}

export async function getFeeRates() {
  const [starter, pro, agency] = await Promise.all([
    getSystemSetting('FEE_STARTER_PCT'),
    getSystemSetting('FEE_PRO_PCT'),
    getSystemSetting('FEE_AGENCY_PCT'),
  ]);

  return {
    STARTER: starter ? Number(starter) / 100 : 0.12,
    PRO: pro ? Number(pro) / 100 : 0.06,
    AGENCY: agency ? Number(agency) / 100 : 0.035,
  };
}

export async function getEmailConfig() {
  const [dbApiKey, dbFrom] = await Promise.all([
    getSystemSetting('RESEND_API_KEY'),
    getSystemSetting('EMAIL_FROM'),
  ]);

  const rawFrom = dbFrom || process.env.EMAIL_FROM?.trim() || 'hola@fototime.mx';
  const from = rawFrom.includes('<') ? rawFrom : `Fototime MX <${rawFrom}>`;

  return {
    apiKey: dbApiKey || process.env.RESEND_API_KEY?.trim() || '',
    from,
    rawFrom,
  };
}

export async function getWhatsAppConfig() {
  const [provider, accessToken, phoneNumberId, templateName, webhookUrl] = await Promise.all([
    getSystemSetting('WHATSAPP_PROVIDER'),
    getSystemSetting('WHATSAPP_ACCESS_TOKEN'),
    getSystemSetting('WHATSAPP_PHONE_NUMBER_ID'),
    getSystemSetting('WHATSAPP_TEMPLATE_NAME'),
    getSystemSetting('WHATSAPP_WEBHOOK_URL'),
  ]);

  const resolvedProvider =
    provider === 'meta_cloud' || provider === 'webhook' ? provider : 'none';
  const resolvedToken = accessToken || process.env.WHATSAPP_ACCESS_TOKEN?.trim() || '';
  const resolvedPhoneId = phoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || '';
  const resolvedWebhook = webhookUrl || process.env.WHATSAPP_WEBHOOK_URL?.trim() || '';

  const enabled =
    (resolvedProvider === 'meta_cloud' && Boolean(resolvedToken && resolvedPhoneId)) ||
    (resolvedProvider === 'webhook' && Boolean(resolvedWebhook));

  return {
    provider: resolvedProvider as 'none' | 'meta_cloud' | 'webhook',
    accessToken: resolvedToken,
    phoneNumberId: resolvedPhoneId,
    templateName: templateName || 'fototime_galeria_lista',
    webhookUrl: resolvedWebhook,
    enabled,
  };
}

export async function getStorageSettings() {
  const [dbEndpoint, dbRegion, dbBucket, dbAccessKey, dbSecretKey] = await Promise.all([
    getSystemSetting('S3_ENDPOINT'),
    getSystemSetting('S3_REGION'),
    getSystemSetting('S3_BUCKET_NAME'),
    getSystemSetting('S3_ACCESS_KEY_ID'),
    getSystemSetting('S3_SECRET_ACCESS_KEY'),
  ]);

  return {
    endpoint: (dbEndpoint || process.env.S3_ENDPOINT || '').trim(),
    region: (dbRegion || process.env.S3_REGION || 'sfo3').trim(),
    bucket: (dbBucket || process.env.S3_BUCKET_NAME || '').trim(),
    accessKeyId: (dbAccessKey || process.env.S3_ACCESS_KEY_ID || '').trim(),
    secretAccessKey: (dbSecretKey || process.env.S3_SECRET_ACCESS_KEY || '').trim(),
  };
}

function clampNum(raw: string | null, fallback: number, min: number, max: number): number {
  if (!raw) return fallback;
  const n = Number(raw);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export async function getWatermarkShieldConfig(): Promise<WatermarkShieldConfig> {
  const [policy, speed, blur, band, darken, privacyLock, driftText] = await Promise.all([
    getSystemSetting('WATERMARK_SCAN_POLICY'),
    getSystemSetting('WATERMARK_SCAN_SPEED_SEC'),
    getSystemSetting('WATERMARK_BLUR_PX'),
    getSystemSetting('WATERMARK_BAND_PCT'),
    getSystemSetting('WATERMARK_DARKEN_PCT'),
    getSystemSetting('WATERMARK_PRIVACY_LOCK'),
    getSystemSetting('WATERMARK_DRIFT_TEXT_ENABLED'),
  ]);

  const safePolicy: WatermarkShieldConfig['policy'] =
    policy === 'force_all' || policy === 'disabled' ? policy : 'default';

  return {
    policy: safePolicy,
    speedSec: clampNum(speed, 5.4, 2.0, 12.0),
    blurPx: Math.round(clampNum(blur, 20, 8, 32)),
    bandPct: Math.round(clampNum(band, 27, 15, 42)),
    darkenPct: Math.round(clampNum(darken, 72, 45, 100)),
    privacyLock: privacyLock !== 'false',
    driftTextEnabled: driftText !== 'false',
  };
}
