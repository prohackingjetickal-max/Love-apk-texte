import React, {useState} from 'react';
import {Bell, BellRing, Heart, Volume2} from 'lucide-react';
import {HUG_KINDS} from '../data/gameContent';
import {requestNotificationPermission, triggerTapVibration} from '../utils/feedback';
import {LIMITS, type CoupleRoom, type HugAttention, type HugKind} from '../types';

interface HugsModuleProps {
  couple: CoupleRoom;
  currentUid: string;
  attentions: HugAttention[];
  onSendAttention: (kind: HugKind, message: string) => Promise<void>;
}

export const HugsModule: React.FC<HugsModuleProps> = ({
  couple,
  currentUid,
  attentions,
  onSendAttention,
}) => {
  const [selectedKind, setSelectedKind] = useState<HugKind>('calin');
  const [customMessage, setCustomMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sentConfirmation, setSentConfirmation] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);
  const [notifStatus, setNotifStatus] = useState<string>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const partnerName =
    currentUid === couple.user1Id
      ? couple.user2Name || 'Partenaire'
      : couple.user1Name || 'Partenaire';
  const isPaired = couple.status === 'paired' && Boolean(couple.user2Id);

  const handleEnableNotifications = async () => {
    const res = await requestNotificationPermission();
    setNotifStatus(res);
  };

  const handleSend = async (kind: HugKind, msgOverride?: string) => {
    if (!isPaired || sending) return;
    const preset = HUG_KINDS.find((k) => k.kind === kind);
    const finalMessage = (msgOverride ?? customMessage).trim() || preset?.defaultMsg || '';
    setSending(true);
    triggerTapVibration();
    try {
      await onSendAttention(kind, finalMessage.slice(0, LIMITS.HUG_MESSAGE_MAX));
      setCustomMessage('');
      setSentConfirmation(`Sonnerie et attention envoyées à ${partnerName} !`);
      setTimeout(() => setSentConfirmation(null), 2400);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E6DCD8] rounded-3xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-2xl sm:text-3xl font-semibold text-[#1C1719]">
                La Boîte à Câlins
              </h2>

              {notifStatus !== 'granted' && notifStatus !== 'unsupported' && (
                <button
                  type="button"
                  onClick={() => void handleEnableNotifications()}
                  className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-[#E6DCD8] bg-[#FAF8F6] px-3.5 py-2 text-xs font-medium text-[#1C1719] hover:bg-[#F5EFEA] cursor-pointer"
                >
                  <Bell className="w-4 h-4 text-[#9E1F3E]" />
                  <span>Activer les alertes push</span>
                </button>
              )}
              {notifStatus === 'granted' && (
                <span className="inline-flex items-center gap-1.5 text-xs text-emerald-800">
                  <BellRing className="w-3.5 h-3.5" />
                  Notifications actives
                </span>
              )}
            </div>

            <p className="text-sm text-[#5E5256] leading-relaxed mb-6">
              D’un simple toucher, fais vibrer et sonner le téléphone de {partnerName} avec ta sonnerie choisie et une pluie de cœurs animée.
            </p>

            {!isPaired ? (
              <div className="bg-[#FAF8F6] border border-[#E6DCD8] rounded-2xl p-5 text-sm text-[#5E5256]">
                Dès que ton partenaire aura saisi votre code de parrainage, tu pourras lui envoyer des câlins et bisous magiques en direct.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-3">
                  {HUG_KINDS.map((item) => {
                    const active = selectedKind === item.kind;
                    return (
                      <button
                        key={item.kind}
                        type="button"
                        onClick={() => setSelectedKind(item.kind)}
                        className={`min-h-[60px] rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#9E1F3E]/8 border-[#9E1F3E]'
                            : 'bg-[#FAF8F6] border-[#E6DCD8] hover:border-[#9E1F3E]/50'
                        }`}
                      >
                        <p className="text-sm font-semibold text-[#1C1719]">{item.label}</p>
                        <p className="text-xs text-[#5E5256] mt-0.5">{item.subtitle}</p>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5E5256] mb-1.5">
                    Message doux (optionnel)
                  </label>
                  <input
                    type="text"
                    maxLength={LIMITS.HUG_MESSAGE_MAX}
                    value={customMessage}
                    onChange={(e) => setCustomMessage(e.target.value)}
                    placeholder="Ex. Hâte de te retrouver ce soir..."
                    className="w-full min-h-[44px] rounded-xl border border-[#E6DCD8] bg-[#FAF8F6] px-4 text-sm focus:outline-none focus:border-[#9E1F3E]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => void handleSend(selectedKind)}
                    className="flex-1 min-h-[52px] inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#9E1F3E] text-white text-base font-semibold px-6 py-3 hover:bg-[#841833] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Heart className="w-5 h-5 fill-current" />
                    <span>
                      {sending
                        ? 'Envoi en cours...'
                        : HUG_KINDS.find((k) => k.kind === selectedKind)?.label ?? 'Envoyer un câlin'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() =>
                      void handleSend('battement', 'Je fais sonner et vibrer ton téléphone pour toi !')
                    }
                    title="Faire sonner et vibrer son appareil"
                    className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[#E6DCD8] bg-white px-5 text-sm font-medium text-[#1C1719] hover:bg-[#F5EFEA] cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4 text-[#9E1F3E]" />
                    <span>Faire sonner &amp; vibrer</span>
                  </button>
                </div>

                {sentConfirmation && (
                  <p className="text-sm font-medium text-emerald-800">{sentConfirmation}</p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-3xl overflow-hidden border border-[#E6DCD8] bg-[#F5EFEA] min-h-[260px]">
          {!imgError ? (
            <img
              src="/src/assets/images/lovelink_hug_illustration_1795008714215.jpg"
              alt="Illustration botanique de deux mains entrelacées"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
              <Heart className="w-12 h-12 text-[#9E1F3E] mb-3" />
              <p className="font-editorial text-xl text-[#1C1719]">Bisous magiques</p>
            </div>
          )}
        </div>
      </div>

      {/* Live Timeline */}
      <div className="bg-white border border-[#E6DCD8] rounded-3xl p-6">
        <h3 className="text-lg font-semibold text-[#1C1719] mb-4">
          Historique de vos attentions
        </h3>
        {attentions.length === 0 ? (
          <p className="text-sm text-[#5E5256]">
            Vos câlins et bisous magiques apparaîtront ici en temps réel.
          </p>
        ) : (
          <div className="divide-y divide-[#F0E8E4]">
            {attentions.slice(0, 15).map((item) => {
              const isMine = item.senderUid === currentUid;
              return (
                <div key={item.id} className="py-3.5 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-[#1C1719]">
                      {isMine ? 'Toi' : item.senderName} ·{' '}
                      <span className="text-[#9E1F3E] capitalize">{item.kind}</span>
                    </p>
                    {item.message && (
                      <p className="text-sm text-[#5E5256] mt-0.5">{item.message}</p>
                    )}
                  </div>
                  <span className="font-mono text-xs text-[#6E6065] shrink-0 tabular-nums">
                    {item.createdAt
                      ? item.createdAt.toDate().toLocaleTimeString('fr-FR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'À l’instant'}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
