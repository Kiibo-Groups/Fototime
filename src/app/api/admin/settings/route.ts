import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdminUser } from '@/lib/auth';
import { decryptSecret, encryptSecret, maskSecret } from '@/lib/crypto';

const SETTING_DEFINITIONS: { key: string; isSecret: boolean; envFallback?: string; defaultVal?: string }[] = [
  { key: 'MERCADOPAGO_MODE', isSecret: false, defaultVal: 'sandbox' },
  { key: 'NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY', isSecret: false, envFallback: 'NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY' },
  { key: 'MERCADOPAGO_ACCESS_TOKEN', isSecret: true, envFallback: 'MERCADOPAGO_ACCESS_TOKEN' },
  { key: 'MERCADOPAGO_WEBHOOK_SECRET', isSecret: true, envFallback: 'MERCADOPAGO_WEBHOOK_SECRET' },
  { key: 'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY', isSecret: false, envFallback: 'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY' },
  { key: 'STRIPE_SECRET_KEY', isSecret: true, envFallback: 'STRIPE_SECRET_KEY' },
  { key: 'RESEND_API_KEY', isSecret: true, envFallback: 'RESEND_API_KEY' },
  { key: 'EMAIL_FROM', isSecret: false, defaultVal: 'hola@fototime.mx' },
  { key: 'WHATSAPP_PROVIDER', isSecret: false, defaultVal: 'none' },
  { key: 'WHATSAPP_ACCESS_TOKEN', isSecret: true, envFallback: 'WHATSAPP_ACCESS_TOKEN' },
  { key: 'WHATSAPP_PHONE_NUMBER_ID', isSecret: false, envFallback: 'WHATSAPP_PHONE_NUMBER_ID' },
  { key: 'WHATSAPP_TEMPLATE_NAME', isSecret: false, defaultVal: 'fototime_galeria_lista' },
  { key: 'WHATSAPP_WEBHOOK_URL', isSecret: true, envFallback: 'WHATSAPP_WEBHOOK_URL' },
  { key: 'FEE_STARTER_PCT', isSecret: false, defaultVal: '12' },
  { key: 'FEE_PRO_PCT', isSecret: false, defaultVal: '6' },
  { key: 'FEE_AGENCY_PCT', isSecret: false, defaultVal: '3.5' },
];

export async function GET() {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return NextResponse.json({ error: 'Acceso denegado.' }, { status: 403 });
    }

    const rows = await prisma.systemSetting.findMany();
    const rowMap = new Map(rows.map((r) => [r.key, r]));

    const settings: Record<string, { value: string; isSecret: boolean; configured: boolean; source: string }> = {};

    for (const def of SETTING_DEFINITIONS) {
      const dbRow = rowMap.get(def.key);
      if (dbRow && dbRow.value) {
        const plain = dbRow.isSecret ? decryptSecret(dbRow.value) : dbRow.value;
        settings[def.key] = {
          value: def.isSecret ? maskSecret(plain) : plain,
          isSecret: def.isSecret,
          configured: true,
          source: 'database',
        };
      } else {
        const envVal = def.envFallback ? process.env[def.envFallback]?.trim() || '' : '';
        if (envVal) {
          settings[def.key] = {
            value: def.isSecret ? maskSecret(envVal) : envVal,
            isSecret: def.isSecret,
            configured: true,
            source: 'env',
          };
        } else {
          settings[def.key] = {
            value: def.defaultVal || '',
            isSecret: def.isSecret,
            configured: Boolean(def.defaultVal),
            source: 'default',
          };
        }
      }
    }

    return NextResponse.json({ settings });
  } catch (error) {
    console.error('Error in GET /api/admin/settings:', error);
    return NextResponse.json({ error: 'Error al leer configuraciones.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return NextResponse.json({ error: 'Acceso denegado.' }, { status: 403 });
    }

    const body = await req.json();
    const defMap = new Map(SETTING_DEFINITIONS.map((d) => [d.key, d]));

    const updates: Promise<unknown>[] = [];

    for (const [key, rawVal] of Object.entries(body)) {
      const def = defMap.get(key);
      if (!def || typeof rawVal !== 'string') continue;

      const trimmed = rawVal.trim();
      // Skip masked placeholders so untouched secrets aren't overwritten with bullets
      if (def.isSecret && (!trimmed || trimmed.includes('••••'))) {
        continue;
      }

      const storedValue = def.isSecret ? encryptSecret(trimmed) : trimmed;
      updates.push(
        prisma.systemSetting.upsert({
          where: { key },
          update: { value: storedValue, isSecret: def.isSecret },
          create: { key, value: storedValue, isSecret: def.isSecret },
        })
      );
    }

    await Promise.all(updates);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error in PATCH /api/admin/settings:', error);
    return NextResponse.json({ error: 'Error al guardar configuraciones.' }, { status: 500 });
  }
}
