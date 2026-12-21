import { prisma } from '@/lib/db';
import { decryptSecret } from '@/lib/crypto';

export async function getSystemSetting(key: string): Promise<string | null> {
  try {
    const row = await prisma.systemSetting.findUnique({
      where: { key },
    });
    if (!row || !row.value) return null;
    return row.isSecret ? decryptSecret(row.value) : row.value;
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
