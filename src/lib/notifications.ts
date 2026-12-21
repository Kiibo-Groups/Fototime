import { prisma } from '@/lib/db';
import { getEmailConfig, getWhatsAppConfig } from '@/lib/settings';

export function normalizeDorsal(raw?: string | null): string {
  if (!raw) return 'GENERAL';
  const cleaned = raw.trim().replace(/^#+/, '').toUpperCase().slice(0, 24);
  return cleaned || 'GENERAL';
}

export function normalizeMexicoWhatsApp(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 10) return null;
  if (digits.length === 10) return `+52${digits}`;
  if (digits.startsWith('52') && digits.length >= 12) return `+${digits}`;
  return `+${digits}`;
}

export function getPublicBaseUrl(req?: Request): string {
  if (process.env.NEXT_PUBLIC_SITE_URL?.trim()) {
    return process.env.NEXT_PUBLIC_SITE_URL.trim().replace(/\/+$/, '');
  }
  if (req) {
    const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
    const host = forwardedHost || req.headers.get('host') || 'fototime.mx';
    const proto =
      req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ||
      (host.includes('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');
    return `${proto}://${host}`;
  }
  return 'https://fototime.mx';
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildGalleryReadyEmailHtml(params: {
  eventTitle: string;
  eventLocation: string;
  eventDate: string;
  dorsal: string;
  runnerName?: string | null;
  galleryUrl: string;
  runnerPackPrice?: number | null;
}): string {
  const safeTitle = escapeHtml(params.eventTitle);
  const safeLocation = escapeHtml(params.eventLocation);
  const safeDate = escapeHtml(params.eventDate);
  const safeDorsal = escapeHtml(params.dorsal);
  const greeting = params.runnerName?.trim()
    ? `¡Hola ${escapeHtml(params.runnerName.trim())}!`
    : '¡Hola corredor!';
  const hasSpecificDorsal = params.dorsal && params.dorsal !== 'GENERAL';
  const packLine =
    params.runnerPackPrice && params.runnerPackPrice > 0
      ? `<p style="margin:14px 0 0;font-size:13px;color:#fcd34d;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.3);border-radius:10px;padding:10px 14px;">
          🎁 <strong>Paquete “Todas mis fotos” disponible:</strong> llévate todas tus fotos encontradas en un solo pago por <strong>$${params.runnerPackPrice.toLocaleString('es-MX')} MXN</strong> (o compra solo las que prefieras).
         </p>`
      : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>Tus fotos ya están listas — Fototime MX</title>
</head>
<body style="margin:0;padding:0;background-color:#090a0f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f3f4f6;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#090a0f;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#11131a;border:1px solid rgba(255,255,255,0.1);border-radius:20px;overflow:hidden;">
          <tr>
            <td style="padding:24px 28px;border-bottom:1px solid rgba(255,255,255,0.08);background:linear-gradient(135deg,#18150c,#11131a);">
              <span style="display:inline-block;font-size:18px;font-weight:900;letter-spacing:-0.02em;color:#ffffff;">
                FOTO<span style="color:#fbbf24;">TIME</span> <span style="font-size:11px;font-weight:700;color:#fbbf24;border:1px solid rgba(251,191,36,0.4);border-radius:999px;padding:2px 8px;vertical-align:middle;">MX</span>
              </span>
              <p style="margin:8px 0 0;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;color:#fbbf24;">
                Galería oficial publicada
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0;font-size:22px;line-height:1.3;font-weight:800;color:#ffffff;">
                ${greeting} Ya están listas las fotos de ${safeTitle}
              </h1>
              <p style="margin:12px 0 0;font-size:14px;line-height:1.6;color:#d1d5db;">
                Nos pediste avisarte en cuanto la galería estuviera lista. Ya puedes buscar y descargar tus fotografías en alta resolución.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:18px;background-color:#090a0f;border:1px solid rgba(255,255,255,0.08);border-radius:14px;">
                <tr>
                  <td style="padding:14px 16px;font-size:13px;color:#d1d5db;">
                    <div style="margin-bottom:6px;"><strong style="color:#ffffff;">Evento:</strong> ${safeTitle}</div>
                    <div style="margin-bottom:6px;"><strong style="color:#ffffff;">Lugar y fecha:</strong> ${safeLocation} · ${safeDate}</div>
                    ${
                      hasSpecificDorsal
                        ? `<div><strong style="color:#ffffff;">Tu número de corredor:</strong> <span style="display:inline-block;background:#fbbf24;color:#000000;font-weight:800;padding:1px 8px;border-radius:6px;font-size:12px;">#${safeDorsal}</span></div>`
                        : ''
                    }
                  </td>
                </tr>
              </table>

              ${packLine}

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:24px;">
                <tr>
                  <td align="center">
                    <a href="${params.galleryUrl}" style="display:inline-block;background:linear-gradient(90deg,#f59e0b,#fbbf24);color:#000000;font-size:15px;font-weight:800;text-decoration:none;padding:14px 28px;border-radius:12px;">
                      ${hasSpecificDorsal ? `Ver mis fotos (#${safeDorsal})` : 'Ver galería del evento'} →
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:22px 0 0;font-size:11px;line-height:1.5;color:#9ca3af;word-break:break-all;">
                Si el botón no abre, copia y pega este enlace en tu navegador:<br />
                <a href="${params.galleryUrl}" style="color:#fbbf24;">${params.galleryUrl}</a>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;border-top:1px solid rgba(255,255,255,0.08);font-size:11px;color:#6b7280;text-align:center;">
              Este es un aviso único solicitado por ti para este evento en Fototime.mx. No recibirás correos repetidos por nuevas cargas.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendGalleryReadyEmail(params: {
  to: string;
  eventTitle: string;
  eventLocation: string;
  eventDate: string;
  dorsal: string;
  runnerName?: string | null;
  galleryUrl: string;
  runnerPackPrice?: number | null;
}): Promise<{ ok: boolean; status: 'SENT' | 'FAILED'; error?: string }> {
  const { apiKey, from } = await getEmailConfig();

  if (!apiKey) {
    return {
      ok: false,
      status: 'FAILED',
      error: 'RESEND_API_KEY no configurada en SuperAdmin (/portal-control-ft/configuracion).',
    };
  }

  const hasDorsal = params.dorsal && params.dorsal !== 'GENERAL';
  const subject = hasDorsal
    ? `📸 ¡Ya están listas tus fotos (#${params.dorsal}) de ${params.eventTitle}!`
    : `📸 ¡Ya está lista la galería de ${params.eventTitle}!`;

  const html = buildGalleryReadyEmailHtml(params);

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject,
        html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => `HTTP ${res.status}`);
      return { ok: false, status: 'FAILED', error: `Resend error (${res.status}): ${errText.slice(0, 220)}` };
    }

    return { ok: true, status: 'SENT' };
  } catch (err: unknown) {
    return {
      ok: false,
      status: 'FAILED',
      error: err instanceof Error ? err.message : 'Error de red enviando correo.',
    };
  }
}

export async function sendGalleryReadyWhatsApp(params: {
  to: string;
  eventTitle: string;
  dorsal: string;
  runnerName?: string | null;
  galleryUrl: string;
}): Promise<{ ok: boolean; status: 'SENT' | 'FAILED' | 'SKIPPED'; error?: string }> {
  const wa = await getWhatsAppConfig();

  if (!wa.enabled) {
    return {
      ok: false,
      status: 'SKIPPED',
      error: 'WhatsApp Business API en standby.',
    };
  }

  const cleanPhone = params.to.replace(/[^\d]/g, '');

  try {
    if (wa.provider === 'meta_cloud') {
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(wa.phoneNumberId)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${wa.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: cleanPhone,
            type: 'template',
            template: {
              name: wa.templateName,
              language: { code: 'es_MX' },
              components: [
                {
                  type: 'body',
                  parameters: [
                    { type: 'text', text: params.runnerName?.trim() || 'Corredor' },
                    { type: 'text', text: params.eventTitle },
                    { type: 'text', text: params.dorsal === 'GENERAL' ? 'Galería' : `#${params.dorsal}` },
                    { type: 'text', text: params.galleryUrl },
                  ],
                },
              ],
            },
          }),
        }
      );

      if (!res.ok) {
        const errText = await res.text().catch(() => `HTTP ${res.status}`);
        return { ok: false, status: 'FAILED', error: `Meta WhatsApp (${res.status}): ${errText.slice(0, 200)}` };
      }

      return { ok: true, status: 'SENT' };
    }

    if (wa.provider === 'webhook') {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (wa.accessToken) headers.Authorization = `Bearer ${wa.accessToken}`;

      const res = await fetch(wa.webhookUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          to: params.to,
          phoneDigits: cleanPhone,
          eventTitle: params.eventTitle,
          dorsal: params.dorsal,
          runnerName: params.runnerName || null,
          galleryUrl: params.galleryUrl,
          message: `📸 ¡Ya están listas tus fotos de ${params.eventTitle}! Búscalas aquí: ${params.galleryUrl}`,
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => `HTTP ${res.status}`);
        return { ok: false, status: 'FAILED', error: `Webhook WA (${res.status}): ${errText.slice(0, 200)}` };
      }

      return { ok: true, status: 'SENT' };
    }

    return { ok: false, status: 'SKIPPED' };
  } catch (err: unknown) {
    return {
      ok: false,
      status: 'FAILED',
      error: err instanceof Error ? err.message : 'Error enviando WhatsApp.',
    };
  }
}

export async function dispatchEventReadyAlerts(params: {
  eventId: string;
  baseUrl: string;
}) {
  const event = await prisma.event.findUnique({
    where: { id: params.eventId },
    select: {
      id: true,
      slug: true,
      title: true,
      location: true,
      date: true,
      runnerPackPrice: true,
      fullAlbumPrice: true,
    },
  });

  if (!event) {
    throw new Error('Evento no encontrado.');
  }

  const pendingSubs = await prisma.photoAlertSubscription.findMany({
    where: {
      eventId: event.id,
      notifiedAt: null,
    },
    orderBy: { createdAt: 'asc' },
  });

  if (pendingSubs.length === 0) {
    return {
      totalPending: 0,
      notifiedCount: 0,
      emailsSent: 0,
      whatsappSent: 0,
      failedCount: 0,
      errors: [] as string[],
    };
  }

  const eventDateLabel = event.date.toLocaleDateString('es-MX', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const effectivePackPrice = event.runnerPackPrice
    ? Number(event.runnerPackPrice)
    : event.fullAlbumPrice
    ? Number(event.fullAlbumPrice)
    : null;

  let notifiedCount = 0;
  let emailsSent = 0;
  let whatsappSent = 0;
  let failedCount = 0;
  const errors: string[] = [];

  const BATCH_SIZE = 5;
  for (let i = 0; i < pendingSubs.length; i += BATCH_SIZE) {
    const batch = pendingSubs.slice(i, i + BATCH_SIZE);

    await Promise.all(
      batch.map(async (sub) => {
        const galleryUrl =
          sub.dorsal && sub.dorsal !== 'GENERAL'
            ? `${params.baseUrl}/evento/${event.slug}?dorsal=${encodeURIComponent(sub.dorsal)}`
            : `${params.baseUrl}/evento/${event.slug}`;

        let emailStatus: 'SENT' | 'FAILED' | 'SKIPPED' = 'SKIPPED';
        let whatsappStatus: 'SENT' | 'FAILED' | 'SKIPPED' = 'SKIPPED';
        const subErrors: string[] = [];

        if (sub.email) {
          const emailRes = await sendGalleryReadyEmail({
            to: sub.email,
            eventTitle: event.title,
            eventLocation: event.location,
            eventDate: eventDateLabel,
            dorsal: sub.dorsal,
            runnerName: sub.runnerName,
            galleryUrl,
            runnerPackPrice: effectivePackPrice,
          });
          emailStatus = emailRes.status;
          if (emailRes.ok) emailsSent++;
          else if (emailRes.error) subErrors.push(emailRes.error);
        }

        if (sub.whatsapp) {
          const waRes = await sendGalleryReadyWhatsApp({
            to: sub.whatsapp,
            eventTitle: event.title,
            dorsal: sub.dorsal,
            runnerName: sub.runnerName,
            galleryUrl,
          });
          whatsappStatus = waRes.status;
          if (waRes.ok) whatsappSent++;
          else if (waRes.status === 'FAILED' && waRes.error) subErrors.push(waRes.error);
        }

        const delivered = emailStatus === 'SENT' || whatsappStatus === 'SENT';
        if (delivered) {
          notifiedCount++;
        } else {
          failedCount++;
          if (subErrors.length > 0 && errors.length < 5) {
            errors.push(subErrors[0]);
          }
        }

        await prisma.photoAlertSubscription.update({
          where: { id: sub.id },
          data: {
            notifiedAt: delivered ? new Date() : null,
            emailStatus,
            whatsappStatus,
            lastError: subErrors.length > 0 ? subErrors.join(' | ').slice(0, 400) : null,
          },
        });
      })
    );
  }

  return {
    totalPending: pendingSubs.length,
    notifiedCount,
    emailsSent,
    whatsappSent,
    failedCount,
    errors,
  };
}
