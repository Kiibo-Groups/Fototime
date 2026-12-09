'use client';

import React from 'react';
import { X, Sparkles, Clock, Search } from 'lucide-react';

interface FaceSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFindMatch?: (faceId: string) => void;
}

export default function FaceSearchModal({ isOpen, onClose }: FaceSearchModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#11131a] p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 rounded-lg p-1.5 text-gray-400 hover:bg-white/[0.08] hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Sparkles className="h-7 w-7" />
          </div>

          <span className="mt-4 inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
            BETA • Próximamente
          </span>

          <h3 className="mt-2 text-xl font-bold text-white">Búsqueda Facial con IA</h3>
          <p className="mt-2 text-xs text-gray-400 leading-relaxed">
            Estamos entrenando e integrando nuestro motor biométrico para que encuentres todas tus fotos con una selfie incluso cuando tu dorsal quede tapado.
          </p>
        </div>

        <div className="mt-6 rounded-xl border border-white/[0.08] bg-white/[0.03] p-4 space-y-2 text-xs text-gray-300">
          <p className="font-bold text-white flex items-center gap-1.5">
            <Search className="h-3.5 w-3.5 text-amber-400" /> Mientras tanto, busca al instante por:
          </p>
          <p className="text-[11px] text-gray-400 flex items-center gap-1.5">
            • Tu número de <strong className="text-amber-300">Dorsal</strong> en el buscador superior.
          </p>
          <p className="text-[11px] text-gray-400 flex items-center gap-1.5">
            <Clock className="h-3 w-3 text-amber-400" /> El <strong className="text-amber-300">Horario EXIF</strong> aproximado en que pasaste por la meta.
          </p>
        </div>

        <button
          onClick={onClose}
          className="mt-6 w-full rounded-xl bg-amber-400 py-2.5 text-xs font-bold text-black hover:bg-amber-300 transition"
        >
          Entendido, buscar por Dorsal o Horario
        </button>
      </div>
    </div>
  );
}
