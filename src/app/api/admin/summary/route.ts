import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdminUser } from '@/lib/auth';

export async function GET() {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return NextResponse.json({ error: 'Acceso denegado.' }, { status: 403 });
    }

    const [
      totalUsers,
      photographersCount,
      bannedUsersCount,
      eventsCount,
      publishedEventsCount,
      photosCount,
      paidAgg,
      pendingCount,
      refundedCount,
      recentOrders,
      recentEvents,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: 'PHOTOGRAPHER' } }),
      prisma.user.count({ where: { isBanned: true } }),
      prisma.event.count(),
      prisma.event.count({ where: { isPublished: true } }),
      prisma.photo.count(),
      prisma.order.aggregate({
        where: { status: 'PAID' },
        _count: { id: true },
        _sum: {
          totalAmount: true,
          platformFee: true,
          netAmount: true,
        },
      }),
      prisma.order.count({ where: { status: 'PENDING' } }),
      prisma.order.count({ where: { status: 'REFUNDED' } }),
      prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: {
          event: {
            select: {
              title: true,
              slug: true,
              photographer: { select: { name: true, email: true } },
            },
          },
          _count: { select: { items: true } },
        },
      }),
      prisma.event.findMany({
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: {
          photographer: { select: { name: true, email: true, username: true } },
          _count: { select: { photos: true, orders: true } },
          alertSubscriptions: { select: { notifiedAt: true } },
        },
      }),
    ]);

    return NextResponse.json({
      kpis: {
        totalUsers,
        photographersCount,
        bannedUsersCount,
        eventsCount,
        publishedEventsCount,
        photosCount,
        paidOrdersCount: paidAgg._count.id,
        pendingOrdersCount: pendingCount,
        refundedOrdersCount: refundedCount,
        gmvTotal: Number(paidAgg._sum.totalAmount || 0),
        platformFeeTotal: Number(paidAgg._sum.platformFee || 0),
        netPayoutsTotal: Number(paidAgg._sum.netAmount || 0),
      },
      recentOrders: recentOrders.map((o) => ({
        id: o.id,
        customerName: o.customerName,
        customerEmail: o.customerEmail,
        eventTitle: o.event.title,
        eventSlug: o.event.slug,
        photographerName: o.event.photographer.name,
        itemsCount: o._count.items,
        totalAmount: Number(o.totalAmount),
        platformFee: Number(o.platformFee),
        netAmount: Number(o.netAmount),
        gateway: o.gateway,
        stripePaymentIntentId: o.stripePaymentIntentId,
        stripeRefundId: o.stripeRefundId,
        stripeDisputeId: o.stripeDisputeId,
        stripeDisputeStatus: o.stripeDisputeStatus,
        stripeDisputeReason: o.stripeDisputeReason,
        paymentFailureMessage: o.paymentFailureMessage,
        orderType: o.orderType,
        runnerDorsal: o.runnerDorsal,
        status: o.status,
        downloadToken: o.downloadToken,
        createdAt: o.createdAt.toISOString(),
      })),
      recentEvents: recentEvents.map((ev) => ({
        id: ev.id,
        slug: ev.slug,
        title: ev.title,
        category: ev.category,
        location: ev.location,
        isPublished: ev.isPublished,
        galleryStatus: ev.galleryStatus,
        pricePerPhoto: Number(ev.pricePerPhoto),
        runnerPackPrice: ev.runnerPackPrice
          ? Number(ev.runnerPackPrice)
          : ev.fullAlbumPrice
          ? Number(ev.fullAlbumPrice)
          : null,
        photographerName: ev.photographer.name,
        photographerUsername: ev.photographer.username,
        photosCount: ev._count.photos,
        ordersCount: ev._count.orders,
        pendingAlertsCount: ev.alertSubscriptions.filter((a) => !a.notifiedAt).length,
        notifiedAlertsCount: ev.alertSubscriptions.filter((a) => Boolean(a.notifiedAt)).length,
        createdAt: ev.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error('Error in GET /api/admin/summary:', error);
    return NextResponse.json({ error: 'Error al cargar KPIs.' }, { status: 500 });
  }
}
