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
