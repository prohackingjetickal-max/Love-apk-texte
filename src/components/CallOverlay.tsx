import React, {useEffect, useRef, useState} from 'react';
import {
  Mic,
  MicOff,
  Phone,
  PhoneIncoming,
  PhoneOff,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';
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
import {
  playRomanticChime,
  startCallRingingLoop,
  triggerTapVibration,
} from '../utils/feedback';
import type {CallIceCandidate, CallReaction, CallSession} from '../types';

interface CallOverlayProps {
  coupleId: string;
  currentUid: string;
  currentName: string;
  partnerName: string;
  call: CallSession | null;
  onCloseCall: () => void;
}

interface FloatingEmoji {
  id: string;
  emoji: string;
  senderName: string;
  offsetX: number;
}

const CALL_EMOJIS = ['❤️', '😘', '🥰', '😂', '🔥', '👏', '🥺', '✨'];

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    {urls: 'stun:stun.l.google.com:19302'},
    {urls: 'stun:stun1.l.google.com:19302'},
  ],
};

export const CallOverlay: React.FC<CallOverlayProps> = ({
  coupleId,
  currentUid,
  currentName,
  partnerName,
  call,
  onCloseCall,
}) => {
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [connStatus, setConnStatus] = useState<string>('Connexion...');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [floatingEmojis, setFloatingEmojis] = useState<FloatingEmoji[]>([]);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const addedCandidatesRef = useRef<Set<string>>(new Set());
  const pendingIceRef = useRef<CallIceCandidate[]>([]);
  const seenReactionsRef = useRef<Set<string>>(new Set());
  const initialReactionsDoneRef = useRef(false);
  const callerAnswerAppliedRef = useRef<string | null>(null);

  const isCaller = call?.callerUid === currentUid;
  const partnerUid = call ? (isCaller ? call.calleeUid : call.callerUid) : '';

  const cleanupPeer = () => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    addedCandidatesRef.current.clear();
    pendingIceRef.current = [];
    callerAnswerAppliedRef.current = null;
  };

  const flushPendingCandidates = async () => {
    const pc = pcRef.current;
    if (!pc || !pc.remoteDescription) return;
    const queue = pendingIceRef.current.splice(0);
    for (const item of queue) {
      if (addedCandidatesRef.current.has(item.id)) continue;
      addedCandidatesRef.current.add(item.id);
      try {
        const parsed = JSON.parse(item.candidateJson) as RTCIceCandidateInit;
        await pc.addIceCandidate(new RTCIceCandidate(parsed));
      } catch {
        // Ignore invalid candidate
      }
    }
  };

  // Ringing loop for incoming or outgoing ringing call
  useEffect(() => {
    if (!call || call.status !== 'ringing') return;
    if (isCaller) {
      const timer = window.setInterval(() => {
        playRomanticChime('dice');
      }, 2800);
      return () => window.clearInterval(timer);
    }
    const stopLoop = startCallRingingLoop();
    return () => stopLoop();
  }, [call?.id, call?.status, isCaller]);

  // Call duration timer when active
  useEffect(() => {
    if (!call || call.status !== 'active') {
      setElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [call?.id, call?.status]);

  // Listen to remote ICE candidates + answer SDP
  useEffect(() => {
    if (!call || call.status === 'ended' || call.status === 'declined') {
      cleanupPeer();
      return;
    }

    // If caller and answerSdp arrived
    if (
      isCaller &&
      call.status === 'active' &&
      call.answerSdp &&
      pcRef.current &&
      callerAnswerAppliedRef.current !== call.id
    ) {
      callerAnswerAppliedRef.current = call.id;
      try {
        const answerDesc = JSON.parse(call.answerSdp) as RTCSessionDescriptionInit;
        void pcRef.current
          .setRemoteDescription(new RTCSessionDescription(answerDesc))
          .then(() => flushPendingCandidates())
          .catch(() => {});
        setConnStatus('En ligne');
      } catch {
        // Ignore malformed SDP
      }
    }
  }, [call?.id, call?.status, call?.answerSdp, isCaller]);

  // Listen to ICE candidates from partner
  useEffect(() => {
    if (!call || call.status === 'ended' || call.status === 'declined') return;

    const candCol = collection(db, 'couples', coupleId, 'calls', call.id, 'candidates');
    const qRec = query(candCol, where('recipientUid', '==', currentUid));

    const unsub = onSnapshot(
      qRec,
      (snap) => {
        snap.docs.forEach((d) => {
          const item = d.data() as CallIceCandidate;
          if (addedCandidatesRef.current.has(item.id)) return;
          if (!pcRef.current || !pcRef.current.remoteDescription) {
            if (!pendingIceRef.current.some((p) => p.id === item.id)) {
              pendingIceRef.current.push(item);
            }
            return;
          }
          addedCandidatesRef.current.add(item.id);
          try {
            const parsed = JSON.parse(item.candidateJson) as RTCIceCandidateInit;
            void pcRef.current.addIceCandidate(new RTCIceCandidate(parsed));
          } catch {
            // Ignore invalid candidate
          }
        });
      },
      (err) =>
        handleFirestoreError(
          err,
          OperationType.LIST,
          `couples/${coupleId}/calls/${call.id}/candidates`,
        ),
    );

    return () => unsub();
  }, [coupleId, call?.id, call?.status, currentUid]);

  // Listen to live Emoji Reactions during call
  useEffect(() => {
    if (!call) {
      seenReactionsRef.current.clear();
      initialReactionsDoneRef.current = false;
      return;
    }

    const reactCol = collection(db, 'couples', coupleId, 'calls', call.id, 'reactions');
    const qRec = query(reactCol, where('recipientUid', '==', currentUid));
    const qSent = query(reactCol, where('senderUid', '==', currentUid));

    const pushFloating = (r: CallReaction) => {
      if (seenReactionsRef.current.has(r.id)) return;
      seenReactionsRef.current.add(r.id);
      if (!initialReactionsDoneRef.current) return;

      const offsetX = Math.floor(Math.random() * 64) - 32;
      setFloatingEmojis((prev) => [
        ...prev.slice(-12),
        {id: r.id, emoji: r.emoji, senderName: r.senderName, offsetX},
      ]);
      if (r.senderUid !== currentUid) {
        playRomanticChime('emoji');
      }
      setTimeout(() => {
        setFloatingEmojis((prev) => prev.filter((item) => item.id !== r.id));
      }, 2600);
    };

    const unsubRec = onSnapshot(
      qRec,
      (snap) => {
        snap.docs.forEach((d) => pushFloating(d.data() as CallReaction));
        initialReactionsDoneRef.current = true;
      },
      (err) =>
        handleFirestoreError(
          err,
          OperationType.LIST,
          `couples/${coupleId}/calls/${call.id}/reactions`,
        ),
    );

    const unsubSent = onSnapshot(
      qSent,
      (snap) => {
        snap.docs.forEach((d) => pushFloating(d.data() as CallReaction));
      },
      (err) =>
        handleFirestoreError(
          err,
          OperationType.LIST,
          `couples/${coupleId}/calls/${call.id}/reactions`,
        ),
    );

    return () => {
      unsubRec();
      unsubSent();
    };
  }, [coupleId, call?.id, currentUid]);

  // Adopt pre-created caller PeerConnection if registered
  useEffect(() => {
    if (!call || !isCaller) return;
    const activeRtc = activeRtcBridge.take(call.id);
    if (!activeRtc) return;

    pcRef.current = activeRtc.pc;
    localStreamRef.current = activeRtc.stream;

    if (localVideoRef.current && call.callType === 'video') {
      localVideoRef.current.srcObject = activeRtc.stream;
    }

    activeRtc.pc.ontrack = (event) => {
      const remoteStream = event.streams[0];
      if (remoteVideoRef.current && call.callType === 'video') {
        remoteVideoRef.current.srcObject = remoteStream;
      }
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = remoteStream;
      }
    };

    activeRtc.pc.onconnectionstatechange = () => {
      if (activeRtc.pc.connectionState === 'connected') setConnStatus('En ligne');
    };

    activeRtc.pendingRemoteStream?.getTracks().forEach(() => {
      if (remoteVideoRef.current && call.callType === 'video') {
        remoteVideoRef.current.srcObject = activeRtc.pendingRemoteStream!;
      }
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = activeRtc.pendingRemoteStream!;
      }
    });
  }, [call?.id, isCaller]);

  if (!call) return null;

  const handleAnswer = async () => {
    try {
      setMediaError(null);
      triggerTapVibration();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: call.callType === 'video',
      });
      localStreamRef.current = stream;
      if (localVideoRef.current && call.callType === 'video') {
        localVideoRef.current.srcObject = stream;
      }

      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;

      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      pc.ontrack = (event) => {
        const remoteStream = event.streams[0];
        if (remoteVideoRef.current && call.callType === 'video') {
          remoteVideoRef.current.srcObject = remoteStream;
        }
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = remoteStream;
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') setConnStatus('En ligne');
      };

      pc.onicecandidate = (event) => {
        if (!event.candidate) return;
        const candId = `cand_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        void setDoc(
          doc(db, 'couples', coupleId, 'calls', call.id, 'candidates', candId),
          {
            id: candId,
            senderUid: currentUid,
            recipientUid: partnerUid,
            candidateJson: JSON.stringify(event.candidate.toJSON()),
            createdAt: serverTimestamp(),
          },
        );
      };

      const offerDesc = JSON.parse(call.offerSdp) as RTCSessionDescriptionInit;
      await pc.setRemoteDescription(new RTCSessionDescription(offerDesc));
      await flushPendingCandidates();

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      await updateDoc(doc(db, 'couples', coupleId, 'calls', call.id), {
        status: 'active',
        answerSdp: JSON.stringify(answer),
        updatedAt: serverTimestamp(),
      });
      setConnStatus('En ligne');
    } catch (err) {
      setMediaError('Impossible d’activer le micro ou la caméra pour répondre.');
      console.error(err);
    }
  };

  const handleDecline = async () => {
    cleanupPeer();
    try {
      await updateDoc(doc(db, 'couples', coupleId, 'calls', call.id), {
        status: 'declined',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `couples/${coupleId}/calls/${call.id}`);
    } finally {
      onCloseCall();
    }
  };

  const handleHangup = async () => {
    cleanupPeer();
    try {
      if (call.status === 'ringing' || call.status === 'active') {
        await updateDoc(doc(db, 'couples', coupleId, 'calls', call.id), {
          status: 'ended',
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `couples/${coupleId}/calls/${call.id}`);
    } finally {
      onCloseCall();
    }
  };

  const handleSendEmoji = async (emoji: string) => {
    if (!partnerUid) return;
    triggerTapVibration();
    playRomanticChime('emoji');
    const id = `rea_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    try {
      await setDoc(doc(db, 'couples', coupleId, 'calls', call.id, 'reactions', id), {
        id,
        senderUid: currentUid,
        recipientUid: partnerUid,
        senderName: currentName,
        emoji,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `couples/${coupleId}/calls/${call.id}/reactions`,
      );
    }
  };

  const toggleMic = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !micMuted;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    setMicMuted(next);
  };

  const toggleCam = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !camOff;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
    setCamOff(next);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1719] text-white flex flex-col justify-between p-6 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Appel en cours"
    >
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* Video layer when video call is active */}
      {call.callType === 'video' && (
        <div className="absolute inset-0 pointer-events-none">
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="w-full h-full object-cover opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/75" />
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            className="absolute top-20 right-5 w-28 sm:w-36 aspect-[3/4] rounded-2xl object-cover border-2 border-white/40 shadow-xl"
          />
        </div>
      )}

      {/* Floating Call Emojis */}
      <div className="pointer-events-none fixed inset-0 flex items-end justify-center pb-36 z-20">
        {floatingEmojis.map((item) => (
          <div
            key={item.id}
            className="animate-float-up flex flex-col items-center mx-2"
            style={{transform: `translateX(${item.offsetX}px)`}}
          >
            <span className="text-4xl sm:text-5xl drop-shadow-lg">{item.emoji}</span>
            <span className="text-[11px] font-medium bg-black/50 px-2 py-0.5 rounded-md mt-1">
              {item.senderName}
            </span>
          </div>
        ))}
      </div>

      {/* Top Call Info */}
      <div className="relative z-10 text-center pt-4">
        <p className="text-xs font-medium tracking-wide text-rose-200 uppercase">
          {call.callType === 'video' ? 'Appel vidéo LoveLink' : 'Appel vocal LoveLink'}
        </p>
        <h2 className="font-editorial text-3xl sm:text-4xl font-semibold mt-2">
          {isCaller ? partnerName : call.callerName}
        </h2>
        <p className="text-sm text-white/80 mt-2 font-mono tabular-nums">
          {call.status === 'ringing'
            ? isCaller
              ? 'Sonnerie en cours...'
              : 'Appel entrant !'
            : call.status === 'active'
              ? `${connStatus} · ${formatTimer(elapsedSec)}`
              : call.status === 'declined'
                ? 'Appel refusé'
                : 'Appel terminé'}
        </p>
        {mediaError && (
          <p className="mt-3 text-xs text-rose-200 bg-rose-950/70 border border-rose-400/40 rounded-xl px-4 py-2 inline-block">
            {mediaError}
          </p>
        )}
      </div>

      {/* Center Pulsing Call Avatar (Audio or Ringing) */}
      {(call.callType === 'audio' || call.status === 'ringing') && (
        <div className="relative z-10 flex items-center justify-center my-auto">
          <div className="relative flex items-center justify-center">
            {call.status === 'ringing' && (
              <>
                <span className="absolute w-44 h-44 rounded-full border border-rose-400/35 animate-ping" />
                <span className="absolute w-36 h-36 rounded-full bg-[#9E1F3E]/30 animate-pulse" />
              </>
            )}
            <div className="w-28 h-28 rounded-full bg-[#9E1F3E] border-4 border-white/25 flex items-center justify-center shadow-2xl">
              {call.status === 'ringing' && !isCaller ? (
                <PhoneIncoming className="w-11 h-11 text-white animate-bounce" />
              ) : call.callType === 'video' ? (
                <Video className="w-11 h-11 text-white" />
              ) : (
                <Volume2 className="w-11 h-11 text-white" />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Controls + Live Emoji Bar */}
      <div className="relative z-10 space-y-5 pb-4 max-w-md w-full mx-auto">
        {/* Live Emoji Bar during calls */}
        <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-2.5 flex items-center justify-between gap-1 overflow-x-auto">
          {CALL_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => void handleSendEmoji(emoji)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-2xl rounded-xl hover:bg-white/15 active:scale-110 transition-transform cursor-pointer"
              aria-label={`Envoyer ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>

        {call.status === 'ringing' && !isCaller ? (
          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => void handleDecline()}
              className="min-h-[56px] rounded-2xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <PhoneOff className="w-5 h-5" />
              <span>Refuser</span>
            </button>
            <button
              type="button"
              onClick={() => void handleAnswer()}
              className="min-h-[56px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Phone className="w-5 h-5" />
              <span>Décrocher</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={toggleMic}
              aria-label={micMuted ? 'Activer le micro' : 'Couper le micro'}
              className={`min-h-[52px] min-w-[52px] rounded-2xl flex items-center justify-center border cursor-pointer ${
                micMuted
                  ? 'bg-white text-[#1C1719] border-white'
                  : 'bg-white/15 text-white border-white/20 hover:bg-white/25'
              }`}
            >
              {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            {call.callType === 'video' && (
              <button
                type="button"
                onClick={toggleCam}
                aria-label={camOff ? 'Activer la caméra' : 'Couper la caméra'}
                className={`min-h-[52px] min-w-[52px] rounded-2xl flex items-center justify-center border cursor-pointer ${
                  camOff
                    ? 'bg-white text-[#1C1719] border-white'
                    : 'bg-white/15 text-white border-white/20 hover:bg-white/25'
                }`}
              >
                {camOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleHangup()}
              className="min-h-[52px] px-7 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <PhoneOff className="w-5 h-5" />
              <span>Raccrocher</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// Bridge allowing caller's initiated RTCPeerConnection to hand off directly into CallOverlay
interface PendingRtcEntry {
  pc: RTCPeerConnection;
  stream: MediaStream;
  pendingRemoteStream?: MediaStream;
}

const pendingRtcMap = new Map<string, PendingRtcEntry>();

export const activeRtcBridge = {
  register(callId: string, entry: PendingRtcEntry) {
    pendingRtcMap.set(callId, entry);
  },
  take(callId: string): PendingRtcEntry | undefined {
    const val = pendingRtcMap.get(callId);
    pendingRtcMap.delete(callId);
    return val;
  },
};
