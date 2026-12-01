import {LIMITS, type RingtoneId} from '../types';

export interface RingtoneMeta {
  id: RingtoneId;
  label: string;
  description: string;
}

export const RINGTONE_OPTIONS: RingtoneMeta[] = [
  {
    id: 'carillon_romantique',
    label: 'Carillon Romantique',
    description: 'Arpège cristallin chaleureux pour les appels et câlins',
  },
  {
    id: 'battement_cristal',
    label: 'Battement Cristal',
    description: 'Double pulsation rythmée synchronisée avec la vibration',
  },
  {
    id: 'melodie_etoilee',
    label: 'Mélodie Étoilée',
    description: 'Notes douces et lumineuses en cascade',
  },
  {
    id: 'cloche_douce',
    label: 'Cloche Douce',
    description: 'Sonnerie claire et distincte impossible à manquer',
  },
  {
    id: 'pulsation_intense',
    label: 'Pulsation Intense',
    description: 'Sonnerie rythmique forte pour remarquer chaque appel',
  },
];

const CALL_RINGTONE_STORAGE_KEY = 'lovelink_call_ringtone';
const MSG_RINGTONE_STORAGE_KEY = 'lovelink_msg_ringtone';

export function getSelectedCallRingtone(): RingtoneId {
  if (typeof window === 'undefined') return 'carillon_romantique';
  const stored = window.localStorage.getItem(CALL_RINGTONE_STORAGE_KEY) as RingtoneId | null;
  return RINGTONE_OPTIONS.some((r) => r.id === stored) ? (stored as RingtoneId) : 'carillon_romantique';
}

export function setSelectedCallRingtone(id: RingtoneId): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(CALL_RINGTONE_STORAGE_KEY, id);
  }
}

export function getSelectedMessageRingtone(): RingtoneId {
  if (typeof window === 'undefined') return 'melodie_etoilee';
  const stored = window.localStorage.getItem(MSG_RINGTONE_STORAGE_KEY) as RingtoneId | null;
  return RINGTONE_OPTIONS.some((r) => r.id === stored) ? (stored as RingtoneId) : 'melodie_etoilee';
}

export function setSelectedMessageRingtone(id: RingtoneId): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(MSG_RINGTONE_STORAGE_KEY, id);
  }
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function unlockAudioContext(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
}

interface ToneStep {
  freq: number;
  offset: number;
  duration: number;
  wave?: OscillatorType;
  volume?: number;
}

const RINGTONE_PATTERNS: Record<RingtoneId, ToneStep[]> = {
  carillon_romantique: [
    {freq: 523.25, offset: 0, duration: 0.28, wave: 'triangle', volume: 0.16},
    {freq: 659.25, offset: 0.12, duration: 0.28, wave: 'triangle', volume: 0.16},
    {freq: 783.99, offset: 0.24, duration: 0.32, wave: 'triangle', volume: 0.18},
    {freq: 1046.5, offset: 0.38, duration: 0.48, wave: 'sine', volume: 0.18},
  ],
  battement_cristal: [
    {freq: 587.33, offset: 0, duration: 0.14, wave: 'sine', volume: 0.2},
    {freq: 739.99, offset: 0.14, duration: 0.22, wave: 'sine', volume: 0.22},
    {freq: 587.33, offset: 0.42, duration: 0.14, wave: 'sine', volume: 0.2},
    {freq: 880, offset: 0.56, duration: 0.34, wave: 'triangle', volume: 0.22},
  ],
  melodie_etoilee: [
    {freq: 659.25, offset: 0, duration: 0.22, wave: 'sine', volume: 0.16},
    {freq: 830.61, offset: 0.13, duration: 0.22, wave: 'sine', volume: 0.16},
    {freq: 987.77, offset: 0.26, duration: 0.25, wave: 'sine', volume: 0.18},
    {freq: 1318.5, offset: 0.4, duration: 0.45, wave: 'sine', volume: 0.15},
  ],
  cloche_douce: [
    {freq: 783.99, offset: 0, duration: 0.16, wave: 'triangle', volume: 0.22},
    {freq: 987.77, offset: 0.16, duration: 0.16, wave: 'triangle', volume: 0.22},
    {freq: 783.99, offset: 0.36, duration: 0.16, wave: 'triangle', volume: 0.22},
    {freq: 987.77, offset: 0.52, duration: 0.32, wave: 'triangle', volume: 0.22},
  ],
  pulsation_intense: [
    {freq: 698.46, offset: 0, duration: 0.13, wave: 'square', volume: 0.12},
    {freq: 880, offset: 0.15, duration: 0.13, wave: 'square', volume: 0.12},
    {freq: 1046.5, offset: 0.3, duration: 0.22, wave: 'triangle', volume: 0.22},
    {freq: 880, offset: 0.56, duration: 0.13, wave: 'square', volume: 0.12},
    {freq: 1046.5, offset: 0.71, duration: 0.26, wave: 'triangle', volume: 0.24},
  ],
};

export function playRingtone(id: RingtoneId, gainScale = 1): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const steps = RINGTONE_PATTERNS[id] || RINGTONE_PATTERNS.carillon_romantique;
    steps.forEach((step) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = step.wave ?? 'sine';
      osc.frequency.setValueAtTime(step.freq, now + step.offset);
      const peak = Math.min(0.35, (step.volume ?? 0.16) * gainScale);
      gain.gain.setValueAtTime(0.0005, now + step.offset);
      gain.gain.exponentialRampToValueAtTime(peak, now + step.offset + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + step.offset + step.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + step.offset);
      osc.stop(now + step.offset + step.duration + 0.03);
    });
  } catch {
    // Ignore blocked audio before first gesture
  }
}

export function triggerHeartbeatVibration(ring = true): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([150, 70, 150, 70, 260]);
    } catch {
      // Ignore unsupported vibration environments
    }
  }
  if (ring) {
    playRingtone(getSelectedCallRingtone(), 1.15);
  }
}

export function triggerMessageAlert(ringtoneId?: RingtoneId): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([90, 50, 120]);
    } catch {
      // Ignore
    }
  }
  playRingtone(ringtoneId ?? getSelectedMessageRingtone(), 1.0);
}

export function startCallRingingLoop(ringtoneId?: RingtoneId): () => void {
  const tone = ringtoneId ?? getSelectedCallRingtone();
  const pulse = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([400, 180, 400]);
      } catch {
        // Ignore
      }
    }
    playRingtone(tone, 1.35);
  };

  pulse();
  const intervalId = window.setInterval(pulse, 2100);
  return () => {
    window.clearInterval(intervalId);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(0);
      } catch {
        // Ignore
      }
    }
  };
}

export function triggerTapVibration(): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(25);
    } catch {
      // Ignore
    }
  }
}

export function playRomanticChime(type: 'hug' | 'dice' | 'match' | 'emoji' = 'hug'): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const notes =
      type === 'hug'
        ? [523.25, 659.25, 783.99, 1046.5]
        : type === 'match'
          ? [587.33, 739.99, 880]
          : type === 'emoji'
            ? [880, 1174.66]
            : [440, 554.37];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.001, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.08 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.36);
    });
  } catch {
    // Audio playback blocked prior to user gesture
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return await Notification.requestPermission();
}

let titleFlashInterval: number | null = null;
const ORIGINAL_TITLE = typeof document !== 'undefined' ? document.title : 'LoveLink';

export function flashDocumentTitle(alertText: string): () => void {
  if (typeof document === 'undefined') return () => {};
  if (titleFlashInterval !== null) {
    window.clearInterval(titleFlashInterval);
  }
  let toggle = false;
  titleFlashInterval = window.setInterval(() => {
    document.title = toggle ? ORIGINAL_TITLE : alertText;
    toggle = !toggle;
  }, 900);

  const stop = () => {
    if (titleFlashInterval !== null) {
      window.clearInterval(titleFlashInterval);
      titleFlashInterval = null;
    }
    document.title = ORIGINAL_TITLE;
  };

  window.addEventListener('focus', stop, {once: true});
  return stop;
}

export async function sendBrowserNotification(
  title: string,
  body: string,
  opts?: {
    tag?: string;
    requireInteraction?: boolean;
    vibrate?: number[];
  },
): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && 'showNotification' in reg) {
        const notifOptions: NotificationOptions & {
          renotify?: boolean;
          vibrate?: number[];
        } = {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: opts?.tag ?? 'lovelink-attention',
          renotify: true,
          silent: false,
          requireInteraction: opts?.requireInteraction ?? false,
          vibrate: opts?.vibrate ?? [200, 80, 200],
        };
        await reg.showNotification(title, notifOptions);
        return;
      }
    }
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag: opts?.tag ?? 'lovelink-attention',
      silent: false,
      requireInteraction: opts?.requireInteraction ?? false,
    });
  } catch {
    // Fallback ignored if notifications are restricted inside iframe
  }
}

export async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Impossible de lire le fichier image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format d’image non pris en charge.'));
      img.onload = () => {
        const maxDim = 640;
        let {width, height} = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Contexte graphique indisponible.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.72);
        if (compressed.length > 340000) {
          resolve(canvas.toDataURL('image/jpeg', 0.5));
        } else {
          resolve(compressed);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export interface PreparedLosslessMedia {
  mediaId: string;
  mediaName: string;
  mediaMime: string;
  mediaThumb: string;
  mediaWidth: number;
  mediaHeight: number;
  chunks: string[];
}

export async function prepareLosslessImageForChat(file: File): Promise<PreparedLosslessMedia> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Seules les images sont acceptées pour l’envoi haute qualité.');
  }
  const maxBytes = 7.5 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('L’image dépasse 7,5 Mo. Choisis une image un peu plus légère.');
  }

  const originalDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Impossible de lire le fichier image.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });

  const {width, height, thumb} = await new Promise<{
    width: number;
    height: number;
    thumb: string;
  }>((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('Format d’image non reconnu.'));
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const thumbMax = 480;
      let tw = w;
      let th = h;
      if (tw > thumbMax || th > thumbMax) {
        if (tw >= th) {
          th = Math.round((th * thumbMax) / tw);
          tw = thumbMax;
        } else {
          tw = Math.round((tw * thumbMax) / th);
          th = thumbMax;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, tw);
      canvas.height = Math.max(1, th);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({width: w, height: h, thumb: originalDataUrl.slice(0, LIMITS.MEDIA_THUMB_MAX)});
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const thumbUrl = canvas.toDataURL('image/jpeg', 0.82);
      resolve({width: w, height: h, thumb: thumbUrl});
    };
    img.src = originalDataUrl;
  });

  const chunkSize = LIMITS.MEDIA_CHUNK_SIZE;
  const chunks: string[] = [];
  for (let i = 0; i < originalDataUrl.length; i += chunkSize) {
    chunks.push(originalDataUrl.slice(i, i + chunkSize));
  }

  if (chunks.length > LIMITS.MEDIA_MAX_CHUNKS) {
    throw new Error('Image trop volumineuse après encodage (max ~7 Mo).');
  }

  return {
    mediaId: `med_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
    mediaName: (file.name || 'photo-lovelink.png').slice(0, LIMITS.MEDIA_NAME_MAX),
    mediaMime: (file.type || 'image/png').slice(0, 60),
    mediaThumb: thumb.slice(0, LIMITS.MEDIA_THUMB_MAX),
    mediaWidth: width,
    mediaHeight: height,
    chunks,
  };
}

export function triggerBlobDownloadFromDataUrl(dataUrl: string, fileName: string): void {
  const parts = dataUrl.split(',');
  if (parts.length < 2) return;
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binaryStr = atob(parts[1]);
  const len = binaryStr.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  const blob = new Blob([bytes], {type: mime});
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = fileName || 'lovelink-photo.png';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
}
