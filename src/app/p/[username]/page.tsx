import React from 'react';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import StorefrontView from '@/components/StorefrontView';

export const dynamic = 'force-dynamic';

export default async function PhotographerStorefrontPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;

  const photographer = await prisma.user.findUnique({
    where: { username },
    select: {
      name: true,
      username: true,
      avatarUrl: true,
      bio: true,
      instagram: true,
      website: true,
      events: {
        where: { isPublished: true },
        orderBy: { date: 'desc' },
        include: {
          _count: {
            select: { photos: true },
          },
        },
      },
    },
  });

  if (!photographer) {
    notFound();
  }

  return (
    <StorefrontView
      photographer={{
        name: photographer.name,
        username: photographer.username,
        avatarUrl: photographer.avatarUrl,
        bio: photographer.bio,
        instagram: photographer.instagram,
        website: photographer.website,
      }}
      events={photographer.events.map((ev) => ({
        id: ev.id,
        slug: ev.slug,
        title: ev.title,
        description: ev.description,
        category: ev.category,
        date: ev.date.toISOString(),
        location: ev.location,
        coverImage: ev.coverImage,
        pricePerPhoto: Number(ev.pricePerPhoto),
        photosCount: ev._count.photos,
        galleryStatus: ev.galleryStatus,
      }))}
    />
  );
}
