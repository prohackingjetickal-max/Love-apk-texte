import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Dice5,
  Heart,
  HelpCircle,
  LayoutDashboard,
  Lock,
  MessageCircle,
  Smartphone,
  X,
} from 'lucide-react';
import {onAuthStateChanged, signOut, type User} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {auth, db, handleFirestoreError, OperationType} from './firebase';
import {useOnlineStatus} from './hooks/usePWAInstall';
import {
  flashDocumentTitle,
  sendBrowserNotification,
  triggerHeartbeatVibration,
  triggerMessageAlert,
  unlockAudioContext,
} from './utils/feedback';
import {ErrorBoundary} from './components/ErrorBoundary';
import {AuthScreen} from './components/AuthScreen';
import {PairingScreen} from './components/PairingScreen';
import {DashboardView} from './components/DashboardView';
import {ChatModule} from './components/ChatModule';
import {QuizModule} from './components/QuizModule';
import {BoardGameModule} from './components/BoardGameModule';
import {ChallengesModule} from './components/ChallengesModule';
import {HugsModule} from './components/HugsModule';
import {HugOverlay} from './components/HugOverlay';
import {MessagePopupToast} from './components/MessagePopupToast';
import {CallOverlay, activeRtcBridge} from './components/CallOverlay';
import {PWAInstallModal} from './components/PWAInstallModal';
import {
  LIMITS,
  type AppTab,
  type CallSession,
  type ChatMessage,
  type CoupleRoom,
  type HugAttention,
  type HugKind,
  type UserProfile,
} from './types';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    {urls: 'stun:stun.l.google.com:19302'},
    {urls: 'stun:stun1.l.google.com:19302'},
  ],
};

function LoveLinkApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [couple, setCouple] = useState<CoupleRoom | null>(null);
  const [partnerProfile, setPartnerProfile] = useState<UserProfile | null>(null);

  const [sentAttentions, setSentAttentions] = useState<HugAttention[]>([]);
  const [receivedAttentions, setReceivedAttentions] = useState<HugAttention[]>([]);
  const [incomingOverlay, setIncomingOverlay] = useState<HugAttention | null>(null);

  const [sentMessages, setSentMessages] = useState<ChatMessage[]>([]);
  const [receivedMessages, setReceivedMessages] = useState<ChatMessage[]>([]);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [popupMessage, setPopupMessage] = useState<ChatMessage | null>(null);

  const [callerCalls, setCallerCalls] = useState<CallSession[]>([]);
  const [calleeCalls, setCalleeCalls] = useState<CallSession[]>([]);
  const [dismissedCallIds, setDismissedCallIds] = useState<Set<string>>(new Set());
  const [callErrorBanner, setCallErrorBanner] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [installModalOpen, setInstallModalOpen] = useState(false);

  const isOnline = useOnlineStatus();
  const initialReceiveLoadedRef = useRef(false);
  const seenAttentionIdsRef = useRef<Set<string>>(new Set());

  const initialMessagesLoadedRef = useRef(false);
  const seenMessageIdsRef = useRef<Set<string>>(new Set());
  const popupTimeoutRef = useRef<number | null>(null);

  const initialCallsLoadedRef = useRef(false);
  const seenRingingCallIdsRef = useRef<Set<string>>(new Set());
  const activeCallEndTimeoutRef = useRef<number | null>(null);
  const lastLiveCallIdRef = useRef<string | null>(null);

  const activeTabRef = useRef<AppTab>(activeTab);
  useEffect(() => {
    activeTabRef.current = activeTab;
    if (activeTab === 'chat') {
      setUnreadMessages(0);
      setPopupMessage(null);
    }
  }, [activeTab]);

  // Unlock shared Web Audio context on first user interaction so ringtones/alerts play cleanly
  useEffect(() => {
    const unlock = () => unlockAudioContext();
    window.addEventListener('pointerdown', unlock, {passive: true});
    window.addEventListener('keydown', unlock, {passive: true});
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // 1. Auth Listener & Profile Provisioning
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setCouple(null);
        setPartnerProfile(null);
        setAuthReady(true);
        return;
      }

      try {
        const privateRef = doc(db, 'users', nextUser.uid, 'private', 'account');
        const privateSnap = await getDoc(privateRef);
        if (!privateSnap.exists()) {
          await setDoc(privateRef, {
            uid: nextUser.uid,
            email: (nextUser.email || '').slice(0, 200),
            displayName: (nextUser.displayName || 'Membre LoveLink').slice(0, 100),
            photoURL: (nextUser.photoURL || '').slice(0, 500),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        const profileRef = doc(db, 'userProfiles', nextUser.uid);
        const profileSnap = await getDoc(profileRef);
        if (!profileSnap.exists()) {
          const defaultName =
            (nextUser.displayName || nextUser.email?.split('@')[0] || 'Moi')
              .split(' ')[0]
              .slice(0, LIMITS.FIRST_NAME_MAX) || 'Moi';
          await setDoc(profileRef, {
            uid: nextUser.uid,
            firstName: defaultName,
            avatarColor: '#9E1F3E',
            coupleRoomId: '',
            mood: 'amoureux',
            moodNote: '',
            moodUpdatedAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `userProfiles/${nextUser.uid}`);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  // 2. Listen to Current User Profile
  useEffect(() => {
    if (!authReady || !user) return;
    const ref = doc(db, 'userProfiles', user.uid);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, `userProfiles/${user.uid}`),
    );
    return () => unsub();
  }, [authReady, user]);

  // 3. Listen to Couple Room
  useEffect(() => {
    if (!authReady || !user || !profile?.coupleRoomId) {
      setCouple(null);
      return;
    }

    const roomPath = `couples/${profile.coupleRoomId}`;
    const unsub = onSnapshot(
      doc(db, 'couples', profile.coupleRoomId),
      (snap) => {
        if (snap.exists()) {
          setCouple(snap.data() as CoupleRoom);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, roomPath),
    );

    return () => unsub();
  }, [authReady, user, profile?.coupleRoomId]);

  // 4. Listen to Partner Profile (Real-Time Mood)
  const partnerUid = useMemo(() => {
    if (!couple || !user) return '';
    return user.uid === couple.user1Id ? couple.user2Id : couple.user1Id;
  }, [couple, user]);

  useEffect(() => {
    if (!authReady || !user || !partnerUid) {
      setPartnerProfile(null);
      return;
    }

    const partnerPath = `userProfiles/${partnerUid}`;
    const unsub = onSnapshot(
      doc(db, 'userProfiles', partnerUid),
      (snap) => {
        if (snap.exists()) {
          setPartnerProfile(snap.data() as UserProfile);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, partnerPath),
    );

    return () => unsub();
  }, [authReady, user, partnerUid]);

  // 5. Listen to Attentions (Hugs / Kisses / Vibrations + Sound)
  useEffect(() => {
    if (!authReady || !user || !couple?.id) {
      setSentAttentions([]);
      setReceivedAttentions([]);
      initialReceiveLoadedRef.current = false;
      seenAttentionIdsRef.current.clear();
      return;
    }

    const attPath = `couples/${couple.id}/attentions`;
    const colRef = collection(db, 'couples', couple.id, 'attentions');

    const qSent = query(colRef, where('senderUid', '==', user.uid));
    const qRec = query(colRef, where('recipientUid', '==', user.uid));

    const unsubSent = onSnapshot(
      qSent,
      (snap) => {
        setSentAttentions(snap.docs.map((d) => d.data() as HugAttention));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, attPath),
    );

    const unsubRec = onSnapshot(
      qRec,
      (snap) => {
        const items = snap.docs.map((d) => d.data() as HugAttention);
        setReceivedAttentions(items);

        if (!initialReceiveLoadedRef.current) {
          items.forEach((item) => seenAttentionIdsRef.current.add(item.id));
          initialReceiveLoadedRef.current = true;
          return;
        }

        const newest = items.find((item) => !seenAttentionIdsRef.current.has(item.id));
        items.forEach((item) => seenAttentionIdsRef.current.add(item.id));

        if (newest) {
          // Every vibration rings the device with the selected ringtone
          triggerHeartbeatVibration(true);
          setIncomingOverlay(newest);
          if (document.hidden) {
            flashDocumentTitle(`${newest.senderName} fait sonner LoveLink`);
          }
          void sendBrowserNotification(
            `${newest.senderName} t’a envoyé un ${newest.kind}`,
            newest.message || 'Ouvre LoveLink pour ressentir cette attention.',
            {
              tag: 'lovelink-attention',
              vibrate: [200, 80, 200],
            },
          );
        }
      },
      (error) => handleFirestoreError(error, OperationType.LIST, attPath),
    );

    return () => {
      unsubSent();
      unsubRec();
    };
  }, [authReady, user, couple?.id]);

  // 6. Listen to Chat Messages (Pop-ups, Sound, Outside-App Notifications)
  useEffect(() => {
    if (!authReady || !user || !couple?.id) {
      setSentMessages([]);
      setReceivedMessages([]);
      setUnreadMessages(0);
      setPopupMessage(null);
      initialMessagesLoadedRef.current = false;
      seenMessageIdsRef.current.clear();
      return;
    }

    const msgPath = `couples/${couple.id}/messages`;
    const colRef = collection(db, 'couples', couple.id, 'messages');
    const qSent = query(colRef, where('senderUid', '==', user.uid));
    const qRec = query(colRef, where('recipientUid', '==', user.uid));

    const unsubSent = onSnapshot(
      qSent,
      (snap) => {
        setSentMessages(snap.docs.map((d) => d.data() as ChatMessage));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, msgPath),
    );

    const unsubRec = onSnapshot(
      qRec,
      (snap) => {
        const items = snap.docs.map((d) => d.data() as ChatMessage);
        setReceivedMessages(items);

        if (!initialMessagesLoadedRef.current) {
          items.forEach((m) => seenMessageIdsRef.current.add(m.id));
          initialMessagesLoadedRef.current = true;
          return;
        }

        const fresh = items
          .filter((m) => !seenMessageIdsRef.current.has(m.id))
          .sort((a, b) => (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0));
        items.forEach((m) => seenMessageIdsRef.current.add(m.id));

        if (fresh.length > 0) {
          const newest = fresh[fresh.length - 1];
          triggerMessageAlert();

          if (activeTabRef.current !== 'chat') {
            setUnreadMessages((prev) => prev + fresh.length);
            setPopupMessage(newest);
            if (popupTimeoutRef.current !== null) {
              window.clearTimeout(popupTimeoutRef.current);
            }
            popupTimeoutRef.current = window.setTimeout(() => {
              setPopupMessage(null);
            }, 6500);
          }

          if (document.hidden || activeTabRef.current !== 'chat') {
            void sendBrowserNotification(
              `Message de ${newest.senderName}`,
              newest.text || 'A envoyé une photo haute qualité',
              {
                tag: 'lovelink-message',
                vibrate: [120, 60, 120],
              },
            );
          }

          if (document.hidden) {
            flashDocumentTitle(`Nouveau message de ${newest.senderName} — LoveLink`);
          }
        }
      },
      (error) => handleFirestoreError(error, OperationType.LIST, msgPath),
    );

    return () => {
      unsubSent();
      unsubRec();
      if (popupTimeoutRef.current !== null) {
        window.clearTimeout(popupTimeoutRef.current);
      }
    };
  }, [authReady, user, couple?.id]);

  // 7. Listen to Calls (Incoming & Outgoing WebRTC Sessions)
  useEffect(() => {
    if (!authReady || !user || !couple?.id) {
      setCallerCalls([]);
      setCalleeCalls([]);
      setDismissedCallIds(new Set());
      initialCallsLoadedRef.current = false;
      seenRingingCallIdsRef.current.clear();
      return;
    }

    const callsPath = `couples/${couple.id}/calls`;
    const colRef = collection(db, 'couples', couple.id, 'calls');
    const qCaller = query(colRef, where('callerUid', '==', user.uid));
    const qCallee = query(colRef, where('calleeUid', '==', user.uid));

    const unsubCaller = onSnapshot(
      qCaller,
      (snap) => {
        setCallerCalls(snap.docs.map((d) => d.data() as CallSession));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, callsPath),
    );

    const unsubCallee = onSnapshot(
      qCallee,
      (snap) => {
        const items = snap.docs.map((d) => d.data() as CallSession);
        setCalleeCalls(items);

        if (!initialCallsLoadedRef.current) {
          items
            .filter((c) => c.status === 'ended' || c.status === 'declined')
            .forEach((c) => {
              setDismissedCallIds((prev) => new Set(prev).add(c.id));
            });
          initialCallsLoadedRef.current = true;
        }

        items.forEach((c) => {
          if (c.status === 'ringing' && !seenRingingCallIdsRef.current.has(c.id)) {
            seenRingingCallIdsRef.current.add(c.id);
            setDismissedCallIds((prev) => {
              if (!prev.has(c.id)) return prev;
              const next = new Set(prev);
              next.delete(c.id);
              return next;
            });
            void sendBrowserNotification(
              `Appel ${c.callType === 'video' ? 'vidéo' : 'vocal'} de ${c.callerName}`,
              'Ouvre LoveLink pour décrocher maintenant',
              {
                tag: 'lovelink-call',
                requireInteraction: true,
                vibrate: [400, 180, 400],
              },
            );
            if (document.hidden) {
              flashDocumentTitle(`Appel entrant de ${c.callerName} — LoveLink`);
            }
          }
        });
      },
      (error) => handleFirestoreError(error, OperationType.LIST, callsPath),
    );

    return () => {
      unsubCaller();
      unsubCallee();
    };
  }, [authReady, user, couple?.id]);

  const mergedAttentions = useMemo(() => {
    const map = new Map<string, HugAttention>();
    [...sentAttentions, ...receivedAttentions].forEach((a) => map.set(a.id, a));
    return Array.from(map.values()).sort((a, b) => {
      const ta = a.createdAt?.toMillis() ?? Date.now();
      const tb = b.createdAt?.toMillis() ?? Date.now();
      return tb - ta;
    });
  }, [sentAttentions, receivedAttentions]);

  const mergedMessages = useMemo(() => {
    const map = new Map<string, ChatMessage>();
    [...sentMessages, ...receivedMessages].forEach((m) => map.set(m.id, m));
    return Array.from(map.values()).sort((a, b) => {
      const ta = a.createdAt?.toMillis() ?? Date.now();
      const tb = b.createdAt?.toMillis() ?? Date.now();
      return ta - tb;
    });
  }, [sentMessages, receivedMessages]);

  const activeCall = useMemo(() => {
    const map = new Map<string, CallSession>();
    [...callerCalls, ...calleeCalls].forEach((c) => map.set(c.id, c));
    const sorted = Array.from(map.values())
      .filter((c) => !dismissedCallIds.has(c.id))
      .sort((a, b) => (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now()));

    const live = sorted.find((c) => c.status === 'ringing' || c.status === 'active');
    if (live) {
      lastLiveCallIdRef.current = live.id;
      return live;
    }

    if (lastLiveCallIdRef.current) {
      const justEnded = sorted.find((c) => c.id === lastLiveCallIdRef.current);
      if (justEnded) return justEnded;
    }
    return null;
  }, [callerCalls, calleeCalls, dismissedCallIds]);

  // Auto-dismiss ended/declined call overlay after brief status notice
  useEffect(() => {
    if (!activeCall) return;
    if (activeCall.status === 'ended' || activeCall.status === 'declined') {
      if (activeCallEndTimeoutRef.current !== null) {
        window.clearTimeout(activeCallEndTimeoutRef.current);
      }
      const endedId = activeCall.id;
      activeCallEndTimeoutRef.current = window.setTimeout(() => {
        setDismissedCallIds((prev) => new Set(prev).add(endedId));
        if (lastLiveCallIdRef.current === endedId) {
          lastLiveCallIdRef.current = null;
        }
      }, 1800);
    }
    return () => {
      if (activeCallEndTimeoutRef.current !== null) {
        window.clearTimeout(activeCallEndTimeoutRef.current);
      }
    };
  }, [activeCall?.id, activeCall?.status]);

  const handleSendAttention = async (kind: HugKind, message: string) => {
    if (!user || !profile || !couple || !partnerUid) return;
    const id = `att_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const attPath = `couples/${couple.id}/attentions`;
    try {
      await setDoc(doc(db, 'couples', couple.id, 'attentions', id), {
        id,
        senderUid: user.uid,
        senderName: profile.firstName,
        recipientUid: partnerUid,
        kind,
        message: message.slice(0, LIMITS.HUG_MESSAGE_MAX),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, attPath);
    }
  };

  const handleStartCall = async (callType: 'audio' | 'video') => {
    if (!user || !profile || !couple || !partnerUid) return;
    setCallErrorBanner(null);
    unlockAudioContext();

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: callType === 'video',
      });
    } catch {
      setCallErrorBanner(
        callType === 'video'
          ? 'Autorise l’accès au micro et à la caméra pour lancer un appel vidéo.'
          : 'Autorise l’accès au micro pour passer un appel vocal.',
      );
      return;
    }

    const callId = `call_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const pc = new RTCPeerConnection(RTC_CONFIG);
    const pendingEntry: {
      pc: RTCPeerConnection;
      stream: MediaStream;
      pendingRemoteStream?: MediaStream;
    } = {pc, stream};

    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.ontrack = (event) => {
      pendingEntry.pendingRemoteStream = event.streams[0];
    };

    const bufferedCandidates: RTCIceCandidate[] = [];
    let callDocCreated = false;

    const writeIceCandidate = (candidate: RTCIceCandidate) => {
      const candId = `cand_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      void setDoc(doc(db, 'couples', couple.id, 'calls', callId, 'candidates', candId), {
        id: candId,
        senderUid: user.uid,
        recipientUid: partnerUid,
        candidateJson: JSON.stringify(candidate.toJSON()),
        createdAt: serverTimestamp(),
      }).catch((err) => {
        handleFirestoreError(
          err,
          OperationType.CREATE,
          `couples/${couple.id}/calls/${callId}/candidates`,
        );
      });
    };

    pc.onicecandidate = (event) => {
      if (!event.candidate) return;
      if (callDocCreated) {
        writeIceCandidate(event.candidate);
      } else {
        bufferedCandidates.push(event.candidate);
      }
    };

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const offerSdp = JSON.stringify(offer).slice(0, LIMITS.CALL_SDP_MAX);

      activeRtcBridge.register(callId, pendingEntry);

      await setDoc(doc(db, 'couples', couple.id, 'calls', callId), {
        id: callId,
        callerUid: user.uid,
        callerName: profile.firstName,
        calleeUid: partnerUid,
        callType,
        status: 'ringing',
        offerSdp,
        answerSdp: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      callDocCreated = true;
      bufferedCandidates.forEach(writeIceCandidate);
    } catch (err) {
      stream.getTracks().forEach((t) => t.stop());
      pc.close();
      activeRtcBridge.take(callId);
      handleFirestoreError(err, OperationType.CREATE, `couples/${couple.id}/calls`);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF8F6] flex items-center justify-center p-6 text-sm text-[#5E5256]">
        Chargement de LoveLink...
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthScreen onOpenInstall={() => setInstallModalOpen(true)} />
        <PWAInstallModal open={installModalOpen} onClose={() => setInstallModalOpen(false)} />
      </>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#FAF8F6] flex items-center justify-center p-6 text-sm text-[#5E5256]">
        Préparation de ton profil...
      </div>
    );
  }

  if (!profile.coupleRoomId || !couple) {
    return <PairingScreen profile={profile} />;
  }

  const partnerName =
    user.uid === couple.user1Id
      ? couple.user2Name || 'Ton partenaire'
      : couple.user1Name || 'Ton partenaire';

  const desktopNavItems: {id: AppTab; label: string}[] = [
    {id: 'chat', label: unreadMessages > 0 ? `Discussion (${unreadMessages})` : 'Discussion'},
    {id: 'quiz', label: 'Quiz'},
    {id: 'board', label: 'Plateau'},
    {id: 'challenges', label: 'Défis'},
    {id: 'hugs', label: 'Câlins'},
  ];

  const mobileNavItems: {
    id: AppTab;
    label: string;
    icon: React.ComponentType<{className?: string}>;
  }[] = [
    {id: 'dashboard', label: 'Accueil', icon: LayoutDashboard},
    {id: 'chat', label: unreadMessages > 0 ? `Chat (${unreadMessages})` : 'Chat', icon: MessageCircle},
    {id: 'quiz', label: 'Quiz', icon: HelpCircle},
    {id: 'board', label: 'Plateau', icon: Dice5},
    {id: 'challenges', label: 'Défis', icon: Lock},
    {id: 'hugs', label: 'Câlins', icon: Heart},
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F6] text-[#1C1719] pb-24 md:pb-12 flex flex-col">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF8F6]/90 backdrop-blur-md border-b border-[#E6DCD8]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="font-editorial text-xl sm:text-2xl font-semibold tracking-tight text-[#1C1719] whitespace-nowrap shrink-0 cursor-pointer"
          >
            LoveLink
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5E5256]">
            {desktopNavItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[#9E1F3E] border-b-2 border-[#9E1F3E]'
                      : 'hover:text-[#1C1719]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setInstallModalOpen(true)}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#E6DCD8] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1719] hover:bg-[#F5EFEA] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Smartphone className="w-4 h-4 text-[#9E1F3E]" />
              <span>App &amp; Compte</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        {callErrorBanner && (
          <div className="mb-5 bg-rose-50 border border-[#9E1F3E]/30 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-sm text-[#9E1F3E]">
            <span>{callErrorBanner}</span>
            <button
              type="button"
              onClick={() => setCallErrorBanner(null)}
              aria-label="Fermer le message"
              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg hover:bg-rose-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {activeTab === 'dashboard' && (
          <DashboardView
            profile={profile}
            partnerProfile={partnerProfile}
            couple={couple}
            recentAttentions={mergedAttentions}
            unreadMessages={unreadMessages}
            onNavigate={setActiveTab}
            onQuickHug={() =>
              handleSendAttention('calin', 'Un grand câlin spontané avec sonnerie pour te dire que je t’aime.')
            }
            onStartCall={(type) => void handleStartCall(type)}
            onOpenSettings={() => setInstallModalOpen(true)}
          />
        )}

        {activeTab === 'chat' && (
          <ChatModule
            couple={couple}
            currentUid={user.uid}
            currentName={profile.firstName}
            messages={mergedMessages}
            onStartCall={(type) => void handleStartCall(type)}
            onRingPartner={() =>
              handleSendAttention('battement', 'Je fais sonner et vibrer ton téléphone pour te faire signe !')
            }
          />
        )}

        {activeTab === 'quiz' && <QuizModule couple={couple} currentUid={user.uid} />}

        {activeTab === 'board' && <BoardGameModule couple={couple} currentUid={user.uid} />}

        {activeTab === 'challenges' && (
          <ChallengesModule couple={couple} currentUid={user.uid} />
        )}

        {activeTab === 'hugs' && (
          <HugsModule
            couple={couple}
            currentUid={user.uid}
            attentions={mergedAttentions}
            onSendAttention={handleSendAttention}
          />
        )}
      </main>

      {/* Mobile Bottom Thumb Navigation (<=15% viewport height cap) */}
      <nav
        aria-label="Navigation principale"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E6DCD8]"
      >
        <div className="grid grid-cols-6 h-16">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
                  active ? 'text-[#9E1F3E]' : 'text-[#5E5256]'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.2]' : 'stroke-[1.75]'}`} />
                <span className="text-[10px] font-medium tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {!isOnline && (
        <div className="fixed bottom-20 md:bottom-4 left-4 z-50 rounded-xl bg-amber-700 text-white px-3.5 py-2 text-xs font-medium shadow-lg">
          Mode hors ligne · Reconnexion automatique en attente
        </div>
      )}

      <MessagePopupToast
        message={popupMessage}
        onReply={() => {
          setPopupMessage(null);
          setActiveTab('chat');
        }}
        onDismiss={() => setPopupMessage(null)}
      />

      <CallOverlay
        coupleId={couple.id}
        currentUid={user.uid}
        currentName={profile.firstName}
        partnerName={partnerName}
        call={activeCall}
        onCloseCall={() => {
          if (activeCall) {
            setDismissedCallIds((prev) => new Set(prev).add(activeCall.id));
            if (lastLiveCallIdRef.current === activeCall.id) {
              lastLiveCallIdRef.current = null;
            }
          }
        }}
      />

      <HugOverlay attention={incomingOverlay} onDismiss={() => setIncomingOverlay(null)} />

      <PWAInstallModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        userEmail={user.email}
        onSignOut={() => void signOut(auth)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LoveLinkApp />
    </ErrorBoundary>
  );
}
