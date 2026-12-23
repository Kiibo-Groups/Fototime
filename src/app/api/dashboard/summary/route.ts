import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }

    const [eventsCount, publishedCount, photosCount, paidAgg, recentOrders] = await Promise.all([
      prisma.event.count({ where: { photographerId: user.id } }),
      prisma.event.count({ where: { photographerId: user.id, isPublished: true } }),
      prisma.photo.count({
        where: { event: { photographerId: user.id } },
      }),
      prisma.order.aggregate({
        where: {
          event: { photographerId: user.id },
          status: 'PAID',
        },
        _count: { id: true },
        _sum: {
          totalAmount: true,
          platformFee: true,
          netAmount: true,
        },
      }),
      prisma.order.findMany({
        where: { event: { photographerId: user.id } },
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: {
          event: { select: { title: true, slug: true } },
          items: {
            include: {
              photo: { select: { dorsal: true } },
            },
          },
        },
      }),
    ]);

    const grossRevenue = Number(paidAgg._sum.totalAmount || 0);
    const platformFeeTotal = Number(paidAgg._sum.platformFee || 0);
    const netRevenue = Number(paidAgg._sum.netAmount || grossRevenue - platformFeeTotal);

    const checklist = {
      step1Payout: Boolean(user.payoutMpAcc || user.payoutStripe || user.clabe),
      step2Brand: Boolean(
        user.watermarkText && user.watermarkText !== 'FOTOTIME • PREVIEW' || user.bio
      ),
      step3FirstAlbum: eventsCount > 0,
      step4UploadPhotos: photosCount > 0,
      step5Published: publishedCount > 0,
    };

    const formattedOrders = recentOrders.map((o) => ({
      id: o.id,
      customerName: o.customerName,
      customerEmail: o.customerEmail,
      eventTitle: o.event.title,
      eventSlug: o.event.slug,
      dorsals: o.items
        .map((it) => it.photo.dorsal)
        .filter((d): d is string => Boolean(d)),
      itemsCount: o.items.length,
      gateway: o.gateway,
      stripePaymentIntentId: o.stripePaymentIntentId,
      stripeDisputeId: o.stripeDisputeId,
      stripeDisputeReason: o.stripeDisputeReason,
      paymentFailureMessage: o.paymentFailureMessage,
      orderType: o.orderType,
      runnerDorsal: o.runnerDorsal,
      totalAmount: Number(o.totalAmount),
      platformFee: Number(o.platformFee),
      netAmount: Number(o.netAmount),
      status: o.status,
      createdAt: o.createdAt.toISOString(),
    }));

    return NextResponse.json({
      stats: {
        albumsCount: eventsCount,
        publishedCount,
        photosCount,
        salesCount: paidAgg._count.id,
        grossRevenue,
        platformFeeTotal,
        netRevenue,
      },
      checklist,
      recentOrders: formattedOrders,
    });
  } catch (error) {
    console.error('Error in GET /api/dashboard/summary:', error);
    return NextResponse.json(
      { error: 'Error al cargar el resumen del panel.' },
      { status: 500 }
    );
  }
}
