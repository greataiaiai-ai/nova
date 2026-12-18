import type { Timestamp } from 'firebase/firestore';

export type PrivacyCallScope = 'everyone' | 'contacts' | 'nobody';
export type VideoQuality = 'hd' | 'sd';
export type MessageType = 'text' | 'image' | 'video' | 'file' | 'voice' | 'gift' | 'call';
export type ChatType = 'direct' | 'group' | 'channel';
export type CallType = 'audio' | 'video';
export type CallStatus = 'ringing' | 'active' | 'ended' | 'declined' | 'missed';

export interface PublicUserProfile {
  uid: string;
  novaId: string;
  username: string;
  bio: string;
  avatarUrl: string;
  equippedBackground: string;
  onlineStatus: 'online' | 'offline';
  isDiscoverable: boolean;
  privacyShowOnline: boolean;
  privacyShowLastSeen: boolean;
  privacyAllowCallsFrom: PrivacyCallScope;
  lastSeenAt: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface PrivateUserProfile {
  uid: string;
  email: string;
  blockedUids: string[];
  settingsNotifications: boolean;
  settingsSounds: boolean;
  settingsCallRingtone: boolean;
  settingsCallVideoQuality: VideoQuality;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ChatDoc {
  id: string;
  type: ChatType;
  title: string;
  description?: string;
  handle?: string;
  isPublic?: boolean;
  avatarUrl: string;
  directKey: string;
  createdBy: string;
  memberUids: string[];
  unreadBy: string[];
  lastMessageText: string;
  lastMessageType: MessageType | 'system';
  lastMessageSenderId: string;
  lastMessageAt: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ChatMessageDoc {
  id: string;
  chatId: string;
  senderId: string;
  type: MessageType;
  text: string;
  mediaUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  durationSec: number;
  replyToId: string;
  replyToSenderName: string;
  replyToPreview: string;
  giftId: string;
  edited: boolean;
  deleted: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ChatReadStateDoc {
  uid: string;
  isTyping: boolean;
  lastReadAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CallSessionDoc {
  id: string;
  chatId: string;
  callerId: string;
  calleeId: string;
  callerName: string;
  callerAvatar: string;
  callType: CallType;
  status: CallStatus;
  offerType: string;
  offerSdp: string;
  answerType: string;
  answerSdp: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ReceivedGiftRecord {
  id: string;
  giftId: string;
  fromUid: string;
  fromName: string;
  message: string;
  createdAt: number;
}

export interface EconomyLedgerEntry {
  id: string;
  type:
    | 'welcome_bonus'
    | 'activity_reward'
    | 'gift_sent'
    | 'gift_received'
    | 'background_purchase'
    | 'text_skin_purchase';
  amount: number;
  description: string;
  createdAt: number;
}

export interface EconomyMeState {
  uid: string;
  crystals: number;
  totalActiveSeconds: number;
  secondsPerMilestone: number;
  crystalsPerMilestone: number;
  secondsIntoMilestone: number;
  rewardedMilestones: number;
  ownedBackgrounds: string[];
  equippedBackground: string;
  ownedTextSkins: string[];
  equippedTextSkin: string;
  receivedGifts: ReceivedGiftRecord[];
  sentGiftsCount: number;
  ledger: EconomyLedgerEntry[];
}

export interface EconomyPublicProfileState {
  uid: string;
  equippedBackground: string;
  equippedTextSkin: string;
  receivedGifts: ReceivedGiftRecord[];
  totalActiveHours: number;
}
