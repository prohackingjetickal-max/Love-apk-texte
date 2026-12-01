import React, {useEffect, useRef, useState} from 'react';
import {
  Bell,
  BellRing,
  Download,
  Heart,
  ImagePlus,
  Loader2,
  Phone,
  Send,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import {doc, getDoc, serverTimestamp, writeBatch} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../firebase';
import {
  prepareLosslessImageForChat,
  requestNotificationPermission,
  triggerBlobDownloadFromDataUrl,
  triggerTapVibration,
  type PreparedLosslessMedia,
} from '../utils/feedback';
import {MediaLightboxModal} from './MediaLightboxModal';
import {LIMITS, type ChatMessage, type CoupleRoom} from '../types';

interface ChatModuleProps {
  couple: CoupleRoom;
  currentUid: string;
  currentName: string;
  messages: ChatMessage[];
  onStartCall: (callType: 'audio' | 'video') => void;
  onRingPartner: () => Promise<void>;
}

export const ChatModule: React.FC<ChatModuleProps> = ({
  couple,
  currentUid,
  currentName,
  messages,
  onStartCall,
  onRingPartner,
}) => {
  const [textInput, setTextInput] = useState('');
  const [pendingMedia, setPendingMedia] = useState<PreparedLosslessMedia | null>(null);
  const [preparingMedia, setPreparingMedia] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lightboxMsg, setLightboxMsg] = useState<ChatMessage | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [ringFeedback, setRingFeedback] = useState(false);
  const [notifStatus, setNotifStatus] = useState<string>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const listEndRef = useRef<HTMLDivElement | null>(null);

  const partnerUid = currentUid === couple.user1Id ? couple.user2Id : couple.user1Id;
  const partnerName =
    currentUid === couple.user1Id
      ? couple.user2Name || 'Partenaire'
      : couple.user1Name || 'Partenaire';
  const isPaired = couple.status === 'paired' && Boolean(partnerUid);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [messages.length]);

  const handleEnableNotifications = async () => {
    const res = await requestNotificationPermission();
    setNotifStatus(res);
  };

  const handlePickImage = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setPreparingMedia(true);
    try {
      const prepared = await prepareLosslessImageForChat(file);
      setPendingMedia(prepared);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de préparation de l’image.');
    } finally {
      setPreparingMedia(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPaired || sending || preparingMedia) return;

    const cleanText = textInput.trim().slice(0, LIMITS.CHAT_TEXT_MAX);
    if (!cleanText && !pendingMedia) return;

    setSending(true);
    setErrorMsg(null);
    triggerTapVibration();

    try {
      const messageId = `msg_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      const batch = writeBatch(db);

      if (pendingMedia) {
        pendingMedia.chunks.forEach((chunkStr, idx) => {
          const chunkId = `${pendingMedia.mediaId}_${idx}`;
          batch.set(doc(db, 'couples', couple.id, 'mediaChunks', chunkId), {
            id: chunkId,
            mediaId: pendingMedia.mediaId,
            chunkIndex: idx,
            senderUid: currentUid,
            data: chunkStr,
            createdAt: serverTimestamp(),
          });
        });
      }

      batch.set(doc(db, 'couples', couple.id, 'messages', messageId), {
        id: messageId,
        senderUid: currentUid,
        senderName: currentName,
        recipientUid: partnerUid,
        text: cleanText,
        mediaId: pendingMedia?.mediaId ?? '',
        mediaName: pendingMedia?.mediaName ?? '',
        mediaMime: pendingMedia?.mediaMime ?? '',
        mediaThumb: pendingMedia?.mediaThumb ?? '',
        mediaWidth: pendingMedia?.mediaWidth ?? 0,
        mediaHeight: pendingMedia?.mediaHeight ?? 0,
        mediaChunkCount: pendingMedia?.chunks.length ?? 0,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setTextInput('');
      setPendingMedia(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `couples/${couple.id}/messages`);
    } finally {
      setSending(false);
    }
  };

  const handleDirectDownload = async (msg: ChatMessage) => {
    if (!msg.mediaId || downloadingId) return;
    setDownloadingId(msg.id);
    try {
      const snaps = await Promise.all(
        Array.from({length: msg.mediaChunkCount}, (_, idx) =>
          getDoc(doc(db, 'couples', couple.id, 'mediaChunks', `${msg.mediaId}_${idx}`)),
        ),
      );
      const fullUrl = snaps.map((s) => (s.exists() ? (s.data().data as string) : '')).join('');
      if (fullUrl) {
        triggerBlobDownloadFromDataUrl(fullUrl, msg.mediaName || 'photo-lovelink.png');
      } else if (msg.mediaThumb) {
        triggerBlobDownloadFromDataUrl(msg.mediaThumb, msg.mediaName || 'photo-lovelink.jpg');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `couples/${couple.id}/mediaChunks`);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleTriggerRing = async () => {
    if (!isPaired) return;
    await onRingPartner();
    setRingFeedback(true);
    setTimeout(() => setRingFeedback(false), 2000);
  };

  return (
    <div className="space-y-4">
      {/* Discussion Header with Audio/Video Calls & Ring button */}
      <div className="bg-white border border-[#E6DCD8] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-[#1C1719]">
            Discussion avec {partnerName}
          </h2>
          <p className="text-xs text-[#5E5256] mt-0.5">
            Messages instantanés, appels audio/vidéo et photos en qualité d’origine
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {notifStatus !== 'granted' && notifStatus !== 'unsupported' && (
            <button
              type="button"
              onClick={() => void handleEnableNotifications()}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[#E6DCD8] bg-[#FAF8F6] px-3.5 py-2 text-xs font-medium text-[#1C1719] hover:bg-[#F5EFEA] cursor-pointer"
            >
              <Bell className="w-4 h-4 text-[#9E1F3E]" />
              <span>Alertes hors app</span>
            </button>
          )}
          {notifStatus === 'granted' && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-800 mr-1">
              <BellRing className="w-3.5 h-3.5" />
              Alertes actives
            </span>
          )}

          <button
            type="button"
            disabled={!isPaired}
            onClick={() => void handleTriggerRing()}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[#E6DCD8] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1719] hover:bg-[#F5EFEA] disabled:opacity-50 cursor-pointer"
          >
            <Volume2 className="w-4 h-4 text-[#9E1F3E]" />
            <span>{ringFeedback ? 'Sonnerie envoyée !' : 'Faire sonner'}</span>
          </button>

          <button
            type="button"
            disabled={!isPaired}
            onClick={() => onStartCall('audio')}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#1C1719] text-white px-4 py-2 text-xs font-semibold hover:bg-[#332A2D] disabled:opacity-50 cursor-pointer"
          >
            <Phone className="w-4 h-4" />
            <span>Appeler</span>
          </button>

          <button
            type="button"
            disabled={!isPaired}
            onClick={() => onStartCall('video')}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#9E1F3E] text-white px-4 py-2 text-xs font-semibold hover:bg-[#841833] disabled:opacity-50 cursor-pointer"
          >
            <Video className="w-4 h-4" />
            <span>Vidéo</span>
          </button>
        </div>
      </div>

      {!isPaired ? (
        <div className="bg-white border border-[#E6DCD8] rounded-3xl p-8 text-center">
          <Heart className="w-8 h-8 text-[#9E1F3E] mx-auto mb-3" />
          <p className="text-sm text-[#5E5256]">
            Partage ton code de parrainage sur l’accueil pour démarrer votre discussion et vos appels à deux.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E6DCD8] rounded-3xl flex flex-col h-[540px] sm:h-[600px] overflow-hidden">
          {/* Messages Thread */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-[#FAF8F6]/60">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <p className="font-editorial text-xl text-[#1C1719] mb-1">
                  Votre fil privé est prêt
                </p>
                <p className="text-sm text-[#5E5256] max-w-sm">
                  Écris un mot doux ou partage une photo sans compression. Clique sur n’importe quelle image pour la voir en grand et la télécharger intacte.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.senderUid === currentUid;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] sm:max-w-[70%] rounded-2xl px-4 py-3 ${
                        isMine
                          ? 'bg-[#9E1F3E] text-white'
                          : 'bg-white border border-[#E6DCD8] text-[#1C1719]'
                      }`}
                    >
                      {msg.mediaThumb && (
                        <div className="mb-2 space-y-2">
                          <button
                            type="button"
                            onClick={() => setLightboxMsg(msg)}
                            className="block rounded-xl overflow-hidden border border-black/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E1F3E] cursor-pointer group relative"
                          >
                            <img
                              src={msg.mediaThumb}
                              alt={msg.mediaName || 'Photo partagée'}
                              referrerPolicy="no-referrer"
                              className="max-h-72 w-auto object-cover group-hover:opacity-95 transition-opacity"
                            />
                          </button>
                          <div className="flex items-center justify-between gap-3 text-[11px] opacity-90">
                            <span className="font-mono tabular-nums">
                              {msg.mediaWidth}×{msg.mediaHeight} px
                            </span>
                            <button
                              type="button"
                              disabled={downloadingId === msg.id}
                              onClick={() => void handleDirectDownload(msg)}
                              className={`inline-flex items-center gap-1 font-semibold underline cursor-pointer ${
                                isMine ? 'text-white' : 'text-[#9E1F3E]'
                              }`}
                            >
                              {downloadingId === msg.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Download className="w-3 h-3" />
                              )}
                              <span>Télécharger</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {msg.text && (
                        <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                          {msg.text}
                        </p>
                      )}
                    </div>
                    <span className="text-[11px] text-[#6E6065] mt-1 px-1 font-mono tabular-nums">
                      {isMine ? 'Toi' : msg.senderName} ·{' '}
                      {msg.createdAt
                        ? msg.createdAt.toDate().toLocaleTimeString('fr-FR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Envoi...'}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={listEndRef} />
          </div>

          {/* Pending Image Preview */}
          {pendingMedia && (
            <div className="px-4 py-2.5 bg-[#F5EFEA] border-t border-[#E6DCD8] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={pendingMedia.mediaThumb}
                  alt="Aperçu avant envoi"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-lg object-cover border border-[#E6DCD8]"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#1C1719] truncate">
                    {pendingMedia.mediaName}
                  </p>
                  <p className="text-[11px] text-[#5E5256] font-mono tabular-nums">
                    {pendingMedia.mediaWidth}×{pendingMedia.mediaHeight} px · Sans perte
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingMedia(null)}
                aria-label="Retirer l'image"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5E5256] hover:text-[#1C1719] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {errorMsg && (
            <p className="px-4 py-2 text-xs text-red-700 bg-red-50 border-t border-red-200">
              {errorMsg}
            </p>
          )}

          {/* Composer */}
          <form
            onSubmit={handleSend}
            className="p-3 sm:p-4 bg-white border-t border-[#E6DCD8] flex items-center gap-2.5"
          >
            <label className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E6DCD8] bg-[#FAF8F6] text-[#9E1F3E] hover:bg-[#F5EFEA] cursor-pointer shrink-0">
              {preparingMedia ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <ImagePlus className="w-5 h-5" />
              )}
              <span className="sr-only">Envoyer une photo haute qualité</span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  void handlePickImage(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>

            <input
              type="text"
              maxLength={LIMITS.CHAT_TEXT_MAX}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={`Écris à ${partnerName}...`}
              className="flex-1 min-h-[44px] rounded-xl border border-[#E6DCD8] bg-[#FAF8F6] px-4 text-sm focus:outline-none focus:border-[#9E1F3E]"
            />

            <button
              type="submit"
              disabled={sending || preparingMedia || (!textInput.trim() && !pendingMedia)}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9E1F3E] text-white px-4 py-2.5 text-sm font-semibold hover:bg-[#841833] disabled:opacity-50 cursor-pointer shrink-0"
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">Envoyer</span>
            </button>
          </form>
        </div>
      )}

      <MediaLightboxModal
        coupleId={couple.id}
        message={lightboxMsg}
        onClose={() => setLightboxMsg(null)}
      />
    </div>
  );
};
