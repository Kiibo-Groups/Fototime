'use client';

import React, { useState, useMemo, use, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Search,
  ScanFace,
  Clock,
  ArrowLeft,
  Calendar,
  MapPin,
  Camera,
  ShoppingBag,
  FilterX,
} from 'lucide-react';
import { EventItem, Photo } from '@/lib/types';
import WatermarkedPhoto from '@/components/WatermarkedPhoto';
import LightboxModal from '@/components/LightboxModal';
import FaceSearchModal from '@/components/FaceSearchModal';
import { useCart } from '@/context/CartContext';
import { useTranslation } from '@/i18n/LanguageContext';

export default function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { t } = useTranslation();
  const resolvedParams = use(params);

  const [event, setEvent] = useState<EventItem | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState(false);

  const [dorsalSearch, setDorsalSearch] = useState('');
  const [selectedTimeRange, setSelectedTimeRange] = useState('ALL');
  const [isFaceModalOpen, setIsFaceModalOpen] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<Photo | null>(null);

  const { addFullAlbumToCart, formatCurrency } = useCart();

  useEffect(() => {
    setLoading(true);
    fetch(`/api/public/events/${encodeURIComponent(resolvedParams.slug)}`, { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) {
          setNotFoundError(true);
          return;
        }
        const data = await res.json();
        setEvent(data.event);
        setPhotos(data.photos || []);
      })
      .catch(() => setNotFoundError(true))
      .finally(() => setLoading(false));
  }, [resolvedParams.slug]);

  const filteredPhotos = useMemo(() => {
    return photos.filter((p) => {
      if (dorsalSearch.trim() && p.dorsal !== dorsalSearch.trim()) {
        return false;
      }

      if (selectedTimeRange !== 'ALL') {
        if (!p.capturedAt) return false;
        const [start, end] = selectedTimeRange.split('-');
        if (p.capturedAt < start || p.capturedAt > end) {
          return false;
        }
      }

      return true;
    });
  }, [photos, dorsalSearch, selectedTimeRange]);

  const handleResetFilters = () => {
    setDorsalSearch('');
    setSelectedTimeRange('ALL');
  };

  const handleBuyAll = () => {
    if (!event) return;
    addFullAlbumToCart(photos, event);
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-xs text-gray-400">
        <div className="flex items-center gap-2">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
          <span>Cargando galería oficial...</span>
        </div>
      </div>
    );
  }

  if (notFoundError || !event) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <Camera className="mx-auto h-12 w-12 text-gray-600 mb-3" />
        <h1 className="font-display text-2xl font-bold text-white">Evento no encontrado</h1>
        <p className="mt-2 text-xs text-gray-400">
          Es posible que este álbum aún no esté publicado o el enlace haya cambiado.
        </p>
        <Link
          href="/explorar"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-black"
        >
          <ArrowLeft className="h-4 w-4" /> Volver a Explorar
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-24">
      {/* Event Header Banner */}
      <div className="relative border-b border-white/[0.08] bg-zinc-950">
        <div className="absolute inset-0 h-80 overflow-hidden opacity-30">
          <Image
            src={event.coverImage}
            alt={event.title}
            fill
            className="object-cover blur-md"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#090a0f]/80 to-[#090a0f]" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 pt-8 pb-8 sm:px-6 lg:px-8">
          <Link
            href="/explorar"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-white transition mb-6"
          >
            <ArrowLeft className="h-4 w-4" /> {t.gallery.backToCatalog}
          </Link>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-3xl">
              <span className="rounded-full bg-amber-500/20 border border-amber-500/30 px-3 py-1 text-xs font-bold text-amber-400">
                {event.category}
              </span>
              <h1 className="mt-3 font-display text-3xl font-extrabold text-white sm:text-4xl">
                {event.title}
              </h1>
              {event.description && (
                <p className="mt-2 text-sm text-gray-300 leading-relaxed">
                  {event.description}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-gray-400">
                <span className="flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-amber-400" /> {event.date}
                </span>
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-amber-400" /> {event.location}
                </span>
                <span className="flex items-center gap-1.5">
                  <Camera className="h-4 w-4 text-amber-400" /> {event.photoCount.toLocaleString()} {t.gallery.photosAvailable}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-3 w-full md:w-auto">
              <Link
                href={`/p/${event.photographer.username}`}
                className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 backdrop-blur-md hover:border-amber-400/40 transition"
              >
                <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full">
                  <Image
                    src={event.photographer.avatar}
                    alt={event.photographer.name}
                    fill
                    className="object-cover"
                  />
                </div>
                <div className="text-left min-w-0">
                  <p className="text-xs text-gray-400">{t.gallery.officialPhotographer}</p>
                  <p className="text-sm font-bold text-white truncate">{event.photographer.name}</p>
                </div>
              </Link>

              {filteredPhotos.length > 0 && (
                <button
                  onClick={handleBuyAll}
                  className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-3 sm:py-2.5 text-xs font-bold text-black shadow-lg shadow-amber-500/20 hover:brightness-110 active:scale-95 transition"
                >
                  <ShoppingBag className="h-4 w-4 stroke-[2.2]" />
                  <span>{t.gallery.buyFullAlbum} ({formatCurrency(event.fullAlbumPrice)})</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Triple Search Toolbar (Mobile-first grid) */}
      <div className="sticky top-16 z-30 border-b border-white/[0.08] bg-[#0c0e14]/95 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-3 sm:py-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              <div className="relative col-span-2 sm:col-span-1 flex items-center">
                <Search className="absolute left-3.5 h-4 w-4 text-amber-400" />
                <input
                  type="text"
                  placeholder={t.gallery.dorsalPlaceholder}
                  value={dorsalSearch}
                  onChange={(e) => setDorsalSearch(e.target.value)}
                  className="h-11 sm:h-10 rounded-xl border border-white/[0.12] bg-zinc-900/90 pl-10 pr-4 text-xs font-medium text-white placeholder-gray-400 focus:border-amber-500/60 focus:outline-none w-full sm:w-64"
                />
              </div>

              <button
                onClick={() => setIsFaceModalOpen(true)}
                className="flex h-11 sm:h-10 items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.04] px-3 sm:px-4 text-xs font-bold text-white hover:border-amber-500/40 hover:bg-white/[0.08] transition shadow-sm"
              >
                <ScanFace className="h-4 w-4 shrink-0 text-amber-400" />
                <span className="truncate">{t.gallery.faceSearchBtn}</span>
                <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-300 shrink-0">
                  BETA
                </span>
              </button>

              <div className="flex items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.04] px-2.5 sm:px-3 h-11 sm:h-10 min-w-0">
                <Clock className="h-4 w-4 text-amber-400 shrink-0" />
                <select
                  value={selectedTimeRange}
                  onChange={(e) => setSelectedTimeRange(e.target.value)}
                  className="w-full min-w-0 bg-transparent text-xs text-gray-200 focus:outline-none cursor-pointer"
                >
                  <option value="ALL" className="bg-zinc-900">{t.gallery.timeFilterAll}</option>
                  <option value="06:00-09:00" className="bg-zinc-900">{t.gallery.timeFilterStart}</option>
                  <option value="09:00-09:30" className="bg-zinc-900">{t.gallery.timeFilterMid}</option>
                  <option value="09:30-10:00" className="bg-zinc-900">{t.gallery.timeFilterFinish}</option>
                  <option value="10:00-14:00" className="bg-zinc-900">{t.gallery.timeFilterCelebration}</option>
                </select>
              </div>

              {(dorsalSearch || selectedTimeRange !== 'ALL') && (
                <button
                  onClick={handleResetFilters}
                  className="col-span-2 sm:col-span-1 flex h-10 items-center justify-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 text-xs font-medium text-red-300 hover:bg-red-500/20 transition"
                >
                  <FilterX className="h-3.5 w-3.5" /> {t.gallery.clearFilters}
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 text-xs text-gray-400">
              <span>
                {t.gallery.showingCount} <strong className="text-white">{filteredPhotos.length}</strong> {t.common.photos}
              </span>
              <span className="hidden sm:inline text-gray-600">•</span>
              <span className="hidden sm:inline text-emerald-400">
                ⚡ {t.gallery.highResNote}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Photos Grid */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {filteredPhotos.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredPhotos.map((photo) => (
              <WatermarkedPhoto
                key={photo.id}
                photo={photo}
                event={event}
                onOpenLightbox={(p) => setSelectedPhoto(p)}
              />
            ))}
          </div>
        ) : (
          <div className="my-16 rounded-2xl border border-white/[0.08] bg-[#11131a] p-12 text-center">
            <Camera className="mx-auto h-12 w-12 text-gray-600 mb-3" />
            <h3 className="text-base font-bold text-white">
              {photos.length === 0 ? 'Aún no hay fotos subidas en este álbum' : t.gallery.noPhotosTitle}
            </h3>
            <p className="mt-1 text-xs text-gray-400 max-w-md mx-auto">
              {photos.length === 0
                ? 'El fotógrafo todavía está procesando y subiendo las fotografías de este evento.'
                : t.gallery.noPhotosDesc}
            </p>
            {(dorsalSearch || selectedTimeRange !== 'ALL') && (
              <button
                onClick={handleResetFilters}
                className="mt-5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-black hover:bg-amber-400 transition"
              >
                {t.gallery.viewAllPhotos}
              </button>
            )}
          </div>
        )}
      </div>

      <LightboxModal
        photo={selectedPhoto}
        photos={filteredPhotos}
        event={event}
        onClose={() => setSelectedPhoto(null)}
        onSelectPhoto={(p) => setSelectedPhoto(p)}
      />

      <FaceSearchModal
        isOpen={isFaceModalOpen}
        onClose={() => setIsFaceModalOpen(false)}
      />
    </div>
  );
}
