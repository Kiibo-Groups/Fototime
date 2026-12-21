import { NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/auth';
import { getPublicBaseUrl, sendGalleryReadyEmail } from '@/lib/notifications';

export async function POST(req: Request) {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return NextResponse.json({ error: 'Acceso denegado.' }, { status: 403 });
    }

    const body = await req.json();
    const to = typeof body.to === 'string' ? body.to.trim().toLowerCase() : admin.email;
    if (!to || !to.includes('@')) {
      return NextResponse.json({ error: 'Ingresa un correo de destino válido.' }, { status: 400 });
    }

    const baseUrl = getPublicBaseUrl(req);
    const result = await sendGalleryReadyEmail({
      to,
      eventTitle: 'Carrera de Prueba Fototime MX',
      eventLocation: 'Ciudad de México',
      eventDate: new Date().toLocaleDateString('es-MX', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
      dorsal: '104',
      runnerName: admin.name,
      galleryUrl: `${baseUrl}/explorar`,
      runnerPackPrice: 490,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error || 'No se pudo enviar el correo de prueba.' }, { status: 502 });
    }

    return NextResponse.json({
      success: true,
      message: `Correo de prueba enviado correctamente a ${to}.`,
    });
  } catch (error) {
    console.error('Error in POST /api/admin/settings/test-email:', error);
    return NextResponse.json({ error: 'Error enviando correo de prueba.' }, { status: 500 });
  }
}
