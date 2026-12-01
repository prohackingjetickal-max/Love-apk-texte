import type {Timestamp} from 'firebase/firestore';

export type MoodKey = 'amoureux' | 'joyeux' | 'nostalgique' | 'taquin' | 'fatigue' | 'calin';

export type AppTab = 'dashboard' | 'chat' | 'quiz' | 'board' | 'challenges' | 'hugs';

export type RingtoneId =
  | 'carillon_romantique'
  | 'battement_cristal'
  | 'melodie_etoilee'
  | 'cloche_douce'
  | 'pulsation_intense';

export const LIMITS = {
  FIRST_NAME_MAX: 60,
  MOOD_NOTE_MAX: 140,
  QUIZ_QUESTION_MAX: 300,
  QUIZ_ANSWER_MAX: 200,
  CHALLENGE_PROMPT_MAX: 400,
  CHALLENGE_PROOF_TEXT_MAX: 800,
  CHALLENGE_PROOF_IMAGE_MAX: 350000,
  HUG_MESSAGE_MAX: 160,
  CHAT_TEXT_MAX: 1500,
  MEDIA_NAME_MAX: 160,
  MEDIA_THUMB_MAX: 200000,
  MEDIA_CHUNK_SIZE: 360000,
  MEDIA_MAX_CHUNKS: 30,
  CALL_SDP_MAX: 30000,
  CALL_EMOJI_MAX: 16,
} as const;

export interface UserProfile {
  uid: string;
  firstName: string;
  avatarColor: string;
  coupleRoomId: string;
  mood: MoodKey;
  moodNote: string;
  moodUpdatedAt: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CoupleRoom {
  id: string;
  inviteCode: string;
  user1Id: string;
  user1Name: string;
  user2Id: string;
  user2Name: string;
  anniversaryDate: string;
  status: 'waiting' | 'paired';
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface QuizState {
  questionId: string;
  questionText: string;
  category: string;
  subjectRole: 'user1' | 'user2' | 'couple';
  options: string[];
  user1Answer: string;
  user2Answer: string;
  user1Score: number;
  user2Score: number;
  roundNumber: number;
  roundScored: boolean;
  updatedBy: string;
  updatedAt: Timestamp | null;
}

export type TileType = 'depart' | 'gage' | 'defi' | 'question' | 'bonus' | 'arrivee';

export interface BoardState {
  user1Pos: number;
  user2Pos: number;
  currentTurnUid: string;
  lastDice: number;
  lastRollByUid: string;
  activeTileIndex: number;
  activePrompt: string;
  activePromptType: TileType;
  roundCount: number;
  updatedAt: Timestamp | null;
}

export interface SecretChallenge {
  id: string;
  senderUid: string;
  recipientUid: string;
  type: 'action' | 'verite';
  intensity: 'doux' | 'pimente' | 'profond';
  prompt: string;
  status: 'pending' | 'revealed' | 'completed';
  proofText: string;
  proofImageData: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type HugKind = 'calin' | 'bisou' | 'pensee' | 'battement';

export interface HugAttention {
  id: string;
  senderUid: string;
  senderName: string;
  recipientUid: string;
  kind: HugKind;
  message: string;
  createdAt: Timestamp | null;
}

export interface ChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  recipientUid: string;
  text: string;
  mediaId: string;
  mediaName: string;
  mediaMime: string;
  mediaThumb: string;
  mediaWidth: number;
  mediaHeight: number;
  mediaChunkCount: number;
  createdAt: Timestamp | null;
}

export interface CallSession {
  id: string;
  callerUid: string;
  callerName: string;
  calleeUid: string;
  callType: 'audio' | 'video';
  status: 'ringing' | 'active' | 'ended' | 'declined';
  offerSdp: string;
  answerSdp: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CallIceCandidate {
  id: string;
  senderUid: string;
  recipientUid: string;
  candidateJson: string;
  createdAt: Timestamp | null;
}

export interface CallReaction {
  id: string;
  senderUid: string;
  recipientUid: string;
  senderName: string;
  emoji: string;
  createdAt: Timestamp | null;
}
