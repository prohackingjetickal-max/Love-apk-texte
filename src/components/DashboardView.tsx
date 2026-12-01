import React, {useState} from 'react';
import {
  Calendar,
  Check,
  Copy,
  Dice5,
  Heart,
  HelpCircle,
  Lock,
  MessageCircle,
  Music,
  Pencil,
  Phone,
  Video,
} from 'lucide-react';
import {doc, serverTimestamp, updateDoc} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../firebase';
import {MOOD_OPTIONS} from '../data/gameContent';
import {formatInviteCode} from './PairingScreen';
import {
  LIMITS,
  type AppTab,
  type CoupleRoom,
  type HugAttention,
  type MoodKey,
  type UserProfile,
} from '../types';

interface DashboardViewProps {
  profile: UserProfile;
  partnerProfile: UserProfile | null;
  couple: CoupleRoom;
  recentAttentions: HugAttention[];
  unreadMessages?: number;
  onNavigate: (tab: AppTab) => void;
  onQuickHug: () => Promise<void>;
  onStartCall?: (type: 'audio' | 'video') => void;
  onOpenSettings?: () => void;
}

function computeDaysTogether(dateStr: string): number {
  const start = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(start.getTime())) return 1;
  const now = new Date();
  const diff = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, diff + 1);
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  partnerProfile,
  couple,
  recentAttentions,
  unreadMessages = 0,
  onNavigate,
  onQuickHug,
  onStartCall,
  onOpenSettings,
}) => {
  const [moodNoteInput, setMoodNoteInput] = useState(profile.moodNote || '');
  const [savingMood, setSavingMood] = useState(false);
  const [editingDate, setEditingDate] = useState(false);
  const [dateInput, setDateInput] = useState(couple.anniversaryDate);
  const [copiedCode, setCopiedCode] = useState(false);
  const [hugSentFeedback, setHugSentFeedback] = useState(false);
  const [emblemError, setEmblemError] = useState(false);

  const daysTogether = computeDaysTogether(couple.anniversaryDate);
  const partnerName =
    profile.uid === couple.user1Id
      ? couple.user2Name || 'Ton partenaire'
      : couple.user1Name || 'Ton partenaire';

  const partnerMoodMeta =
    MOOD_OPTIONS.find((m) => m.key === partnerProfile?.mood) ?? MOOD_OPTIONS[0];

  const handleSelectMood = async (mood: MoodKey) => {
    setSavingMood(true);
    try {
      await updateDoc(doc(db, 'userProfiles', profile.uid), {
        firstName: profile.firstName,
        avatarColor: profile.avatarColor,
        mood,
        moodNote: moodNoteInput.trim().slice(0, LIMITS.MOOD_NOTE_MAX),
        moodUpdatedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `userProfiles/${profile.uid}`);
    } finally {
      setSavingMood(false);
    }
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleSelectMood(profile.mood);
  };

  const handleSaveDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateInput)) return;
    try {
      await updateDoc(doc(db, 'couples', couple.id), {
        user1Name: couple.user1Name,
        user2Name: couple.user2Name,
        anniversaryDate: dateInput,
        updatedAt: serverTimestamp(),
      });
      setEditingDate(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `couples/${couple.id}`);
    }
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(formatInviteCode(couple.inviteCode));
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleTapQuickHug = async () => {
    await onQuickHug();
    setHugSentFeedback(true);
    setTimeout(() => setHugSentFeedback(false), 2200);
  };

  return (
    <div className="space-y-8">
      {couple.status === 'waiting' && (
        <div className="bg-white border border-[#9E1F3E]/30 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#9E1F3E]">
              En attente de votre moitié
            </p>
            <h2 className="text-xl font-semibold text-[#1C1719] mt-0.5">
              Partage ce code à {partnerName === 'Ton partenaire' ? 'ton conjoint' : partnerName}
            </h2>
            <p className="text-sm text-[#5E5256] mt-1">
              Dès qu’il entre ce code dans « Rejoindre mon conjoint », vos deux comptes seront liés en temps réel.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="font-mono text-2xl font-semibold tracking-widest text-[#9E1F3E] bg-[#F5EFEA] px-4 py-2.5 rounded-xl tabular-nums">
              {formatInviteCode(couple.inviteCode)}
            </span>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#E6DCD8] bg-white px-4 py-2 text-sm font-medium text-[#1C1719] hover:bg-[#F5EFEA] cursor-pointer"
            >
              {copiedCode ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
              <span>{copiedCode ? 'Copié' : 'Copier'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Hero summary row: Days Counter + Partner Live Mood */}
      <section className="grid lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-white border border-[#E6DCD8] rounded-3xl p-6 sm:p-7 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#6E6065]">
                {couple.user1Name} &amp; {couple.user2Name || 'En attente'}
              </p>
              <div className="mt-3 flex items-baseline gap-3">
                <span className="font-mono text-5xl font-semibold tracking-tight text-[#1C1719] tabular-nums">
                  {daysTogether}
                </span>
                <span className="font-editorial text-xl text-[#5E5256]">
                  {daysTogether > 1 ? 'jours ensemble' : 'jour ensemble'}
                </span>
              </div>
            </div>
            <div className="w-16 h-16 rounded-2xl overflow-hidden border border-[#E6DCD8] bg-[#F5EFEA] shrink-0">
              {!emblemError ? (
                <img
                  src="/src/assets/images/lovelink_board_emblem_1795008713729.jpg"
                  alt="Médaillon souvenir du couple"
                  referrerPolicy="no-referrer"
                  onError={() => setEmblemError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Heart className="w-6 h-6 text-[#9E1F3E]" />
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#F0E8E4]">
            {editingDate ? (
              <form onSubmit={handleSaveDate} className="flex items-center gap-2">
                <input
                  type="date"
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                  className="min-h-[40px] rounded-lg border border-[#E6DCD8] bg-[#FAF8F6] px-3 text-xs font-mono"
                />
                <button
                  type="submit"
                  className="min-h-[40px] rounded-lg bg-[#9E1F3E] text-white px-3 text-xs font-medium cursor-pointer"
                >
                  Enregistrer
                </button>
                <button
                  type="button"
                  onClick={() => setEditingDate(false)}
                  className="min-h-[40px] rounded-lg border border-[#E6DCD8] px-3 text-xs text-[#5E5256] cursor-pointer"
                >
                  Annuler
                </button>
              </form>
            ) : (
              <div className="flex items-center justify-between text-xs text-[#5E5256]">
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-[#9E1F3E]" />
                  Depuis le {couple.anniversaryDate}
                </span>
                <button
                  type="button"
                  onClick={() => setEditingDate(true)}
                  className="inline-flex items-center gap-1 text-[#9E1F3E] font-medium hover:underline cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  <span>Modifier</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Real-time Mood Widget */}
        <div className="lg:col-span-7 bg-white border border-[#E6DCD8] rounded-3xl p-6 sm:p-7 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[#F0E8E4]">
            <div>
              <p className="text-xs font-medium text-[#6E6065]">
                Humeur en direct de {partnerName}
              </p>
              {couple.status === 'paired' && partnerProfile ? (
                <div className="mt-1.5">
                  <div className="flex items-center gap-2.5">
                    <span className={`text-lg font-semibold ${partnerMoodMeta.accentText}`}>
                      {partnerMoodMeta.label}
                    </span>
                    <span className="text-xs text-[#6E6065]">· {partnerMoodMeta.shortDesc}</span>
                  </div>
                  {partnerProfile.moodNote && (
                    <p className="text-sm text-[#3F3639] mt-1 italic">
                      « {partnerProfile.moodNote} »
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-[#5E5256] mt-1">
                  L’humeur de ton partenaire s’affichera ici dès son arrivée.
                </p>
              )}
            </div>

            {couple.status === 'paired' && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleTapQuickHug()}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#9E1F3E] text-white px-4 py-2.5 text-sm font-medium hover:bg-[#841833] transition-colors shrink-0 cursor-pointer"
                >
                  <Heart className="w-4 h-4 fill-current" />
                  <span>{hugSentFeedback ? 'Sonnerie & câlin envoyés !' : 'Câlin & Sonnerie'}</span>
                </button>
              </div>
            )}
          </div>

          <div className="pt-5">
            <p className="text-xs font-medium text-[#5E5256] mb-3">
              Comment te sens-tu aujourd’hui ?
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
              {MOOD_OPTIONS.map((m) => {
                const active = profile.mood === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    disabled={savingMood}
                    onClick={() => void handleSelectMood(m.key)}
                    className={`min-h-[42px] rounded-xl px-3 py-2 text-xs font-medium text-left transition-colors border cursor-pointer ${
                      active
                        ? 'bg-[#9E1F3E] text-white border-[#9E1F3E]'
                        : 'bg-[#FAF8F6] text-[#3F3639] border-[#E6DCD8] hover:border-[#9E1F3E]/50'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSaveNote} className="flex items-center gap-2">
              <input
                type="text"
                maxLength={LIMITS.MOOD_NOTE_MAX}
                value={moodNoteInput}
                onChange={(e) => setMoodNoteInput(e.target.value)}
                placeholder="Ajouter un petit mot sur ton humeur du moment..."
                className="flex-1 min-h-[42px] rounded-xl border border-[#E6DCD8] bg-[#FAF8F6] px-3.5 text-sm focus:outline-none focus:border-[#9E1F3E]"
              />
              <button
                type="submit"
                disabled={savingMood}
                className="min-h-[42px] rounded-xl border border-[#E6DCD8] bg-white px-4 text-xs font-semibold text-[#1C1719] hover:bg-[#F5EFEA] cursor-pointer whitespace-nowrap shrink-0"
              >
                Publier
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Quick Discussion & Calls Strip */}
      <section className="bg-white border border-[#E6DCD8] rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#1C1719]">
            Discussion &amp; Appels en direct
          </h2>
          <p className="text-sm text-[#5E5256] mt-0.5">
            Messages avec pop-up, photos sans perte de pixels, appels audio/vidéo et émojis en direct.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('chat')}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#9E1F3E] text-white px-4 py-2 text-xs font-semibold hover:bg-[#841833] cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>
              {unreadMessages > 0 ? `Discussion (${unreadMessages})` : 'Ouvrir la discussion'}
            </span>
          </button>

          {couple.status === 'paired' && onStartCall && (
            <>
              <button
                type="button"
                onClick={() => onStartCall('audio')}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#1C1719] text-white px-4 py-2 text-xs font-semibold hover:bg-[#332A2D] cursor-pointer"
              >
                <Phone className="w-4 h-4" />
                <span>Appel vocal</span>
              </button>
              <button
                type="button"
                onClick={() => onStartCall('video')}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#E6DCD8] bg-[#FAF8F6] text-[#1C1719] px-4 py-2 text-xs font-semibold hover:bg-[#F5EFEA] cursor-pointer"
              >
                <Video className="w-4 h-4 text-[#9E1F3E]" />
                <span>Appel vidéo</span>
              </button>
            </>
          )}

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#E6DCD8] bg-white text-[#5E5256] hover:text-[#1C1719] px-3.5 py-2 text-xs font-medium hover:bg-[#FAF8F6] cursor-pointer"
            >
              <Music className="w-4 h-4 text-[#9E1F3E]" />
              <span>Sonneries</span>
            </button>
          )}
        </div>
      </section>

      {/* 4 Game Modules Grid */}
      <section>
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="text-2xl font-semibold text-[#1C1719]">Vos espaces de jeu</h2>
          <span className="text-xs text-[#6E6065]">Synchronisés en direct</span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <button
            type="button"
            onClick={() => onNavigate('quiz')}
            className="text-left bg-white border border-[#E6DCD8] hover:border-[#9E1F3E] rounded-2xl p-6 transition-colors flex flex-col justify-between cursor-pointer group"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-[#F5EFEA] text-[#9E1F3E] flex items-center justify-center mb-4">
                <HelpCircle className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-semibold text-[#1C1719] group-hover:text-[#9E1F3E] transition-colors">
                Tu me connais par cœur ?
              </h3>
              <p className="text-sm text-[#5E5256] mt-1.5 leading-relaxed">
                Quiz simultané avec révélation en direct et score complice.
              </p>
            </div>
            <span className="mt-5 text-xs font-semibold text-[#9E1F3E]">
              Lancer une manche →
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('board')}
            className="text-left bg-white border border-[#E6DCD8] hover:border-[#9E1F3E] rounded-2xl p-6 transition-colors flex flex-col justify-between cursor-pointer group"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-[#F5EFEA] text-[#9E1F3E] flex items-center justify-center mb-4">
                <Dice5 className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-semibold text-[#1C1719] group-hover:text-[#9E1F3E] transition-colors">
                Plateau des Dés Amoureux
              </h3>
              <p className="text-sm text-[#5E5256] mt-1.5 leading-relaxed">
                Parcours de 30 cases entre gages tendres, défis et questions profondes.
              </p>
            </div>
            <span className="mt-5 text-xs font-semibold text-[#9E1F3E]">
              Ouvrir le plateau →
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('challenges')}
            className="text-left bg-white border border-[#E6DCD8] hover:border-[#9E1F3E] rounded-2xl p-6 transition-colors flex flex-col justify-between cursor-pointer group"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-[#F5EFEA] text-[#9E1F3E] flex items-center justify-center mb-4">
                <Lock className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-semibold text-[#1C1719] group-hover:text-[#9E1F3E] transition-colors">
                Les Défis Secrets
              </h3>
              <p className="text-sm text-[#5E5256] mt-1.5 leading-relaxed">
                Action ou Vérité pimentés à révéler et prouver par texte ou photo.
              </p>
            </div>
            <span className="mt-5 text-xs font-semibold text-[#9E1F3E]">
              Voir les défis →
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('hugs')}
            className="text-left bg-white border border-[#E6DCD8] hover:border-[#9E1F3E] rounded-2xl p-6 transition-colors flex flex-col justify-between cursor-pointer group"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-[#F5EFEA] text-[#9E1F3E] flex items-center justify-center mb-4">
                <Heart className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-semibold text-[#1C1719] group-hover:text-[#9E1F3E] transition-colors">
                La Boîte à Câlins
              </h3>
              <p className="text-sm text-[#5E5256] mt-1.5 leading-relaxed">
                Câlins vibrants avec sonnerie instantanée, bisous magiques et battements de cœur.
              </p>
            </div>
            <span className="mt-5 text-xs font-semibold text-[#9E1F3E]">
              Ouvrir la boîte →
            </span>
          </button>
        </div>
      </section>

      {/* Recent Attentions */}
      {recentAttentions.length > 0 && (
        <section className="bg-white border border-[#E6DCD8] rounded-3xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-[#1C1719]">Dernières attentions</h2>
            <button
              type="button"
              onClick={() => onNavigate('hugs')}
              className="text-xs font-medium text-[#9E1F3E] hover:underline cursor-pointer"
            >
              Tout voir
            </button>
          </div>
          <div className="divide-y divide-[#F0E8E4]">
            {recentAttentions.slice(0, 3).map((att) => (
              <div key={att.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-[#1C1719]">
                    {att.senderName} ·{' '}
                    <span className="text-[#9E1F3E] capitalize">{att.kind}</span>
                  </p>
                  {att.message && (
                    <p className="text-sm text-[#5E5256] mt-0.5">{att.message}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
