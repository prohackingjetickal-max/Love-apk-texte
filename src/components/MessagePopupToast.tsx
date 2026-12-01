import React from 'react';
import {Image as ImageIcon, MessageCircle, X} from 'lucide-react';
import type {ChatMessage} from '../types';

interface MessagePopupToastProps {
  message: ChatMessage | null;
  onReply: () => void;
  onDismiss: () => void;
}

export const MessagePopupToast: React.FC<MessagePopupToastProps> = ({
  message,
  onReply,
  onDismiss,
}) => {
  if (!message) return null;

  return (
    <div
      className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-50 bg-white border border-[#9E1F3E]/35 rounded-2xl p-4 shadow-2xl flex items-start gap-3.5"
      role="status"
      aria-live="polite"
    >
      <div className="w-10 h-10 rounded-xl bg-[#9E1F3E]/10 text-[#9E1F3E] flex items-center justify-center shrink-0">
        <MessageCircle className="w-5 h-5" />
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-[#9E1F3E]">
          Nouveau message de {message.senderName}
        </p>
        {message.text ? (
          <p className="text-sm text-[#1C1719] mt-0.5 line-clamp-2">{message.text}</p>
        ) : (
          <p className="text-sm text-[#5E5256] mt-0.5 inline-flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5 text-[#9E1F3E]" />
            <span>A envoyé une photo haute qualité</span>
          </p>
        )}

        <div className="mt-2.5 flex items-center gap-2">
          <button
            type="button"
            onClick={onReply}
            className="min-h-[36px] rounded-lg bg-[#9E1F3E] text-white px-3 py-1.5 text-xs font-semibold hover:bg-[#841833] cursor-pointer"
          >
            Répondre
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[36px] rounded-lg border border-[#E6DCD8] px-3 py-1.5 text-xs font-medium text-[#5E5256] hover:text-[#1C1719] cursor-pointer"
          >
            Fermer
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Fermer la notification"
        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#6E6065] hover:text-[#1C1719] cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
