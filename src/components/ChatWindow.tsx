import { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Download,
  Edit3,
  FileText,
  Film,
  Gift,
  Image as ImageIcon,
  Megaphone,
  Mic,
  Paperclip,
  Pause,
  Phone,
  Play,
  Reply,
  Send,
  Square,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { GIFTS_CATALOG } from '../data/catalog';
import { uploadMediaFile } from '../lib/api';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { playMessageReceivedSound, playMessageSentSound } from '../lib/sounds';
import type {
  ChatDoc,
  ChatMessageDoc,
  ChatReadStateDoc,
  MessageType,
  PublicUserProfile,
} from '../types/nova';
import { ChatBackdrop } from './ChatBackdrop';
import { GiftArtwork } from './GiftArtwork';
import { UserAvatar } from './UserAvatar';

interface ChatWindowProps {
  chat: ChatDoc;
  currentUser: PublicUserProfile;
  usersByUid: Record<string, PublicUserProfile>;
  knownUsers: PublicUserProfile[];
  blockedUids: string[];
  soundsEnabled: boolean;
  onBackMobile: () => void;
  onOpenUserProfile: (user: PublicUserProfile) => void;
  onOpenGiftShopFor: (uid: string) => void;
  onStartCall: (partner: PublicUserProfile, type: 'audio' | 'video', chatId: string) => void;
  onUnblockUser: (targetUid: string) => Promise<void>;
  onSubscribeChannel?: (chatId: string) => Promise<void>;
  onUnsubscribeChannel?: (chatId: string) => Promise<void>;
  onDeleteChannel?: (chatId: string) => Promise<void>;
}

function VoicePlayer({ src, durationSec, isOwn }: { src: string; durationSec: number; isOwn: boolean }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
    } else {
      void audio.play().catch(() => {});
    }
  };

  const formattedDur = `${Math.floor(durationSec / 60)}:${String(Math.round(durationSec % 60)).padStart(2, '0')}`;

  return (
    <div className="flex items-center gap-3 min-w-[200px] sm:min-w-[230px] py-1">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setProgress(0);
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration > 0) {
            setProgress((el.currentTime / el.duration) * 100);
          }
        }}
      />
      <button
        type="button"
        onClick={togglePlay}
        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-transform active:scale-95 ${
          isOwn ? 'bg-white/20 text-white' : 'bg-[#9147FF] text-white'
        }`}
        aria-label={playing ? 'Пауза' : 'Воспроизвести'}
      >
        {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
      </button>
      <div className="flex-1 space-y-1">
        <div className="h-1.5 rounded-full bg-white/20 overflow-hidden">
          <div
            className="h-full rounded-full bg-white transition-all duration-100"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] font-mono-num opacity-80">
          <span>Голосовое</span>
          <span>{formattedDur}</span>
        </div>
      </div>
    </div>
  );
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export function ChatWindow({
  chat,
  currentUser,
  usersByUid,
  knownUsers,
  blockedUids,
  soundsEnabled,
  onBackMobile,
  onOpenUserProfile,
  onOpenGiftShopFor,
  onStartCall,
  onUnblockUser,
  onSubscribeChannel,
  onUnsubscribeChannel,
  onDeleteChannel,
}: ChatWindowProps) {
  const [messages, setMessages] = useState<ChatMessageDoc[]>([]);
  const [readStates, setReadStates] = useState<Record<string, ChatReadStateDoc>>({});
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessageDoc | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessageDoc | null>(null);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [groupTitleEdit, setGroupTitleEdit] = useState(chat.title);
  const [channelDescEdit, setChannelDescEdit] = useState(chat.description || '');
  const [subscribing, setSubscribing] = useState(false);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);

  const fileImageInputRef = useRef<HTMLInputElement>(null);
  const fileVideoInputRef = useRef<HTMLInputElement>(null);
  const fileGenericInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const lastMsgCountRef = useRef<number>(0);

  const partnerUid = useMemo(
    () =>
      chat.type === 'direct'
        ? chat.memberUids.find((uid) => uid !== currentUser.uid) || currentUser.uid
        : null,
    [chat.type, chat.memberUids, currentUser.uid]
  );

  const partner = partnerUid ? usersByUid[partnerUid] : undefined;
  const isPartnerBlocked = Boolean(partnerUid && blockedUids.includes(partnerUid));
  const isChannel = chat.type === 'channel';
  const isChannelOwner = isChannel && chat.createdBy === currentUser.uid;
  const isChatMember = chat.memberUids.includes(currentUser.uid);
  const canCompose = !isChannel || isChannelOwner;

  const headerTitle =
    chat.type === 'direct'
      ? partner?.username || chat.title || 'Пользователь NOVA'
      : chat.title || (isChannel ? 'Канал NOVA' : 'Групповой чат');

  // Subscribe to messages
  useEffect(() => {
    lastMsgCountRef.current = 0;
    const msgPath = `chats/${chat.id}/messages`;
    const q = query(collection(db, msgPath), orderBy('createdAt', 'asc'), limit(120));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as ChatMessageDoc);
        if (lastMsgCountRef.current > 0 && list.length > lastMsgCountRef.current) {
          const latest = list[list.length - 1];
          if (latest && latest.senderId !== currentUser.uid) {
            playMessageReceivedSound(soundsEnabled);
          }
        }
        lastMsgCountRef.current = list.length;
        setMessages(list);
        window.requestAnimationFrame(() => {
          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, msgPath)
    );
    return unsub;
  }, [chat.id, currentUser.uid, soundsEnabled]);

  // Subscribe to readStates & mark own read cursor when opening / receiving
  useEffect(() => {
    if (!isChatMember || isChannel) {
      setReadStates({});
      return;
    }
    const rsPath = `chats/${chat.id}/readStates`;
    const unsub = onSnapshot(
      collection(db, rsPath),
      (snap) => {
        const map: Record<string, ChatReadStateDoc> = {};
        snap.docs.forEach((d) => {
          map[d.id] = d.data() as ChatReadStateDoc;
        });
        setReadStates(map);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, rsPath)
    );
    return unsub;
  }, [chat.id, isChatMember, isChannel]);

  // Mark chat read cleanly when messages load or unreadBy includes currentUser
  useEffect(() => {
    if (!isChatMember) return;
    const markRead = async () => {
      try {
        if (!isChannel) {
          await setDoc(doc(db, `chats/${chat.id}/readStates`, currentUser.uid), {
            uid: currentUser.uid,
            isTyping: false,
            lastReadAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        if (chat.unreadBy.includes(currentUser.uid)) {
          await updateDoc(doc(db, 'chats', chat.id), {
            unreadBy: chat.unreadBy.filter((id) => id !== currentUser.uid),
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Ignore transient sync conflicts
      }
    };
    void markRead();
  }, [chat.id, currentUser.uid, messages.length, chat.unreadBy, isChatMember, isChannel]);

  const typingNames = useMemo(() => {
    return Object.values(readStates)
      .filter((rs) => rs.uid !== currentUser.uid && rs.isTyping)
      .map((rs) => usersByUid[rs.uid]?.username || 'Собеседник');
  }, [readStates, currentUser.uid, usersByUid]);

  const otherReadCutoffMs = useMemo(() => {
    let maxMs = 0;
    Object.values(readStates).forEach((rs) => {
      if (rs.uid !== currentUser.uid && rs.lastReadAt) {
        const ms = rs.lastReadAt.toMillis();
        if (ms > maxMs) maxMs = ms;
      }
    });
    return maxMs;
  }, [readStates, currentUser.uid]);

  const updateTypingState = (isTyping: boolean) => {
    if (!isChatMember || isChannel) return;
    void setDoc(
      doc(db, `chats/${chat.id}/readStates`, currentUser.uid),
      {
        uid: currentUser.uid,
        isTyping,
        lastReadAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {});
  };

  const handleTextChange = (val: string) => {
    setText(val);
    if (!editingMsg && !isChannel && val.trim().length > 0) {
      updateTypingState(true);
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = window.setTimeout(() => {
        updateTypingState(false);
      }, 2200);
    }
  };

  const dispatchMessage = async (payload: {
    type: MessageType;
    text: string;
    mediaUrl?: string;
    fileName?: string;
    fileSize?: number;
    mimeType?: string;
    durationSec?: number;
    giftId?: string;
    previewSummary: string;
  }) => {
    const msgRef = doc(collection(db, `chats/${chat.id}/messages`));
    const batch = writeBatch(db);

    batch.set(msgRef, {
      id: msgRef.id,
      chatId: chat.id,
      senderId: currentUser.uid,
      type: payload.type,
      text: payload.text.slice(0, 4000),
      mediaUrl: (payload.mediaUrl || '').slice(0, 2048),
      fileName: (payload.fileName || '').slice(0, 255),
      fileSize: payload.fileSize ?? 0,
      mimeType: (payload.mimeType || '').slice(0, 128),
      durationSec: payload.durationSec ?? 0,
      replyToId: replyTo?.id || '',
      replyToSenderName: replyTo
        ? (usersByUid[replyTo.senderId]?.username || currentUser.username).slice(0, 64)
        : '',
      replyToPreview: replyTo
        ? (replyTo.text || (replyTo.type === 'voice' ? 'Голосовое' : 'Медиа')).slice(0, 200)
        : '',
      giftId: (payload.giftId || '').slice(0, 64),
      edited: false,
      deleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const otherMembers = chat.memberUids.filter((id) => id !== currentUser.uid);
    batch.update(doc(db, 'chats', chat.id), {
      lastMessageText: payload.previewSummary.slice(0, 500),
      lastMessageType: payload.type,
      lastMessageSenderId: currentUser.uid,
      lastMessageAt: serverTimestamp(),
      unreadBy: otherMembers,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      playMessageSentSound(soundsEnabled);
      setReplyTo(null);
      updateTypingState(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `chats/${chat.id}/messages`);
    }
  };

  const handleSendText = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || isPartnerBlocked) return;

    if (editingMsg) {
      try {
        await updateDoc(doc(db, `chats/${chat.id}/messages`, editingMsg.id), {
          text: trimmed.slice(0, 4000),
          edited: true,
          updatedAt: serverTimestamp(),
        });
        setEditingMsg(null);
        setText('');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `chats/${chat.id}/messages/${editingMsg.id}`);
      }
      return;
    }

    setText('');
    await dispatchMessage({
      type: 'text',
      text: trimmed,
      previewSummary: trimmed,
    });
  };

  const handleFileSelected = async (
    file: File | undefined,
    msgType: 'image' | 'video' | 'file'
  ) => {
    if (!file || isPartnerBlocked) return;
    setShowAttachMenu(false);
    setUploadError('');
    setUploadPct(5);
    try {
      const uploaded = await uploadMediaFile(file, file.name, 'chat_media', (pct) => {
        setUploadPct(pct);
      });
      const summary =
        msgType === 'image'
          ? 'Фотография'
          : msgType === 'video'
            ? 'Видео'
            : `Файл: ${uploaded.fileName}`;
      await dispatchMessage({
        type: msgType,
        text: '',
        mediaUrl: uploaded.url,
        fileName: uploaded.fileName,
        fileSize: uploaded.fileSize,
        mimeType: uploaded.mimeType,
        previewSummary: summary,
      });
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'Ошибка загрузки файла.');
    } finally {
      setUploadPct(null);
    }
  };

  const startVoiceRecording = async () => {
    if (recording || isPartnerBlocked) return;
    setUploadError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recordChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      recordStartRef.current = Date.now();
      setRecordSeconds(0);
      setRecording(true);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds(Math.floor((Date.now() - recordStartRef.current) / 1000));
      }, 400);
    } catch {
      setUploadError('Нет доступа к микрофону. Разрешите доступ в настройках браузера.');
    }
  };

  const stopVoiceRecording = (shouldSend: boolean) => {
    const recorder = mediaRecorderRef.current;
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    const elapsedSec = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
    setRecording(false);
    setRecordSeconds(0);

    if (!recorder) return;
    recorder.onstop = async () => {
      recorder.stream.getTracks().forEach((t) => t.stop());
      if (!shouldSend) return;
      const blob = new Blob(recordChunksRef.current, {
        type: recorder.mimeType || 'audio/webm',
      });
      if (blob.size === 0) return;
      setUploadPct(10);
      try {
        const uploaded = await uploadMediaFile(
          blob,
          `voice_${Date.now()}.webm`,
          'voice_messages',
          (pct) => setUploadPct(pct)
        );
        await dispatchMessage({
          type: 'voice',
          text: '',
          mediaUrl: uploaded.url,
          fileName: uploaded.fileName,
          fileSize: uploaded.fileSize,
          mimeType: uploaded.mimeType,
          durationSec: elapsedSec,
          previewSummary: `Голосовое сообщение (${elapsedSec}с)`,
        });
      } catch (err: unknown) {
        setUploadError(err instanceof Error ? err.message : 'Не удалось отправить голосовое.');
      } finally {
        setUploadPct(null);
      }
    };
    recorder.stop();
  };

  const handleSoftDelete = async (msg: ChatMessageDoc) => {
    try {
      await updateDoc(doc(db, `chats/${chat.id}/messages`, msg.id), {
        text: '',
        mediaUrl: '',
        deleted: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `chats/${chat.id}/messages/${msg.id}`);
    }
  };

  const handleAddGroupMember = async (memberUid: string) => {
    if (chat.type !== 'group' || chat.createdBy !== currentUser.uid) return;
    if (chat.memberUids.includes(memberUid) || chat.memberUids.length >= 50) return;
    await updateDoc(doc(db, 'chats', chat.id), {
      memberUids: [...chat.memberUids, memberUid],
      updatedAt: serverTimestamp(),
    });
  };

  const handleRenameGroup = async () => {
    if (
      (chat.type !== 'group' && chat.type !== 'channel') ||
      chat.createdBy !== currentUser.uid ||
      !groupTitleEdit.trim()
    ) {
      return;
    }
    const payload: Record<string, unknown> = {
      title: groupTitleEdit.trim().slice(0, 80),
      updatedAt: serverTimestamp(),
    };
    if (isChannel) {
      payload.description = channelDescEdit.trim().slice(0, 280);
    }
    await updateDoc(doc(db, 'chats', chat.id), payload);
    setShowGroupModal(false);
  };

  const handleSubscriptionToggle = async () => {
    if (!isChannel || isChannelOwner) return;
    setSubscribing(true);
    try {
      if (isChatMember) {
        await onUnsubscribeChannel?.(chat.id);
      } else {
        await onSubscribeChannel?.(chat.id);
      }
    } finally {
      setSubscribing(false);
    }
  };

  const subtitle = isChannel
    ? `${chat.handle ? `@${chat.handle} · ` : ''}${chat.memberUids.length} подп.`
    : typingNames.length > 0
      ? `${typingNames[0]} печатает...`
      : chat.type === 'group'
        ? `${chat.memberUids.length} участников`
        : partner?.privacyShowOnline && partner?.onlineStatus === 'online'
          ? 'В сети'
          : partner?.privacyShowLastSeen && partner?.lastSeenAt
            ? `Был(а) ${partner.lastSeenAt.toDate().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`
            : 'Не в сети';

  return (
    <div className="relative h-full flex flex-col bg-[#090711] overflow-hidden">
      <ChatBackdrop />

      {/* Chat Top Header */}
      <header className="relative z-20 px-4 py-3 bg-[#0E0B18]/90 backdrop-blur-md border-b border-white/[0.07] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackMobile}
            className="md:hidden w-10 h-10 -ml-1 rounded-xl hover:bg-white/[0.06] flex items-center justify-center text-[#CFC8E8]"
            aria-label="Назад к чатам"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (chat.type === 'direct' && partner) onOpenUserProfile(partner);
              if (chat.type === 'group' || isChannel) {
                setGroupTitleEdit(chat.title);
                setChannelDescEdit(chat.description || '');
                setShowGroupModal(true);
              }
            }}
            className="flex items-center gap-3 min-w-0 text-left group"
          >
            <UserAvatar
              name={headerTitle}
              avatarUrl={chat.type === 'direct' ? partner?.avatarUrl : chat.avatarUrl}
              size="md"
              isOnline={Boolean(partner?.privacyShowOnline && partner?.onlineStatus === 'online')}
              isGroup={chat.type === 'group'}
              isChannel={isChannel}
            />
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold text-white truncate group-hover:text-[#E9D5FF] transition-colors inline-flex items-center gap-1.5">
                {isChannel && <Megaphone className="w-4 h-4 text-[#FF55C8] shrink-0" />}
                <span className="truncate">{headerTitle}</span>
              </h2>
              <p
                className={`text-xs truncate ${
                  typingNames.length > 0 && !isChannel ? 'text-[#FF55C8]' : 'text-[#9C92BD]'
                }`}
              >
                {subtitle}
              </p>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {chat.type === 'direct' && partner && !isPartnerBlocked && (
            <>
              <button
                type="button"
                onClick={() => onStartCall(partner, 'audio', chat.id)}
                className="w-10 h-10 rounded-xl bg-white/[0.05] hover:bg-[#9147FF]/25 text-[#DCD6F7] hover:text-white flex items-center justify-center transition-colors"
                title="Голосовой звонок"
                aria-label="Голосовой звонок"
              >
                <Phone className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onStartCall(partner, 'video', chat.id)}
                className="w-10 h-10 rounded-xl bg-white/[0.05] hover:bg-[#FF55C8]/25 text-[#DCD6F7] hover:text-white flex items-center justify-center transition-colors"
                title="Видеозвонок"
                aria-label="Видеозвонок"
              >
                <Video className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenGiftShopFor(partner.uid)}
                className="w-10 h-10 rounded-xl bg-white/[0.05] hover:bg-[#FF55C8]/25 text-[#FF55C8] flex items-center justify-center transition-colors"
                title="Отправить подарок"
                aria-label="Отправить подарок"
              >
                <Gift className="w-4 h-4" />
              </button>
            </>
          )}
          {chat.type === 'group' && (
            <button
              type="button"
              onClick={() => {
                setGroupTitleEdit(chat.title);
                setShowGroupModal(true);
              }}
              className="w-10 h-10 rounded-xl bg-white/[0.05] hover:bg-white/10 text-[#DCD6F7] flex items-center justify-center transition-colors"
              title="Участники группы"
              aria-label="Участники группы"
            >
              <Users className="w-4 h-4" />
            </button>
          )}
          {isChannel && (
            <button
              type="button"
              onClick={() => {
                setGroupTitleEdit(chat.title);
                setChannelDescEdit(chat.description || '');
                setShowGroupModal(true);
              }}
              className="w-10 h-10 rounded-xl bg-white/[0.05] hover:bg-white/10 text-[#FF55C8] flex items-center justify-center transition-colors"
              title="Информация о канале"
              aria-label="Информация о канале"
            >
              <Megaphone className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Messages Feed */}
      <div className="relative z-10 flex-1 overflow-y-auto px-3 sm:px-6 py-5 space-y-3">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="rounded-3xl bg-[#120E20]/80 backdrop-blur-md border border-white/[0.08] px-6 py-5 max-w-sm space-y-1.5">
              <p className="font-display text-sm font-bold text-white">
                {isChannel ? 'В канале пока нет записей' : 'Начало диалога'}
              </p>
              <p className="text-xs text-[#9C92BD]">
                {isChannel
                  ? isChannelOwner
                    ? 'Опубликуйте первый пост, фото, видео или голосовое сообщение для подписчиков.'
                    : 'Скоро владелец канала опубликует здесь первые посты.'
                  : 'Отправьте сообщение, фото, видео, голосовое или подарок NOVA.'}
              </p>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isOwn = msg.senderId === currentUser.uid;
            const sender = usersByUid[msg.senderId];
            const msgMs = msg.createdAt?.toMillis?.() ?? 0;
            const isRead = isOwn && msgMs > 0 && otherReadCutoffMs >= msgMs;
            const timeStr = msg.createdAt
              ? msg.createdAt.toDate().toLocaleTimeString('ru-RU', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '...';

            if (msg.type === 'call') {
              return (
                <div key={msg.id} className="flex justify-center my-2">
                  <div className="rounded-2xl bg-[#151126]/90 border border-white/[0.07] px-4 py-1.5 text-xs text-[#B8AFD6] flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-[#FF55C8]" />
                    <span>{msg.text}</span>
                    <span className="font-mono-num text-[11px] opacity-70">{timeStr}</span>
                  </div>
                </div>
              );
            }

            const giftMeta = msg.giftId
              ? GIFTS_CATALOG.find((g) => g.id === msg.giftId)
              : undefined;

            return (
              <div
                key={msg.id}
                className={`group flex items-end gap-2 ${
                  isChannel ? 'justify-start' : isOwn ? 'justify-end' : 'justify-start'
                }`}
              >
                {!isOwn && chat.type === 'group' && (
                  <button
                    type="button"
                    onClick={() => sender && onOpenUserProfile(sender)}
                    className="shrink-0 mb-1"
                  >
                    <UserAvatar
                      name={sender?.username || 'Участник'}
                      avatarUrl={sender?.avatarUrl}
                      size="xs"
                    />
                  </button>
                )}

                <div
                  className={`relative rounded-2xl px-3.5 py-2.5 shadow-sm animate-nova-in ${
                    isChannel ? 'max-w-[92%] sm:max-w-[78%]' : 'max-w-[82%] sm:max-w-[68%]'
                  } ${
                    msg.deleted
                      ? 'bg-white/[0.04] border border-white/[0.06] text-[#857BA8] italic'
                      : isOwn && !isChannel
                        ? 'text-white rounded-br-md'
                        : 'bg-[#171328]/95 border border-white/[0.08] text-[#F5F3FF] rounded-bl-md'
                  }`}
                  style={
                    !msg.deleted && isOwn && !isChannel
                      ? {
                          background:
                            'linear-gradient(135deg, #9147FF 0%, #B83FF2 58%, #FF55C8 100%)',
                        }
                      : undefined
                  }
                >
                  {isChannel && !msg.deleted && (
                    <p className="text-xs font-bold text-[#FF55C8] mb-1.5 inline-flex items-center gap-1.5">
                      <Megaphone className="w-3.5 h-3.5" />
                      {chat.title}
                    </p>
                  )}
                  {!isOwn && chat.type === 'group' && !msg.deleted && (
                    <p className="text-[11px] font-semibold text-[#FF55C8] mb-1">
                      {sender?.username || 'Участник'}
                    </p>
                  )}

                  {msg.replyToId && !msg.deleted && (
                    <div className="mb-2 rounded-xl bg-black/25 px-2.5 py-1.5 text-xs border border-white/10">
                      <p className="font-semibold text-[11px] text-white/90 truncate">
                        {msg.replyToSenderName}
                      </p>
                      <p className="text-[11px] text-white/75 truncate">{msg.replyToPreview}</p>
                    </div>
                  )}

                  {msg.deleted ? (
                    <p className="text-xs">Сообщение удалено</p>
                  ) : (
                    <>
                      {msg.type === 'gift' && giftMeta && (
                        <div className="mb-1.5 rounded-xl bg-black/25 p-3 flex items-center gap-3 border border-white/15">
                          <GiftArtwork giftId={giftMeta.id} className="w-12 h-12 shrink-0" />
                          <div>
                            <p className="font-display text-sm font-bold text-white">
                              Подарок: {giftMeta.name}
                            </p>
                            <p className="text-xs text-white/80">{giftMeta.price} кристаллов</p>
                          </div>
                        </div>
                      )}

                      {msg.type === 'image' && msg.mediaUrl && (
                        <button
                          type="button"
                          onClick={() => setLightboxUrl(msg.mediaUrl)}
                          className="block rounded-xl overflow-hidden mb-1.5"
                        >
                          <img
                            src={msg.mediaUrl}
                            alt={msg.fileName || 'Фото'}
                            referrerPolicy="no-referrer"
                            className="max-h-72 w-auto object-cover rounded-xl"
                          />
                        </button>
                      )}

                      {msg.type === 'video' && msg.mediaUrl && (
                        <video
                          src={msg.mediaUrl}
                          controls
                          className="max-h-72 w-full rounded-xl mb-1.5 bg-black"
                        />
                      )}

                      {msg.type === 'voice' && msg.mediaUrl && (
                        <VoicePlayer
                          src={msg.mediaUrl}
                          durationSec={msg.durationSec}
                          isOwn={isOwn}
                        />
                      )}

                      {msg.type === 'file' && msg.mediaUrl && (
                        <a
                          href={msg.mediaUrl}
                          download={msg.fileName || 'file'}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-3 p-2.5 rounded-xl bg-black/20 hover:bg-black/30 transition-colors mb-1"
                        >
                          <FileText className="w-5 h-5 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium truncate">{msg.fileName || 'Файл'}</p>
                            <p className="text-[10px] opacity-75 font-mono-num">
                              {formatFileSize(msg.fileSize)}
                            </p>
                          </div>
                          <Download className="w-4 h-4 shrink-0 opacity-80" />
                        </a>
                      )}

                      {msg.text && (
                        <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                          {msg.text}
                        </p>
                      )}
                    </>
                  )}

                  <div className="mt-1 flex items-center justify-end gap-1.5 text-[10px] opacity-80">
                    {msg.edited && !msg.deleted && <span>изм.</span>}
                    <span className="font-mono-num">{timeStr}</span>
                    {isOwn &&
                      !isChannel &&
                      !msg.deleted &&
                      (isRead ? (
                        <span title="Прочитано" className="inline-flex">
                          <CheckCheck className="w-3.5 h-3.5 text-white" />
                        </span>
                      ) : (
                        <span title="Доставлено" className="inline-flex">
                          <Check className="w-3.5 h-3.5 text-white/75" />
                        </span>
                      ))}
                  </div>

                  {/* Quick Hover Actions */}
                  {!msg.deleted && canCompose && (
                    <div
                      className={`absolute top-1/2 -translate-y-1/2 hidden group-hover:flex items-center gap-1 bg-[#141023] border border-white/10 rounded-xl p-1 shadow-lg ${
                        isOwn && !isChannel ? '-left-24' : '-right-24'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMsg(null);
                          setReplyTo(msg);
                        }}
                        className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center text-[#CFC8E8]"
                        title="Ответить"
                      >
                        <Reply className="w-3.5 h-3.5" />
                      </button>
                      {isOwn && msg.type === 'text' && (
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTo(null);
                            setEditingMsg(msg);
                            setText(msg.text);
                          }}
                          className="w-7 h-7 rounded-lg hover:bg-white/10 flex items-center justify-center text-[#CFC8E8]"
                          title="Редактировать"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {isOwn && (
                        <button
                          type="button"
                          onClick={() => void handleSoftDelete(msg)}
                          className="w-7 h-7 rounded-lg hover:bg-rose-500/20 flex items-center justify-center text-rose-300"
                          title="Удалить"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Upload progress & errors */}
      {(uploadPct !== null || uploadError) && (
        <div className="relative z-20 px-4 py-2 bg-[#120E20] border-t border-white/[0.06] text-xs">
          {uploadPct !== null && (
            <div className="space-y-1">
              <div className="flex justify-between text-[#CFC8E8]">
                <span>Загрузка медиафайла...</span>
                <span className="font-mono-num">{uploadPct}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#9147FF] to-[#FF55C8] transition-all"
                  style={{ width: `${uploadPct}%` }}
                />
              </div>
            </div>
          )}
          {uploadError && <p className="text-rose-300">{uploadError}</p>}
        </div>
      )}

      {/* Reply / Edit Context Bar */}
      {(replyTo || editingMsg) && (
        <div className="relative z-20 px-4 py-2.5 bg-[#120E20]/95 border-t border-white/[0.08] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#FF55C8]">
              {editingMsg
                ? 'Редактирование сообщения'
                : `Ответ для ${usersByUid[replyTo!.senderId]?.username || 'собеседника'}`}
            </p>
            <p className="text-xs text-[#A69EC2] truncate">
              {editingMsg
                ? editingMsg.text
                : replyTo?.text || 'Медиавложение'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setReplyTo(null);
              setEditingMsg(null);
              if (editingMsg) setText('');
            }}
            className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-[#A69EC2]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Message Composer / Channel Subscription Bar */}
      {isChannel && !isChannelOwner ? (
        <div className="relative z-20 p-4 bg-[#0E0B18]/95 backdrop-blur-md border-t border-white/[0.07] flex items-center justify-between gap-3">
          {!isChatMember ? (
            <>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">{chat.title}</p>
                <p className="text-xs text-[#9C92BD] truncate">
                  {chat.handle ? `@${chat.handle} · ` : ''}
                  {chat.memberUids.length} подписчиков
                </p>
              </div>
              <button
                type="button"
                disabled={subscribing}
                onClick={() => void handleSubscriptionToggle()}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-xs font-semibold text-white hover:opacity-95 transition-opacity whitespace-nowrap disabled:opacity-50"
              >
                {subscribing ? 'Подписка...' : 'Подписаться на канал'}
              </button>
            </>
          ) : (
            <>
              <p className="text-xs text-[#A69EC2]">
                Вы подписаны на канал · Публикации может размещать только владелец
              </p>
              <button
                type="button"
                disabled={subscribing}
                onClick={() => void handleSubscriptionToggle()}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white whitespace-nowrap disabled:opacity-50"
              >
                {subscribing ? '...' : 'Отписаться'}
              </button>
            </>
          )}
        </div>
      ) : isPartnerBlocked && partnerUid ? (
        <div className="relative z-20 p-4 bg-[#0E0B18] border-t border-white/[0.07] flex items-center justify-between gap-3">
          <p className="text-xs text-[#A69EC2]">
            Вы заблокировали этого пользователя. Разблокируйте, чтобы отправлять сообщения.
          </p>
          <button
            type="button"
            onClick={() => void onUnblockUser(partnerUid)}
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white whitespace-nowrap"
          >
            Разблокировать
          </button>
        </div>
      ) : (
        <div className="relative z-20 px-3 sm:px-5 py-3 bg-[#0E0B18]/95 backdrop-blur-md border-t border-white/[0.07]">
          {/* Hidden file pickers */}
          <input
            ref={fileImageInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void handleFileSelected(e.target.files?.[0], 'image');
              e.target.value = '';
            }}
          />
          <input
            ref={fileVideoInputRef}
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => {
              void handleFileSelected(e.target.files?.[0], 'video');
              e.target.value = '';
            }}
          />
          <input
            ref={fileGenericInputRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              void handleFileSelected(e.target.files?.[0], 'file');
              e.target.value = '';
            }}
          />

          {showAttachMenu && (
            <div className="absolute bottom-16 left-4 rounded-2xl bg-[#161227] border border-white/12 p-2 shadow-2xl flex flex-col gap-1 min-w-[180px] animate-nova-in">
              <button
                type="button"
                onClick={() => fileImageInputRef.current?.click()}
                className="px-3 py-2 rounded-xl hover:bg-white/[0.07] text-xs text-white flex items-center gap-2.5 text-left"
              >
                <ImageIcon className="w-4 h-4 text-[#FF55C8]" />
                Фотография
              </button>
              <button
                type="button"
                onClick={() => fileVideoInputRef.current?.click()}
                className="px-3 py-2 rounded-xl hover:bg-white/[0.07] text-xs text-white flex items-center gap-2.5 text-left"
              >
                <Film className="w-4 h-4 text-[#9147FF]" />
                Видео
              </button>
              <button
                type="button"
                onClick={() => fileGenericInputRef.current?.click()}
                className="px-3 py-2 rounded-xl hover:bg-white/[0.07] text-xs text-white flex items-center gap-2.5 text-left"
              >
                <FileText className="w-4 h-4 text-[#C084FC]" />
                Документ / Файл
              </button>
            </div>
          )}

          {recording ? (
            <div className="flex items-center justify-between gap-3 bg-[#171229] border border-[#FF55C8]/40 rounded-2xl px-4 py-2.5">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-rose-500 animate-pulse" />
                <span className="text-sm font-mono-num text-white">
                  Запись: {Math.floor(recordSeconds / 60)}:
                  {String(recordSeconds % 60).padStart(2, '0')}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => stopVoiceRecording(false)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs text-[#CFC8E8]"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={() => stopVoiceRecording(true)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-xs font-medium text-white inline-flex items-center gap-1.5"
                >
                  <Square className="w-3 h-3 fill-current" />
                  Отправить
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSendText} className="flex items-end gap-2">
              <button
                type="button"
                onClick={() => setShowAttachMenu((v) => !v)}
                className="w-11 h-11 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-[#BFB7DA] hover:text-white flex items-center justify-center shrink-0 transition-colors"
                title="Прикрепить фото, видео или файл"
                aria-label="Прикрепить файл"
              >
                <Paperclip className="w-5 h-5" />
              </button>

              <textarea
                rows={1}
                value={text}
                onChange={(e) => handleTextChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendText();
                  }
                }}
                placeholder={
                  isChannel ? 'Опубликовать запись в канал...' : 'Сообщение в NOVA...'
                }
                className="flex-1 min-h-[44px] max-h-32 px-4 py-2.5 rounded-2xl bg-[#161227] border border-white/[0.08] text-sm text-white placeholder-[#736993] focus:outline-none focus:border-[#9147FF] resize-none"
              />

              {text.trim() ? (
                <button
                  type="submit"
                  className="w-11 h-11 rounded-xl bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-white flex items-center justify-center shrink-0 hover:opacity-95 active:scale-95 transition-all shadow-[0_4px_16px_rgba(145,71,255,0.4)]"
                  aria-label="Отправить сообщение"
                >
                  <Send className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void startVoiceRecording()}
                  className="w-11 h-11 rounded-xl bg-white/[0.06] hover:bg-[#9147FF]/30 text-[#E9D5FF] flex items-center justify-center shrink-0 transition-colors"
                  title="Записать голосовое сообщение"
                  aria-label="Записать голосовое"
                >
                  <Mic className="w-5 h-5" />
                </button>
              )}
            </form>
          )}
        </div>
      )}

      {/* Image Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center"
            aria-label="Закрыть просмотр"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Просмотр фото"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[90vh] rounded-2xl object-contain"
          />
        </div>
      )}

      {/* Group / Channel Info Modal */}
      {showGroupModal && (chat.type === 'group' || isChannel) && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#120E20] border border-white/12 p-6 space-y-5 animate-nova-in">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">
                {isChannel ? 'Информация о канале' : 'Информация о группе'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGroupModal(false)}
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#A69EC2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isChannel && (
              <div className="rounded-2xl bg-white/[0.03] border border-white/[0.07] p-4 space-y-1.5">
                <p className="font-display text-base font-bold text-white">{chat.title}</p>
                {chat.handle && (
                  <p className="text-xs font-mono-num text-[#FF55C8]">@{chat.handle}</p>
                )}
                <p className="text-xs text-[#BFB7DA] leading-relaxed">
                  {chat.description || 'Описание канала пока не добавлено.'}
                </p>
              </div>
            )}

            {chat.createdBy === currentUser.uid && (
              <div className="space-y-2.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={80}
                    value={groupTitleEdit}
                    onChange={(e) => setGroupTitleEdit(e.target.value)}
                    className="flex-1 min-h-[40px] px-3.5 rounded-xl bg-[#18132B] border border-white/10 text-sm text-white focus:outline-none focus:border-[#9147FF]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleRenameGroup()}
                    className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-xs font-medium text-white"
                  >
                    Сохранить
                  </button>
                </div>
                {isChannel && (
                  <textarea
                    rows={2}
                    maxLength={280}
                    value={channelDescEdit}
                    onChange={(e) => setChannelDescEdit(e.target.value)}
                    placeholder="Описание канала..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[#18132B] border border-white/10 text-xs text-white focus:outline-none focus:border-[#9147FF] resize-none"
                  />
                )}
              </div>
            )}

            <div className="space-y-2 max-h-52 overflow-y-auto">
              <p className="text-xs font-semibold text-[#A69EC2]">
                {isChannel
                  ? `Подписчики (${chat.memberUids.length})`
                  : `Участники (${chat.memberUids.length})`}
              </p>
              {chat.memberUids.map((uid) => {
                const m = usersByUid[uid];
                return (
                  <button
                    key={uid}
                    type="button"
                    onClick={() => {
                      if (m) {
                        setShowGroupModal(false);
                        onOpenUserProfile(m);
                      }
                    }}
                    className="w-full p-2 rounded-xl hover:bg-white/[0.05] flex items-center gap-3 text-left"
                  >
                    <UserAvatar
                      name={m?.username || 'Участник'}
                      avatarUrl={m?.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-white truncate">{m?.username || uid}</p>
                      <p className="text-xs text-[#8D83AF] font-mono-num">
                        {m ? `@${m.novaId}` : ''}
                      </p>
                    </div>
                    {uid === chat.createdBy && (
                      <span className="text-[11px] text-[#FF55C8]">Создатель</span>
                    )}
                  </button>
                );
              })}
            </div>

            {chat.type === 'group' && chat.createdBy === currentUser.uid && (
              <div className="pt-2 border-t border-white/[0.07] space-y-2">
                <p className="text-xs font-semibold text-[#A69EC2] inline-flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5" />
                  Добавить участника
                </p>
                <div className="max-h-32 overflow-y-auto space-y-1">
                  {knownUsers
                    .filter((u) => !chat.memberUids.includes(u.uid))
                    .map((u) => (
                      <button
                        key={u.uid}
                        type="button"
                        onClick={() => void handleAddGroupMember(u.uid)}
                        className="w-full px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-between text-xs text-white"
                      >
                        <span>{u.username}</span>
                        <span className="text-[#FF55C8]">Добавить</span>
                      </button>
                    ))}
                </div>
              </div>
            )}

            {isChannel && isChannelOwner && onDeleteChannel && (
              <button
                type="button"
                onClick={() => {
                  setShowGroupModal(false);
                  void onDeleteChannel(chat.id);
                }}
                className="w-full min-h-[40px] rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-xs font-medium text-rose-200 transition-colors"
              >
                Удалить канал
              </button>
            )}

            {isChannel && !isChannelOwner && (
              <button
                type="button"
                disabled={subscribing}
                onClick={() => {
                  setShowGroupModal(false);
                  void handleSubscriptionToggle();
                }}
                className="w-full min-h-[42px] rounded-xl bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-xs font-semibold text-white hover:opacity-95 transition-opacity"
              >
                {isChatMember ? 'Отписаться от канала' : 'Подписаться на канал'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
