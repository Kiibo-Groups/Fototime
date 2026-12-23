import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getMercadoPagoConfig } from '@/lib/settings';

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;

    const order = await prisma.order.findUnique({
      where: { downloadToken: token },
      include: {
        event: {
          select: {
            id: true,
            title: true,
            slug: true,
            location: true,
          },
        },
        items: {
          include: {
            photo: {
              select: {
                id: true,
                previewUrl: true,
                dorsal: true,
                width: true,
                height: true,
                downloads: true,
              },
            },
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Orden no encontrada.' }, { status: 404 });
    }

    const isPaid = order.status === 'PAID';
    const mpConfig = await getMercadoPagoConfig();
    const sandboxModeAvailable = order.gateway === 'mercadopago' && !mpConfig.accessToken;

    return NextResponse.json({
      order: {
        id: order.id,
        status: order.status,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        totalAmount: Number(order.totalAmount),
        discountAmount: Number(order.discountAmount),
        gateway: order.gateway,
        downloadToken: order.downloadToken,
        createdAt: order.createdAt.toISOString(),
        event: order.event,
        sandboxModeAvailable,
        items: order.items.map((item) => ({
          photoId: item.photo.id,
          previewUrl: item.photo.previewUrl,
          dorsal: item.photo.dorsal,
          width: item.photo.width,
          height: item.photo.height,
          unitPrice: Number(item.unitPrice),
          downloadUrl: isPaid ? `/api/download/${order.downloadToken}/${item.photo.id}` : null,
        })),
      },
    });
  } catch (error) {
    console.error('Error in GET /api/orders/[token]:', error);
    return NextResponse.json({ error: 'Error al consultar la orden.' }, { status: 500 });
  }
}
