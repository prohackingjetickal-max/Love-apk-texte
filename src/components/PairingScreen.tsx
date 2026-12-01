import React, {useEffect, useState} from 'react';
import {Copy, Check, HeartHandshake, KeyRound, LogOut, Sparkles} from 'lucide-react';
import {doc, getDoc, serverTimestamp, writeBatch} from 'firebase/firestore';
import {signOut} from 'firebase/auth';
import {auth, db, handleFirestoreError, OperationType} from '../firebase';
import {LIMITS, type UserProfile} from '../types';

interface PairingScreenProps {
  profile: UserProfile;
}

function generateSixCharCode(): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 3; i++) {
    part1 += letters[Math.floor(Math.random() * letters.length)];
    part2 += digits[Math.floor(Math.random() * digits.length)];
  }
  return `${part1}${part2}`;
}

export function formatInviteCode(raw: string): string {
  const clean = raw.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (clean.length === 6) {
    return `${clean.slice(0, 3)}-${clean.slice(3)}`;
  }
  return clean;
}

export const PairingScreen: React.FC<PairingScreenProps> = ({profile}) => {
  const [mode, setMode] = useState<'choose' | 'create' | 'join'>('choose');
  const [firstName, setFirstName] = useState(profile.firstName || '');
  const [anniversaryDate, setAnniversaryDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const joinParam = params.get('join');
    if (joinParam) {
      setJoinCodeInput(joinParam.toUpperCase());
      setMode('join');
    }
  }, []);

  const handleCreateCouple = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = firstName.trim().slice(0, LIMITS.FIRST_NAME_MAX);
    if (!cleanName) {
      setError('Indique ton prénom ou surnom pour que ton partenaire te reconnaisse.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const code = generateSixCharCode();
      const roomId = `couple_${crypto.randomUUID().replace(/-/g, '').slice(0, 18)}`;

      const batch = writeBatch(db);
      const coupleRef = doc(db, 'couples', roomId);
      const inviteRef = doc(db, 'inviteCodes', code);
      const profileRef = doc(db, 'userProfiles', profile.uid);

      batch.set(coupleRef, {
        id: roomId,
        inviteCode: code,
        user1Id: profile.uid,
        user1Name: cleanName,
        user2Id: '',
        user2Name: '',
        anniversaryDate,
        status: 'waiting',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(inviteRef, {
        code,
        coupleRoomId: roomId,
        creatorId: profile.uid,
        creatorName: cleanName,
        claimed: false,
        claimedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.update(profileRef, {
        firstName: cleanName,
        mood: profile.mood,
        moodNote: profile.moodNote,
        avatarColor: profile.avatarColor,
        moodUpdatedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Second atomic step links coupleRoomId after profile update rule
      await batch.commit();

      const linkBatch = writeBatch(db);
      linkBatch.update(profileRef, {
        coupleRoomId: roomId,
        updatedAt: serverTimestamp(),
      });
      await linkBatch.commit();

      setCreatedCode(code);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'couples');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinCouple = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = firstName.trim().slice(0, LIMITS.FIRST_NAME_MAX);
    const cleanCode = joinCodeInput.replace(/[^A-Z0-9]/gi, '').toUpperCase();

    if (!cleanName) {
      setError('Indique ton prénom ou surnom avant de rejoindre ton partenaire.');
      return;
    }
    if (!/^[A-Z0-9]{6}$/.test(cleanCode)) {
      setError('Le code de parrainage doit contenir exactement 6 caractères (ex. LUV-942).');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const inviteRef = doc(db, 'inviteCodes', cleanCode);
      const inviteSnap = await getDoc(inviteRef);

      if (!inviteSnap.exists()) {
        setError('Aucun couple trouvé avec ce code. Vérifie les 6 caractères auprès de ton partenaire.');
        setLoading(false);
        return;
      }

      const inviteData = inviteSnap.data() as {
        coupleRoomId: string;
        creatorId: string;
        claimed: boolean;
      };

      if (inviteData.creatorId === profile.uid) {
        setError('Tu ne peux pas rejoindre ton propre code ! Partage ce code à ton partenaire sur son téléphone.');
        setLoading(false);
        return;
      }

      if (inviteData.claimed) {
        setError('Ce code de parrainage a déjà été utilisé.');
        setLoading(false);
        return;
      }

      const profileRef = doc(db, 'userProfiles', profile.uid);
      if (cleanName !== profile.firstName) {
        const nameBatch = writeBatch(db);
        nameBatch.update(profileRef, {
          firstName: cleanName,
          avatarColor: profile.avatarColor,
          mood: profile.mood,
          moodNote: profile.moodNote,
          moodUpdatedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await nameBatch.commit();
      }

      const joinBatch = writeBatch(db);
      joinBatch.update(inviteRef, {
        claimed: true,
        claimedBy: profile.uid,
        updatedAt: serverTimestamp(),
      });
      joinBatch.update(doc(db, 'couples', inviteData.coupleRoomId), {
        user2Id: profile.uid,
        user2Name: cleanName,
        status: 'paired',
        updatedAt: serverTimestamp(),
      });
      joinBatch.update(profileRef, {
        coupleRoomId: inviteData.coupleRoomId,
        updatedAt: serverTimestamp(),
      });

      await joinBatch.commit();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
        handleFirestoreError(err, OperationType.WRITE, 'inviteCodes');
      } else {
        setError('Erreur lors de la liaison du couple. Réessaie dans un instant.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = async () => {
    if (!createdCode) return;
    try {
      await navigator.clipboard.writeText(formatInviteCode(createdCode));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F6] text-[#1C1719] flex flex-col">
      <header className="w-full max-w-4xl mx-auto px-6 py-5 flex items-center justify-between border-b border-[#E6DCD8]">
        <span className="font-editorial text-2xl font-semibold text-[#1C1719]">LoveLink</span>
        <button
          type="button"
          onClick={() => void signOut(auth)}
          className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-[#5E5256] hover:text-[#1C1719] cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Déconnexion</span>
        </button>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-6 py-10 flex flex-col justify-center">
        <div className="mb-8">
          <p className="text-xs font-medium text-[#9E1F3E] mb-2">
            Étape unique · Appariement du couple
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold text-[#1C1719]">
            Connectez vos deux univers
          </h1>
          <p className="text-base text-[#5E5256] mt-2 max-w-xl">
            L’un de vous génère un code unique à 6 caractères, l’autre le saisit pour lier vos profils de façon permanente.
          </p>
        </div>

        {createdCode ? (
          <div className="bg-white border border-[#E6DCD8] rounded-3xl p-8 max-w-lg shadow-sm">
            <h2 className="text-2xl font-semibold text-[#1C1719] mb-2">
              Votre code de parrainage est prêt
            </h2>
            <p className="text-sm text-[#5E5256] mb-6">
              Transmets ce code à ton partenaire pour qu’il rejoigne votre espace privé :
            </p>
            <div className="flex items-center justify-between gap-4 bg-[#F5EFEA] border border-[#E6DCD8] rounded-2xl px-6 py-4 mb-6">
              <span className="font-mono text-3xl font-semibold tracking-widest text-[#9E1F3E] tabular-nums">
                {formatInviteCode(createdCode)}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white border border-[#E6DCD8] px-4 py-2 text-sm font-medium text-[#1C1719] hover:bg-[#FAF8F6] cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copié' : 'Copier'}</span>
              </button>
            </div>
            <p className="text-xs text-[#6E6065]">
              Votre tableau de bord va s’ouvrir automatiquement dès la synchronisation.
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            <div
              className={`bg-white border rounded-3xl p-7 transition-colors ${
                mode === 'create' ? 'border-[#9E1F3E]' : 'border-[#E6DCD8]'
              }`}
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-11 h-11 rounded-2xl bg-[#9E1F3E]/10 text-[#9E1F3E] flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-[#1C1719]">Créer un couple</h2>
                  <p className="text-xs text-[#5E5256]">Générer un code unique à 6 caractères</p>
                </div>
              </div>

              {mode === 'create' ? (
                <form onSubmit={handleCreateCouple} className="space-y-4 mt-5">
                  <div>
                    <label className="block text-xs font-medium text-[#5E5256] mb-1.5">
                      Ton prénom ou surnom
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={LIMITS.FIRST_NAME_MAX}
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Ex. Camille"
                      className="w-full min-h-[44px] rounded-xl border border-[#E6DCD8] bg-[#FAF8F6] px-4 py-2.5 text-sm focus:outline-none focus:border-[#9E1F3E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5E5256] mb-1.5">
                      Date de début de votre histoire
                    </label>
                    <input
                      type="date"
                      required
                      value={anniversaryDate}
                      onChange={(e) => setAnniversaryDate(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[#E6DCD8] bg-[#FAF8F6] px-4 py-2.5 text-sm font-mono focus:outline-none focus:border-[#9E1F3E]"
                    />
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 min-h-[46px] rounded-xl bg-[#9E1F3E] text-white text-sm font-medium px-5 py-2.5 hover:bg-[#841833] disabled:opacity-60 cursor-pointer"
                    >
                      {loading ? 'Création...' : 'Générer notre code'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('choose');
                        setError(null);
                      }}
                      className="min-h-[46px] rounded-xl border border-[#E6DCD8] px-4 py-2.5 text-sm text-[#5E5256] hover:text-[#1C1719] cursor-pointer"
                    >
                      Retour
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMode('create');
                    setError(null);
                  }}
                  className="mt-4 w-full min-h-[46px] rounded-xl bg-[#9E1F3E] text-white text-sm font-medium px-5 py-2.5 hover:bg-[#841833] transition-colors cursor-pointer"
                >
                  Créer notre espace
                </button>
              )}
            </div>

            <div
              className={`bg-white border rounded-3xl p-7 transition-colors ${
                mode === 'join' ? 'border-[#9E1F3E]' : 'border-[#E6DCD8]'
              }`}
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-11 h-11 rounded-2xl bg-[#F5EFEA] text-[#1C1719] flex items-center justify-center">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-[#1C1719]">Rejoindre mon conjoint</h2>
                  <p className="text-xs text-[#5E5256]">Saisir le code reçu de ton partenaire</p>
                </div>
              </div>

              {mode === 'join' ? (
                <form onSubmit={handleJoinCouple} className="space-y-4 mt-5">
                  <div>
                    <label className="block text-xs font-medium text-[#5E5256] mb-1.5">
                      Ton prénom ou surnom
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={LIMITS.FIRST_NAME_MAX}
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Ex. Thomas"
                      className="w-full min-h-[44px] rounded-xl border border-[#E6DCD8] bg-[#FAF8F6] px-4 py-2.5 text-sm focus:outline-none focus:border-[#9E1F3E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5E5256] mb-1.5">
                      Code à 6 caractères
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={7}
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      placeholder="Ex. LUV-942"
                      className="w-full min-h-[44px] rounded-xl border border-[#E6DCD8] bg-[#FAF8F6] px-4 py-2.5 text-base font-mono tracking-widest uppercase focus:outline-none focus:border-[#9E1F3E]"
                    />
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1C1719] text-white text-sm font-medium px-5 py-2.5 hover:bg-[#332A2D] disabled:opacity-60 cursor-pointer"
                    >
                      <HeartHandshake className="w-4 h-4" />
                      <span>{loading ? 'Liaison...' : 'Lier nos comptes'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('choose');
                        setError(null);
                      }}
                      className="min-h-[46px] rounded-xl border border-[#E6DCD8] px-4 py-2.5 text-sm text-[#5E5256] hover:text-[#1C1719] cursor-pointer"
                    >
                      Retour
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMode('join');
                    setError(null);
                  }}
                  className="mt-4 w-full min-h-[46px] rounded-xl border border-[#1C1719] bg-white text-[#1C1719] text-sm font-medium px-5 py-2.5 hover:bg-[#F5EFEA] transition-colors cursor-pointer"
                >
                  Entrer un code partenaire
                </button>
              )}
            </div>
          </div>
        )}

        {error && (
          <p className="mt-6 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3 max-w-2xl">
            {error}
          </p>
        )}
      </main>
    </div>
  );
};
