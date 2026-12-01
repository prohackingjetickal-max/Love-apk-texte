import React from 'react';
import {Heart, X} from 'lucide-react';
import type {HugAttention} from '../types';

interface HugOverlayProps {
  attention: HugAttention | null;
  onDismiss: () => void;
}

const KIND_TITLES: Record<HugAttention['kind'], string> = {
  calin: 'Tu viens de recevoir un câlin !',
  bisou: 'Un bisou magique vient d’arriver !',
  battement: 'Son cœur bat pour toi !',
  pensee: 'Une douce pensée pour toi !',
};

export const HugOverlay: React.FC<HugOverlayProps> = ({attention, onDismiss}) => {
  if (!attention) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1719]/65 backdrop-blur-sm p-6"
      role="alertdialog"
      aria-modal="true"
      onClick={onDismiss}
    >
      {/* Subtle floating hearts */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden flex items-end justify-center gap-12 pb-20">
        {[0, 1, 2, 3, 4].map((idx) => (
          <Heart
            key={idx}
            className="w-8 h-8 text-rose-300 fill-rose-300/80 animate-float-up"
            style={{animationDelay: `${idx * 140}ms`}}
          />
        ))}
      </div>

      <div
        className="relative max-w-sm w-full bg-[#FAF8F6] border border-[#E6DCD8] rounded-3xl p-8 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Fermer"
          className="absolute top-4 right-4 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#5E5256] hover:text-[#1C1719] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="w-20 h-20 rounded-full bg-[#9E1F3E]/10 text-[#9E1F3E] flex items-center justify-center mx-auto mb-5">
          <Heart className="w-10 h-10 fill-current animate-heartbeat" />
        </div>

        <p className="text-xs font-medium text-[#9E1F3E] mb-1">
          De la part de {attention.senderName}
        </p>
        <h2 className="font-editorial text-2xl font-semibold text-[#1C1719] mb-3">
          {KIND_TITLES[attention.kind]}
        </h2>
        {attention.message && (
          <p className="text-sm text-[#3F3639] leading-relaxed bg-white border border-[#E6DCD8] rounded-2xl p-4 mb-6">
            « {attention.message} »
          </p>
        )}

        <button
          type="button"
          onClick={onDismiss}
          className="w-full min-h-[46px] rounded-xl bg-[#9E1F3E] text-white text-sm font-semibold px-5 py-2.5 hover:bg-[#841833] cursor-pointer"
        >
          Garder tout près du cœur
        </button>
      </div>
    </div>
  );
};
