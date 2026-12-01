import React, {useEffect, useMemo, useState} from 'react';
import {Camera, CheckCircle2, Eye, Lock, Send} from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../firebase';
import {SECRET_CHALLENGE_TEMPLATES} from '../data/gameContent';
import {compressImageToDataUrl, triggerTapVibration} from '../utils/feedback';
import {LIMITS, type CoupleRoom, type SecretChallenge} from '../types';

interface ChallengesModuleProps {
  couple: CoupleRoom;
  currentUid: string;
}

const INTENSITY_LABELS: Record<SecretChallenge['intensity'], string> = {
  doux: 'Doux',
  pimente: 'Pimenté',
  profond: 'Profond',
};

export const ChallengesModule: React.FC<ChallengesModuleProps> = ({couple, currentUid}) => {
  const [sentList, setSentList] = useState<SecretChallenge[]>([]);
  const [receivedList, setReceivedList] = useState<SecretChallenge[]>([]);
  const [activeTab, setActiveTab] = useState<'received' | 'sent' | 'compose'>('received');

  const [challengeType, setChallengeType] = useState<'action' | 'verite'>('action');
  const [intensity, setIntensity] = useState<'doux' | 'pimente' | 'profond'>('pimente');
  const [promptInput, setPromptInput] = useState('');
  const [sending, setSending] = useState(false);

  const [proofTextMap, setProofTextMap] = useState<Record<string, string>>({});
  const [proofImageMap, setProofImageMap] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const partnerUid = currentUid === couple.user1Id ? couple.user2Id : couple.user1Id;
  const partnerName =
    currentUid === couple.user1Id
      ? couple.user2Name || 'Partenaire'
      : couple.user1Name || 'Partenaire';
  const isPaired = couple.status === 'paired' && Boolean(partnerUid);
  const collectionPath = `couples/${couple.id}/challenges`;

  useEffect(() => {
    const colRef = collection(db, 'couples', couple.id, 'challenges');
    const qSent = query(colRef, where('senderUid', '==', currentUid));
    const qRec = query(colRef, where('recipientUid', '==', currentUid));

    const unsubSent = onSnapshot(
      qSent,
      (snap) => {
        setSentList(snap.docs.map((d) => d.data() as SecretChallenge));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, collectionPath),
    );

    const unsubRec = onSnapshot(
      qRec,
      (snap) => {
        setReceivedList(snap.docs.map((d) => d.data() as SecretChallenge));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, collectionPath),
    );

    return () => {
      unsubSent();
      unsubRec();
    };
  }, [couple.id, currentUid, collectionPath]);

  const sortDesc = (items: SecretChallenge[]) =>
    [...items].sort((a, b) => {
      const ta = a.createdAt?.toMillis() ?? Date.now();
      const tb = b.createdAt?.toMillis() ?? Date.now();
      return tb - ta;
    });

  const sortedReceived = useMemo(() => sortDesc(receivedList), [receivedList]);
  const sortedSent = useMemo(() => sortDesc(sentList), [sentList]);

  const handleSendChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPaired) return;
    const cleanPrompt = promptInput.trim().slice(0, LIMITS.CHALLENGE_PROMPT_MAX);
    if (!cleanPrompt) return;

    setSending(true);
    setErrorMsg(null);
    triggerTapVibration();

    try {
      const id = `ch_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      await setDoc(doc(db, 'couples', couple.id, 'challenges', id), {
        id,
        senderUid: currentUid,
        recipientUid: partnerUid,
        type: challengeType,
        intensity,
        prompt: cleanPrompt,
        status: 'pending',
        proofText: '',
        proofImageData: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPromptInput('');
      setActiveTab('sent');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, collectionPath);
    } finally {
      setSending(false);
    }
  };

  const handleReveal = async (challenge: SecretChallenge) => {
    if (challenge.status !== 'pending') return;
    triggerTapVibration();
    try {
      await updateDoc(doc(db, 'couples', couple.id, 'challenges', challenge.id), {
        status: 'revealed',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `${collectionPath}/${challenge.id}`);
    }
  };

  const handlePhotoUpload = async (challengeId: string, file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    try {
      const compressed = await compressImageToDataUrl(file);
      if (compressed.length > LIMITS.CHALLENGE_PROOF_IMAGE_MAX) {
        setErrorMsg('Photo trop volumineuse après compression. Choisis une autre image.');
        return;
      }
      setProofImageMap((prev) => ({...prev, [challengeId]: compressed}));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors du chargement de la photo.');
    }
  };

  const handleComplete = async (challenge: SecretChallenge) => {
    const text = (proofTextMap[challenge.id] || '').trim().slice(0, LIMITS.CHALLENGE_PROOF_TEXT_MAX);
    const imgData = proofImageMap[challenge.id] || '';
    if (!text && !imgData) {
      setErrorMsg('Ajoute un petit texte justificatif ou une photo pour valider le défi.');
      return;
    }

    setErrorMsg(null);
    triggerTapVibration();
    try {
      await updateDoc(doc(db, 'couples', couple.id, 'challenges', challenge.id), {
        status: 'completed',
        proofText: text,
        proofImageData: imgData,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `${collectionPath}/${challenge.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E6DCD8] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-[#1C1719]">
            Les Défis Secrets
          </h2>
          <p className="text-sm text-[#5E5256]">
            Action ou Vérité pimentés à révéler et valider par texte ou photo.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F5EFEA] rounded-xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('received')}
            className={`min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'received'
                ? 'bg-white text-[#1C1719] shadow-sm'
                : 'text-[#5E5256] hover:text-[#1C1719]'
            }`}
          >
            Reçus ({sortedReceived.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sent')}
            className={`min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'sent'
                ? 'bg-white text-[#1C1719] shadow-sm'
                : 'text-[#5E5256] hover:text-[#1C1719]'
            }`}
          >
            Envoyés ({sortedSent.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('compose')}
            className={`min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'compose'
                ? 'bg-[#9E1F3E] text-white shadow-sm'
                : 'text-[#9E1F3E] hover:bg-white/60'
            }`}
          >
            + Nouveau défi
          </button>
        </div>
      </div>

      {errorMsg && (
        <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
          {errorMsg}
        </p>
      )}

      {!isPaired && (
        <div className="bg-white border border-[#E6DCD8] rounded-3xl p-8 text-center">
          <p className="text-sm text-[#5E5256]">
            Partage d’abord ton code de parrainage sur le Tableau de bord : dès que {partnerName} aura rejoint l’espace, vous pourrez vous envoyer des défis secrets !
          </p>
        </div>
      )}

      {isPaired && activeTab === 'compose' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSendChallenge}
            className="lg:col-span-7 bg-white border border-[#E6DCD8] rounded-3xl p-6 sm:p-7 space-y-5"
          >
            <h3 className="text-xl font-semibold text-[#1C1719]">
              Envoyer un défi secret à {partnerName}
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setChallengeType('action')}
                className={`min-h-[44px] rounded-xl border text-sm font-medium cursor-pointer ${
                  challengeType === 'action'
                    ? 'bg-[#9E1F3E] border-[#9E1F3E] text-white'
                    : 'bg-[#FAF8F6] border-[#E6DCD8] text-[#1C1719]'
                }`}
              >
                Action
              </button>
              <button
                type="button"
                onClick={() => setChallengeType('verite')}
                className={`min-h-[44px] rounded-xl border text-sm font-medium cursor-pointer ${
                  challengeType === 'verite'
                    ? 'bg-[#9E1F3E] border-[#9E1F3E] text-white'
                    : 'bg-[#FAF8F6] border-[#E6DCD8] text-[#1C1719]'
                }`}
              >
                Vérité
              </button>
            </div>

            <div>
              <p className="text-xs font-medium text-[#5E5256] mb-2">Intensité</p>
              <div className="grid grid-cols-3 gap-2">
                {(['doux', 'pimente', 'profond'] as const).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setIntensity(level)}
                    className={`min-h-[40px] rounded-xl border text-xs font-medium cursor-pointer ${
                      intensity === level
                        ? 'bg-[#1C1719] border-[#1C1719] text-white'
                        : 'bg-[#FAF8F6] border-[#E6DCD8] text-[#5E5256]'
                    }`}
                  >
                    {INTENSITY_LABELS[level]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5E5256] mb-1.5">
                Ton défi ou question secrète
              </label>
              <textarea
                required
                rows={4}
                maxLength={LIMITS.CHALLENGE_PROMPT_MAX}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="Écris ton défi ou choisis une suggestion à droite..."
                className="w-full rounded-2xl border border-[#E6DCD8] bg-[#FAF8F6] p-4 text-sm focus:outline-none focus:border-[#9E1F3E]"
              />
            </div>

            <button
              type="submit"
              disabled={sending}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#9E1F3E] text-white text-sm font-semibold px-5 py-3 hover:bg-[#841833] disabled:opacity-60 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{sending ? 'Envoi...' : 'Sceller et envoyer le défi'}</span>
            </button>
          </form>

          <div className="lg:col-span-5 bg-white border border-[#E6DCD8] rounded-3xl p-6 space-y-3">
            <h4 className="text-base font-semibold text-[#1C1719]">
              Idées prêtes à envoyer
            </h4>
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {SECRET_CHALLENGE_TEMPLATES.map((tpl, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setChallengeType(tpl.type);
                    setIntensity(tpl.intensity);
                    setPromptInput(tpl.prompt);
                  }}
                  className="w-full text-left rounded-2xl border border-[#E6DCD8] bg-[#FAF8F6] hover:border-[#9E1F3E] p-3.5 transition-colors cursor-pointer"
                >
                  <p className="text-xs font-medium text-[#9E1F3E] mb-1">
                    {tpl.type === 'action' ? 'Action' : 'Vérité'} · {INTENSITY_LABELS[tpl.intensity]}
                  </p>
                  <p className="text-xs text-[#3F3639] leading-relaxed">{tpl.prompt}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {isPaired && activeTab === 'received' && (
        <div className="space-y-4">
          {sortedReceived.length === 0 ? (
            <div className="bg-white border border-[#E6DCD8] rounded-3xl p-8 text-center">
              <p className="text-sm text-[#5E5256]">
                Aucun défi reçu pour le moment. Envoie le premier à {partnerName} !
              </p>
            </div>
          ) : (
            sortedReceived.map((ch) => (
              <div
                key={ch.id}
                className="bg-white border border-[#E6DCD8] rounded-3xl p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-3 text-xs text-[#6E6065]">
                  <span>
                    {ch.type === 'action' ? 'Action' : 'Vérité'} · {INTENSITY_LABELS[ch.intensity]}
                  </span>
                  <span className="font-medium text-[#9E1F3E]">
                    {ch.status === 'pending'
                      ? 'Scellé'
                      : ch.status === 'revealed'
                        ? 'À réaliser'
                        : 'Validé'}
                  </span>
                </div>

                {ch.status === 'pending' ? (
                  <div className="bg-[#F5EFEA] rounded-2xl p-6 text-center space-y-4">
                    <Lock className="w-7 h-7 text-[#9E1F3E] mx-auto" />
                    <p className="text-sm text-[#3F3639]">
                      {partnerName} t’a envoyé un défi secret. Prêt(e) à le découvrir ?
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleReveal(ch)}
                      className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#9E1F3E] text-white text-sm font-medium px-5 py-2.5 cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Révéler le défi</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="font-editorial text-xl text-[#1C1719] leading-snug">
                      {ch.prompt}
                    </p>

                    {ch.status === 'revealed' ? (
                      <div className="pt-3 border-t border-[#F0E8E4] space-y-3">
                        <textarea
                          rows={2}
                          maxLength={LIMITS.CHALLENGE_PROOF_TEXT_MAX}
                          value={proofTextMap[ch.id] || ''}
                          onChange={(e) =>
                            setProofTextMap((prev) => ({...prev, [ch.id]: e.target.value}))
                          }
                          placeholder="Ton texte justificatif ou ta réponse..."
                          className="w-full rounded-xl border border-[#E6DCD8] bg-[#FAF8F6] p-3 text-sm"
                        />

                        {proofImageMap[ch.id] && (
                          <img
                            src={proofImageMap[ch.id]}
                            alt="Aperçu de la preuve photo"
                            referrerPolicy="no-referrer"
                            className="w-40 h-40 object-cover rounded-xl border border-[#E6DCD8]"
                          />
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <label className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#E6DCD8] bg-white px-4 py-2 text-xs font-medium text-[#1C1719] hover:bg-[#F5EFEA] cursor-pointer">
                            <Camera className="w-4 h-4 text-[#9E1F3E]" />
                            <span>
                              {proofImageMap[ch.id] ? 'Changer la photo' : 'Joindre une photo'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(e) => void handlePhotoUpload(ch.id, e.target.files?.[0])}
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() => void handleComplete(ch)}
                            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#1C1719] text-white px-5 py-2.5 text-sm font-medium hover:bg-[#332A2D] cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Valider le défi</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="pt-3 border-t border-[#F0E8E4] space-y-3">
                        {ch.proofText && (
                          <p className="text-sm text-[#3F3639] bg-[#FAF8F6] rounded-xl p-3.5 border border-[#E6DCD8]">
                            {ch.proofText}
                          </p>
                        )}
                        {ch.proofImageData && (
                          <img
                            src={ch.proofImageData}
                            alt="Preuve photo du défi réalisé"
                            referrerPolicy="no-referrer"
                            className="max-w-xs rounded-2xl border border-[#E6DCD8]"
                          />
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {isPaired && activeTab === 'sent' && (
        <div className="space-y-4">
          {sortedSent.length === 0 ? (
            <div className="bg-white border border-[#E6DCD8] rounded-3xl p-8 text-center">
              <p className="text-sm text-[#5E5256]">
                Tu n’as encore envoyé aucun défi secret à {partnerName}.
              </p>
            </div>
          ) : (
            sortedSent.map((ch) => (
              <div
                key={ch.id}
                className="bg-white border border-[#E6DCD8] rounded-3xl p-6 space-y-3"
              >
                <div className="flex items-center justify-between text-xs text-[#6E6065]">
                  <span>
                    {ch.type === 'action' ? 'Action' : 'Vérité'} · {INTENSITY_LABELS[ch.intensity]}
                  </span>
                  <span className="font-medium text-[#9E1F3E]">
                    {ch.status === 'pending'
                      ? 'Pas encore ouvert'
                      : ch.status === 'revealed'
                        ? 'Ouvert, en cours'
                        : 'Validé avec preuve'}
                  </span>
                </div>
                <p className="font-editorial text-xl text-[#1C1719]">{ch.prompt}</p>
                {ch.status === 'completed' && (
                  <div className="pt-3 border-t border-[#F0E8E4] space-y-3">
                    {ch.proofText && (
                      <p className="text-sm text-[#3F3639] bg-[#FAF8F6] rounded-xl p-3.5 border border-[#E6DCD8]">
                        {ch.proofText}
                      </p>
                    )}
                    {ch.proofImageData && (
                      <img
                        src={ch.proofImageData}
                        alt="Justificatif du partenaire"
                        referrerPolicy="no-referrer"
                        className="max-w-xs rounded-2xl border border-[#E6DCD8]"
                      />
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
