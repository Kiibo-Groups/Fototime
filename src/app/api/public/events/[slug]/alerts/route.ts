import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { normalizeDorsal, normalizeMexicoWhatsApp } from '@/lib/notifications';
import { getWhatsAppConfig } from '@/lib/settings';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const body = await req.json();

    // Simple honeypot against automated bots
    if (typeof body.website === 'string' && body.website.trim().length > 0) {
      return NextResponse.json({ success: true, message: 'Registro recibido.' });
    }

    const event = await prisma.event.findUnique({
      where: { slug },
      select: { id: true, title: true, isPublished: true },
    });

    if (!event || !event.isPublished) {
      return NextResponse.json({ error: 'Evento no encontrado.' }, { status: 404 });
    }

    const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const email = rawEmail ? rawEmail : null;
    const whatsapp = normalizeMexicoWhatsApp(
      typeof body.whatsapp === 'string' ? body.whatsapp : null
    );
    const runnerName =
      typeof body.runnerName === 'string' && body.runnerName.trim()
        ? body.runnerName.trim().slice(0, 80)
        : null;
    const dorsal = normalizeDorsal(typeof body.dorsal === 'string' ? body.dorsal : null);

    if (email && !EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { error: 'Por favor ingresa un correo electrónico válido.' },
        { status: 400 }
      );
    }

    const waConfig = await getWhatsAppConfig();

    if (!email && !whatsapp) {
      return NextResponse.json(
        { error: 'Ingresa tu correo electrónico para poder avisarte cuando estén tus fotos.' },
        { status: 400 }
      );
    }

    if (!email && whatsapp && !waConfig.enabled) {
      return NextResponse.json(
        {
          error:
            'Por ahora el canal automático activo es correo electrónico. Ingresa tu correo (puedes dejar también tu WhatsApp como respaldo).',
        },
        { status: 400 }
      );
    }

    // Deduplicate: 1 subscription per (event, contact, dorsal)
    const matchConditions = [];
    if (email) matchConditions.push({ email });
    if (whatsapp) matchConditions.push({ whatsapp });

    const existing = await prisma.photoAlertSubscription.findFirst({
      where: {
        eventId: event.id,
        dorsal,
        OR: matchConditions,
      },
    });

    if (existing) {
      if (existing.notifiedAt) {
        return NextResponse.json({
          success: true,
          alreadyNotified: true,
          dorsal,
          message:
            'Ya te enviamos un aviso para este evento. Puedes buscar tus fotos directamente arriba.',
        });
      }

      // Update any additional contact info while still pending
      await prisma.photoAlertSubscription.update({
        where: { id: existing.id },
        data: {
          email: email || existing.email,
          whatsapp: whatsapp || existing.whatsapp,
          runnerName: runnerName || existing.runnerName,
          emailStatus: email || existing.email ? 'PENDING' : 'SKIPPED',
          whatsappStatus: (whatsapp || existing.whatsapp) && waConfig.enabled ? 'PENDING' : 'SKIPPED',
        },
      });

      return NextResponse.json({
        success: true,
        alreadySubscribed: true,
        dorsal,
        whatsappChannelActive: waConfig.enabled,
        message:
          dorsal === 'GENERAL'
            ? 'Tu registro ya estaba activo. Te enviaremos un único aviso cuando la galería esté lista.'
            : `Tu registro para el corredor #${dorsal} ya estaba activo. Te avisaremos en cuanto estén listas tus fotos.`,
      });
    }

    const created = await prisma.photoAlertSubscription.create({
      data: {
        eventId: event.id,
        dorsal,
        runnerName,
        email,
        whatsapp,
        emailStatus: email ? 'PENDING' : 'SKIPPED',
        whatsappStatus: whatsapp && waConfig.enabled ? 'PENDING' : 'SKIPPED',
      },
      select: { id: true, dorsal: true },
    });

    return NextResponse.json(
      {
        success: true,
        subscriptionId: created.id,
        dorsal: created.dorsal,
        whatsappChannelActive: waConfig.enabled,
        message:
          created.dorsal === 'GENERAL'
            ? '¡Listo! Te enviaremos un único aviso en cuanto la galería de este evento esté publicada.'
            : `¡Listo! Te enviaremos un aviso con enlace directo para el corredor #${created.dorsal} en cuanto suban las fotos.`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error in POST /api/public/events/[slug]/alerts:', error);
    return NextResponse.json(
      { error: 'No se pudo guardar tu solicitud de aviso.' },
      { status: 500 }
    );
  }
}
