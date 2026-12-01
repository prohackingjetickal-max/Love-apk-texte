import React, {useEffect, useState} from 'react';
import {Download, Loader2, X, ZoomIn, ZoomOut} from 'lucide-react';
import {doc, getDoc} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../firebase';
import {triggerBlobDownloadFromDataUrl} from '../utils/feedback';
import type {ChatMessage} from '../types';

interface MediaLightboxModalProps {
  coupleId: string;
  message: ChatMessage | null;
  onClose: () => void;
}

export const MediaLightboxModal: React.FC<MediaLightboxModalProps> = ({
  coupleId,
  message,
  onClose,
}) => {
  const [fullDataUrl, setFullDataUrl] = useState<string | null>(null);
  const [loadingFull, setLoadingFull] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    if (!message) {
      setFullDataUrl(null);
      setZoomed(false);
      return;
    }

    let cancelled = false;
    setLoadingFull(true);
    setFullDataUrl(null);
    setZoomed(false);

    const loadChunks = async () => {
      try {
        const count = message.mediaChunkCount;
        if (!message.mediaId || count <= 0) {
          setFullDataUrl(message.mediaThumb || null);
          return;
        }

        const chunkIndices = Array.from({length: count}, (_, i) => i);
        const snaps = await Promise.all(
          chunkIndices.map((idx) =>
            getDoc(doc(db, 'couples', coupleId, 'mediaChunks', `${message.mediaId}_${idx}`)),
          ),
        );

        if (cancelled) return;

        const assembled = snaps
          .map((snap) => (snap.exists() ? (snap.data().data as string) : ''))
          .join('');

        setFullDataUrl(assembled || message.mediaThumb || null);
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(
            err,
            OperationType.GET,
            `couples/${coupleId}/mediaChunks/${message.mediaId}`,
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingFull(false);
        }
      }
    };

    void loadChunks();

    return () => {
      cancelled = true;
    };
  }, [coupleId, message]);

  if (!message) return null;

  const displaySrc = fullDataUrl || message.mediaThumb;

  const handleDownload = () => {
    if (!displaySrc) return;
    triggerBlobDownloadFromDataUrl(displaySrc, message.mediaName || 'photo-lovelink.png');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1719]/92 backdrop-blur-md flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Aperçu du média en qualité originale"
    >
      <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-4 border-b border-white/10 text-white">
        <div className="min-w-0">
          <p className="text-sm font-semibold truncate">{message.mediaName || 'Photo partagée'}</p>
          <p className="text-xs text-white/70 font-mono tabular-nums">
            {message.mediaWidth} × {message.mediaHeight} px ·{' '}
            {loadingFull ? 'Chargement pixels originaux...' : 'Qualité originale sans perte'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-medium text-white cursor-pointer"
          >
            {zoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
            <span className="hidden sm:inline">{zoomed ? 'Taille normale' : 'Zoomer'}</span>
          </button>

          <button
            type="button"
            disabled={loadingFull || !fullDataUrl}
            onClick={handleDownload}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#9E1F3E] hover:bg-[#B8294A] disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            {loadingFull ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>Télécharger (Original)</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer l'aperçu"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div
        className="flex-1 overflow-auto flex items-center justify-center p-4 sm:p-8"
        onClick={onClose}
      >
        {displaySrc && (
          <img
            src={displaySrc}
            alt={message.mediaName || 'Photo haute résolution'}
            referrerPolicy="no-referrer"
            onClick={(e) => {
              e.stopPropagation();
              setZoomed((z) => !z);
            }}
            className={`rounded-xl transition-transform duration-200 select-none ${
              zoomed
                ? 'max-w-none max-h-none cursor-zoom-out'
                : 'max-w-full max-h-full object-contain cursor-zoom-in'
            }`}
            style={
              zoomed && message.mediaWidth > 0
                ? {width: `${Math.min(message.mediaWidth, 2400)}px`}
                : undefined
            }
          />
        )}
      </div>
    </div>
  );
};
