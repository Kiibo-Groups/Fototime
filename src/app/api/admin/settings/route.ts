import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdminUser } from '@/lib/auth';
import { encryptSecret, maskSecret, safeDecryptSecret } from '@/lib/crypto';

const SETTING_DEFINITIONS: { key: string; isSecret: boolean; envFallback?: string; defaultVal?: string }[] = [
  // Mercado Pago & Stripe
  { key: 'MERCADOPAGO_MODE', isSecret: false, defaultVal: 'sandbox' },
  { key: 'NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY', isSecret: false, envFallback: 'NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY' },
  { key: 'MERCADOPAGO_ACCESS_TOKEN', isSecret: true, envFallback: 'MERCADOPAGO_ACCESS_TOKEN' },
  { key: 'MERCADOPAGO_WEBHOOK_SECRET', isSecret: true, envFallback: 'MERCADOPAGO_WEBHOOK_SECRET' },
  { key: 'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY', isSecret: false, envFallback: 'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY' },
  { key: 'STRIPE_SECRET_KEY', isSecret: true, envFallback: 'STRIPE_SECRET_KEY' },
  { key: 'STRIPE_WEBHOOK_SECRET', isSecret: true, envFallback: 'STRIPE_WEBHOOK_SECRET' },
  { key: 'STRIPE_THIN_WEBHOOK_SECRET', isSecret: true, envFallback: 'STRIPE_THIN_WEBHOOK_SECRET' },

  // Email & WhatsApp
  { key: 'RESEND_API_KEY', isSecret: true, envFallback: 'RESEND_API_KEY' },
  { key: 'EMAIL_FROM', isSecret: false, defaultVal: 'hola@fototime.mx' },
  { key: 'WHATSAPP_PROVIDER', isSecret: false, defaultVal: 'none' },
  { key: 'WHATSAPP_ACCESS_TOKEN', isSecret: true, envFallback: 'WHATSAPP_ACCESS_TOKEN' },
  { key: 'WHATSAPP_PHONE_NUMBER_ID', isSecret: false, envFallback: 'WHATSAPP_PHONE_NUMBER_ID' },
  { key: 'WHATSAPP_TEMPLATE_NAME', isSecret: false, defaultVal: 'fototime_galeria_lista' },
  { key: 'WHATSAPP_WEBHOOK_URL', isSecret: true, envFallback: 'WHATSAPP_WEBHOOK_URL' },

  // DigitalOcean Spaces (S3)
  { key: 'S3_ENDPOINT', isSecret: false, envFallback: 'S3_ENDPOINT', defaultVal: 'https://sfo3.digitaloceanspaces.com' },
  { key: 'S3_REGION', isSecret: false, envFallback: 'S3_REGION', defaultVal: 'sfo3' },
  { key: 'S3_BUCKET_NAME', isSecret: false, envFallback: 'S3_BUCKET_NAME' },
  { key: 'S3_ACCESS_KEY_ID', isSecret: true, envFallback: 'S3_ACCESS_KEY_ID' },
  { key: 'S3_SECRET_ACCESS_KEY', isSecret: true, envFallback: 'S3_SECRET_ACCESS_KEY' },

  // Platform Fees
  { key: 'FEE_STARTER_PCT', isSecret: false, defaultVal: '12' },
  { key: 'FEE_PRO_PCT', isSecret: false, defaultVal: '6' },
  { key: 'FEE_AGENCY_PCT', isSecret: false, defaultVal: '3.5' },

  // Global Anti-AI Watermark Scanner
  { key: 'WATERMARK_SCAN_POLICY', isSecret: false, defaultVal: 'default' },
  { key: 'WATERMARK_SCAN_SPEED_SEC', isSecret: false, defaultVal: '5.4' },
  { key: 'WATERMARK_BLUR_PX', isSecret: false, defaultVal: '20' },
  { key: 'WATERMARK_BAND_PCT', isSecret: false, defaultVal: '27' },
  { key: 'WATERMARK_DARKEN_PCT', isSecret: false, defaultVal: '72' },
  { key: 'WATERMARK_PRIVACY_LOCK', isSecret: false, defaultVal: 'true' },
  { key: 'WATERMARK_DRIFT_TEXT_ENABLED', isSecret: false, defaultVal: 'true' },
];

export async function GET() {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return NextResponse.json({ error: 'Acceso denegado.' }, { status: 403 });
    }

    const rows = await prisma.systemSetting.findMany();
    const rowMap = new Map(rows.map((r) => [r.key, r]));

    const settings: Record<
      string,
      {
        value: string;
        maskedValue?: string;
        isSecret: boolean;
        configured: boolean;
        needsReentry?: boolean;
        source: string;
      }
    > = {};

    for (const def of SETTING_DEFINITIONS) {
      const dbRow = rowMap.get(def.key);
      if (dbRow && dbRow.value) {
        if (dbRow.isSecret) {
          const dec = safeDecryptSecret(dbRow.value);
          if (dec.ok && dec.value) {
            settings[def.key] = {
              value: maskSecret(dec.value),
              maskedValue: maskSecret(dec.value),
              isSecret: true,
              configured: true,
              needsReentry: false,
              source: 'database',
            };
          } else {
            // Encrypted under a different JWT_SECRET: fall back to env if present, otherwise flag for re-entry without crashing 500
            const envVal = def.envFallback ? process.env[def.envFallback]?.trim() || '' : '';
            settings[def.key] = {
              value: envVal ? maskSecret(envVal) : '',
              maskedValue: envVal ? maskSecret(envVal) : '',
              isSecret: true,
              configured: Boolean(envVal),
              needsReentry: true,
              source: envVal ? 'env_fallback' : 'key_mismatch',
            };
          }
        } else {
          settings[def.key] = {
            value: dbRow.value,
            isSecret: false,
            configured: true,
            source: 'database',
          };
        }
      } else {
        const envVal = def.envFallback ? process.env[def.envFallback]?.trim() || '' : '';
        if (envVal) {
          settings[def.key] = {
            value: def.isSecret ? maskSecret(envVal) : envVal,
            maskedValue: def.isSecret ? maskSecret(envVal) : undefined,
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
    const savedKeys: string[] = [];

    for (const [key, rawVal] of Object.entries(body)) {
      const def = defMap.get(key);
      if (!def || typeof rawVal !== 'string') continue;

      const trimmed = rawVal.trim();
      // Skip empty or masked placeholders for secrets so existing secrets stay untouched
      if (def.isSecret && (!trimmed || trimmed.includes('••••'))) {
        continue;
      }

      const storedValue = def.isSecret ? encryptSecret(trimmed) : trimmed;
      savedKeys.push(key);
      updates.push(
        prisma.systemSetting.upsert({
          where: { key },
          update: { value: storedValue, isSecret: def.isSecret },
          create: { key, value: storedValue, isSecret: def.isSecret },
        })
      );
    }

    await Promise.all(updates);

    return NextResponse.json({ success: true, savedKeys });
  } catch (error) {
    console.error('Error in PATCH /api/admin/settings:', error);
    return NextResponse.json({ error: 'Error al guardar configuraciones.' }, { status: 500 });
  }
}
