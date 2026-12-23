import { NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/auth';
import { testStorageConnection } from '@/lib/storage';

export async function POST() {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return NextResponse.json({ error: 'Acceso denegado.' }, { status: 403 });
    }

    const info = await testStorageConnection();
    return NextResponse.json({
      success: true,
      message: `Conexión exitosa al bucket "${info.bucket}" (${info.region}).`,
      info,
    });
  } catch (error: unknown) {
    console.error('Error in POST /api/admin/settings/test-storage:', error);
    const msg =
      error instanceof Error ? error.message : 'No se pudo conectar con DigitalOcean Spaces.';
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
