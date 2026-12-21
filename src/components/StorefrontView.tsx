'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Camera, Calendar, MapPin, Globe, Instagram, ArrowRight, Sparkles } from 'lucide-react';
import { useTranslation } from '@/i18n/LanguageContext';

interface StorefrontEvent {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category: string;
  date: string;
  location: string;
  coverImage: string | null;
  pricePerPhoto: number;
  photosCount: number;
  galleryStatus?: 'COMING_SOON' | 'READY';
}

interface StorefrontProps {
  photographer: {
    name: string;
    username: string | null;
    avatarUrl: string | null;
    bio: string | null;
    instagram: string | null;
    website: string | null;
  };
  events: StorefrontEvent[];
}

export default function StorefrontView({ photographer, events }: StorefrontProps) {
  const { t } = useTranslation();

  return (
    <div className="min-h-[100dvh] pb-16 sm:pb-24">
      {/* Photographer Banner */}
      <section className="relative border-b border-white/[0.08] bg-gradient-to-b from-amber-500/10 via-[#0e1017] to-[#090a0f] py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl flex flex-col sm:flex-row items-center sm:items-start gap-5 sm:gap-6">
          <div className="relative h-20 w-20 sm:h-24 sm:w-24 shrink-0 overflow-hidden rounded-2xl border-2 border-amber-400/50 bg-zinc-900 shadow-xl">
            <Image
              src={
                photographer.avatarUrl ||
                'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80'
              }
              alt={photographer.name}
              fill
              className="object-cover"
            />
          </div>

          <div className="text-center sm:text-left flex-1">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-0.5 text-[11px] font-bold text-amber-400">
              <Sparkles className="h-3 w-3" />
              <span>
                {t.storefront.officialPhotographer} • @{photographer.username}
              </span>
            </div>

            <h1 className="mt-2 font-display text-2xl sm:text-4xl font-extrabold text-white">
              {photographer.name}
            </h1>

            <p className="mt-2 max-w-2xl text-sm text-gray-300 leading-relaxed">
              {photographer.bio || t.home.lead}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center sm:justify-start gap-3 text-xs">
              {photographer.instagram && (
                <a
                  href={
                    photographer.instagram.startsWith('http')
                      ? photographer.instagram
                      : `https://instagram.com/${photographer.instagram.replace(/^@/, '')}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-gray-200 hover:border-amber-400/40 hover:text-amber-300 transition"
                >
                  <Instagram className="h-3.5 w-3.5 text-amber-400" />
                  <span>{photographer.instagram}</span>
                </a>
              )}

              {photographer.website && (
                <a
                  href={photographer.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-gray-200 hover:border-amber-400/40 hover:text-amber-300 transition"
                >
                  <Globe className="h-3.5 w-3.5 text-amber-400" />
                  <span>{t.storefront.website}</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Published Albums Grid */}
      <section className="mx-auto max-w-6xl px-4 py-8 sm:py-12 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-display text-xl font-bold text-white">
            {t.storefront.publishedAlbums} ({events.length})
          </h2>
        </div>

        {events.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-12 text-center">
            <Camera className="mx-auto h-10 w-10 text-gray-600 mb-3" />
            <h3 className="text-base font-bold text-white">{t.storefront.noAlbumsTitle}</h3>
            <p className="mt-1 text-xs text-gray-400">{t.storefront.noAlbumsDesc}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <Link
                key={event.id}
                href={`/evento/${event.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-zinc-900/60 shadow-lg transition-all duration-300 hover:-translate-y-1 hover:border-amber-500/40 hover:shadow-2xl hover:shadow-amber-500/10"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-black">
                  <Image
                    src={
                      event.coverImage ||
                      'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?w=1200&auto=format&fit=crop&q=80'
                    }
                    alt={event.title}
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />

                  <span className="absolute top-3 left-3 rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold text-black shadow">
                    {event.category}
                  </span>

                  {(event.galleryStatus === 'COMING_SOON' || event.photosCount === 0) && (
                    <span className="absolute top-3 right-3 rounded-full border border-sky-400/40 bg-sky-500/90 px-2.5 py-0.5 text-[10px] font-extrabold text-black shadow">
                      🔔 Próximamente · Pedir aviso
                    </span>
                  )}

                  <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-xs text-gray-200 backdrop-blur-md">
                    <Camera className="h-3 w-3 text-amber-400" />
                    <span>
                      {event.photosCount > 0
                        ? `${event.photosCount.toLocaleString('es-MX')} ${t.common.photos}`
                        : 'En preparación'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <h3 className="font-display text-base font-bold text-white group-hover:text-amber-400 transition-colors">
                      {event.title}
                    </h3>
                    {event.description && (
                      <p className="mt-1 text-xs text-gray-400 line-clamp-2">{event.description}</p>
                    )}

                    <div className="mt-3 space-y-1 text-[11px] text-gray-400">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-amber-400" />
                        <span>{new Date(event.date).toLocaleDateString('es-MX')}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-amber-400" />
                        <span className="truncate">{event.location}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 border-t border-white/[0.06] pt-3.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-amber-400">
                      ${event.pricePerPhoto.toLocaleString('es-MX')} MXN {t.common.perPhoto}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-gray-200 group-hover:text-amber-300">
                      {t.storefront.viewPhotos} <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
