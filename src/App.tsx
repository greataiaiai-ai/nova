import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { MessageSquarePlus, Sparkles } from 'lucide-react';
import type { GiftItem } from './data/catalog';
import {
  buyProfileBackground,
  buyTextSkin,
  equipProfileBackground,
  equipTextSkin,
  fetchMyEconomy,
  sendActivityHeartbeat,
} from './lib/api';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import type {
  CallSessionDoc,
  ChatDoc,
  EconomyMeState,
  PrivacyCallScope,
  PrivateUserProfile,
  PublicUserProfile,
  VideoQuality,
} from './types/nova';
import { AuthScreen } from './components/AuthScreen';
import { CallOverlay } from './components/CallOverlay';
import { ChatBackdrop } from './components/ChatBackdrop';
import { ChatSidebar, type NavSection } from './components/ChatSidebar';
import { ChatWindow } from './components/ChatWindow';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NewChatModal } from './components/NewChatModal';
import { NovaLogo } from './components/NovaLogo';
import { ProfileView } from './components/ProfileView';
import { SendGiftModal } from './components/SendGiftModal';
import { SettingsView } from './components/SettingsView';

function buildDefaultHandle(uid: string, email: string | null): string {
  const prefix = (email?.split('@')[0] || 'nova')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 12);
  const suffix = uid.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6);
  const combined = `${prefix || 'user'}_${suffix || '001'}`;
  return combined.slice(0, 24);
}

function getDirectKey(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}

function NovaWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);

  const [publicProfile, setPublicProfile] = useState<PublicUserProfile | null>(null);
  const [privateProfile, setPrivateProfile] = useState<PrivateUserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [economyMe, setEconomyMe] = useState<EconomyMeState | null>(null);
  const [chats, setChats] = useState<ChatDoc[]>([]);
  const [publicChannels, setPublicChannels] = useState<ChatDoc[]>([]);
  const [usersByUid, setUsersByUid] = useState<Record<string, PublicUserProfile>>({});
  const [discoverableUsers, setDiscoverableUsers] = useState<PublicUserProfile[]>([]);

  const [activeSection, setActiveSection] = useState<NavSection>('chats');
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const [inspectedUser, setInspectedUser] = useState<PublicUserProfile | null>(null);
  const [giftTargetUser, setGiftTargetUser] = useState<PublicUserProfile | null>(null);
  const [newChatInitialMode, setNewChatInitialMode] = useState<'direct' | 'group' | 'channel'>('group');
  const [showNewChatModal, setShowNewChatModal] = useState(false);

  const [activeCall, setActiveCall] = useState<CallSessionDoc | null>(null);
  const [crystalToast, setCrystalToast] = useState<string | null>(null);

  const sessionIdRef = useRef<string>(
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
  );
  const lastInteractionRef = useRef<number>(Date.now());

  const ensureUserProvisioned = useCallback(async (user: User) => {
    if (!user.emailVerified) return;
    setProfileLoading(true);
    try {
      const pubRef = doc(db, 'users', user.uid);
      const privRef = doc(db, 'users_private', user.uid);
      const [pubSnap, privSnap] = await Promise.all([getDoc(pubRef), getDoc(privRef)]);

      if (!pubSnap.exists()) {
        let handle = buildDefaultHandle(user.uid, user.email);
        const handleSnap = await getDoc(doc(db, 'nova_handles', handle));
        if (handleSnap.exists() && handleSnap.data()?.uid !== user.uid) {
          handle = `nova_${user.uid.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)}`;
        }

        const displayName = (
          user.displayName ||
          user.email?.split('@')[0] ||
          'Пользователь NOVA'
        ).slice(0, 64);

        const batch = writeBatch(db);
        batch.set(doc(db, 'nova_handles', handle), {
          uid: user.uid,
          handle,
          createdAt: serverTimestamp(),
        });
        batch.set(pubRef, {
          uid: user.uid,
          novaId: handle,
          username: displayName,
          bio: '',
          avatarUrl: (user.photoURL || '').slice(0, 1024),
          equippedBackground: 'default',
          onlineStatus: 'online',
          isDiscoverable: true,
          privacyShowOnline: true,
          privacyShowLastSeen: true,
          privacyAllowCallsFrom: 'everyone',
          lastSeenAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } else {
        await updateDoc(pubRef, {
          onlineStatus: 'online',
          lastSeenAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (!privSnap.exists()) {
        await setDoc(privRef, {
          uid: user.uid,
          email: (user.email || 'user@nova.app').slice(0, 254),
          blockedUids: [],
          settingsNotifications: true,
          settingsSounds: true,
          settingsCallRingtone: true,
          settingsCallVideoQuality: 'hd',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user && user.emailVerified) {
        void ensureUserProvisioned(user);
      } else {
        setPublicProfile(null);
        setPrivateProfile(null);
        setEconomyMe(null);
        setChats([]);
      }
    });
    return unsub;
  }, [ensureUserProvisioned]);

  const verifiedUid =
    authReady && firebaseUser && firebaseUser.emailVerified ? firebaseUser.uid : null;

  useEffect(() => {
    if (!verifiedUid) return;
    const unsubPub = onSnapshot(
      doc(db, 'users', verifiedUid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as PublicUserProfile;
          setPublicProfile(data);
          setUsersByUid((prev) => ({ ...prev, [data.uid]: data }));
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${verifiedUid}`)
    );

    const unsubPriv = onSnapshot(
      doc(db, 'users_private', verifiedUid),
      (snap) => {
        if (snap.exists()) {
          setPrivateProfile(snap.data() as PrivateUserProfile);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users_private/${verifiedUid}`)
    );

    return () => {
      unsubPub();
      unsubPriv();
    };
  }, [verifiedUid]);

  useEffect(() => {
    if (!verifiedUid) return;
    const handleVisibility = () => {
      const status = document.visibilityState === 'visible' ? 'online' : 'offline';
      void updateDoc(doc(db, 'users', verifiedUid), {
        onlineStatus: status,
        lastSeenAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [verifiedUid]);

  const refreshEconomy = useCallback(async () => {
    if (!verifiedUid) return;
    try {
      const data = await fetchMyEconomy();
      setEconomyMe(data);
    } catch {
      // Transient fetch retry
    }
  }, [verifiedUid]);

  useEffect(() => {
    if (!verifiedUid) return;
    void refreshEconomy();

    const markActive = () => {
      lastInteractionRef.current = Date.now();
    };
    window.addEventListener('pointerdown', markActive, { passive: true });
    window.addEventListener('keydown', markActive, { passive: true });
    window.addEventListener('scroll', markActive, { passive: true });
    window.addEventListener('input', markActive, { passive: true });

    const intervalId = window.setInterval(async () => {
      const isVisible = document.visibilityState === 'visible';
      const hasRecentInteraction = Date.now() - lastInteractionRef.current <= 45_000;
      try {
        const res = await sendActivityHeartbeat({
          sessionId: sessionIdRef.current,
          isVisible,
          hasRecentInteraction,
        });
        setEconomyMe((prev) =>
          prev
            ? {
                ...prev,
                crystals: res.crystals,
                totalActiveSeconds: res.totalActiveSeconds,
                secondsIntoMilestone: res.secondsIntoMilestone,
              }
            : prev
        );
        if (res.crystalsAwarded > 0) {
          setCrystalToast(`Начислено +${res.crystalsAwarded} кристаллов за активность в NOVA!`);
          window.setTimeout(() => setCrystalToast(null), 5000);
          void refreshEconomy();
        }
      } catch {
        // Ignore transient network errors
      }
    }, 30_000);

    return () => {
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('keydown', markActive);
      window.removeEventListener('scroll', markActive);
      window.removeEventListener('input', markActive);
      window.clearInterval(intervalId);
    };
  }, [verifiedUid, refreshEconomy]);

  useEffect(() => {
    if (!verifiedUid) return;
    const q = query(
      collection(db, 'chats'),
      where('memberUids', 'array-contains', verifiedUid),
      limit(80)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as ChatDoc)
          .sort((a, b) => {
            const am = a.lastMessageAt?.toMillis?.() ?? 0;
            const bm = b.lastMessageAt?.toMillis?.() ?? 0;
            return bm - am;
          });
        setChats(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chats')
    );
    return unsub;
  }, [verifiedUid]);

  useEffect(() => {
    if (!verifiedUid) {
      setPublicChannels([]);
      return;
    }
    const q = query(
      collection(db, 'chats'),
      where('isPublic', '==', true),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as ChatDoc)
          .filter((c) => c.type === 'channel')
          .sort((a, b) => b.memberUids.length - a.memberUids.length);
        setPublicChannels(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chats')
    );
    return unsub;
  }, [verifiedUid]);

  const neededUidsKey = useMemo(() => {
    const set = new Set<string>();
    chats.forEach((c) => c.memberUids.forEach((uid) => set.add(uid)));
    (privateProfile?.blockedUids || []).forEach((uid) => set.add(uid));
    return Array.from(set).sort().join(',');
  }, [chats, privateProfile?.blockedUids]);

  useEffect(() => {
    if (!verifiedUid || !neededUidsKey) return;
    const uids = neededUidsKey.split(',').filter(Boolean);
    const unsubs = uids.map((uid) =>
      onSnapshot(
        doc(db, 'users', uid),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as PublicUserProfile;
            setUsersByUid((prev) => ({ ...prev, [uid]: data }));
          }
        },
        () => {}
      )
    );
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [verifiedUid, neededUidsKey]);

  const searchUsers = useCallback(
    async (queryText: string): Promise<PublicUserProfile[]> => {
      if (!verifiedUid) return [];
      try {
        const q = query(
          collection(db, 'users'),
          where('isDiscoverable', '==', true),
          limit(50)
        );
        const snap = await getDocs(q);
        const list = snap.docs.map((d) => d.data() as PublicUserProfile);
        setDiscoverableUsers(list);
        setUsersByUid((prev) => {
          const next = { ...prev };
          list.forEach((u) => {
            next[u.uid] = u;
          });
          return next;
        });

        const clean = queryText.toLowerCase().replace(/^@/, '');
        if (!clean) return list;
        return list.filter(
          (u) =>
            u.username.toLowerCase().includes(clean) ||
            u.novaId.toLowerCase().includes(clean)
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'users');
      }
    },
    [verifiedUid]
  );

  const searchPublicChannels = useCallback(
    async (queryText: string): Promise<ChatDoc[]> => {
      if (!verifiedUid) return [];
      try {
        const q = query(
          collection(db, 'chats'),
          where('isPublic', '==', true),
          limit(50)
        );
        const snap = await getDocs(q);
        const list = snap.docs
          .map((d) => d.data() as ChatDoc)
          .filter((c) => c.type === 'channel');
        setPublicChannels(list);

        const clean = queryText.toLowerCase().replace(/^@/, '');
        if (!clean) return list;
        return list.filter(
          (ch) =>
            ch.title.toLowerCase().includes(clean) ||
            (ch.handle || '').toLowerCase().includes(clean) ||
            (ch.description || '').toLowerCase().includes(clean)
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'chats');
      }
    },
    [verifiedUid]
  );

  const searchGlobal = useCallback(
    async (queryText: string) => {
      const [users, channels] = await Promise.all([
        searchUsers(queryText),
        searchPublicChannels(queryText),
      ]);
      return { users, channels };
    },
    [searchUsers, searchPublicChannels]
  );

  useEffect(() => {
    if (verifiedUid) {
      void searchUsers('');
    }
  }, [verifiedUid, searchUsers]);

  useEffect(() => {
    if (!verifiedUid) return;
    const q = query(
      collection(db, 'calls'),
      where('calleeId', '==', verifiedUid),
      where('status', '==', 'ringing'),
      limit(5)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const incoming = snap.docs
          .map((d) => d.data() as CallSessionDoc)
          .find((c) => {
            const isBlocked = privateProfile?.blockedUids.includes(c.callerId);
            const callsDenied = publicProfile?.privacyAllowCallsFrom === 'nobody';
            return !isBlocked && !callsDenied;
          });
        if (incoming && !activeCall) {
          setActiveCall(incoming);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'calls')
    );
    return unsub;
  }, [verifiedUid, activeCall, privateProfile?.blockedUids, publicProfile?.privacyAllowCallsFrom]);

  const knownUsersList = useMemo(() => {
    const map = new Map<string, PublicUserProfile>();
    discoverableUsers.forEach((u) => map.set(u.uid, u));
    Object.values(usersByUid).forEach((u) => map.set(u.uid, u));
    return Array.from(map.values());
  }, [discoverableUsers, usersByUid]);

  const createOrOpenDirectChat = useCallback(
    async (targetUser: PublicUserProfile): Promise<ChatDoc> => {
      if (!publicProfile) throw new Error('Профиль не загружен.');
      const key = getDirectKey(publicProfile.uid, targetUser.uid);
      const existing = chats.find((c) => c.type === 'direct' && c.directKey === key);
      if (existing) {
        setActiveChatId(existing.id);
        setActiveSection('chats');
        setInspectedUser(null);
        setMobileShowDetail(true);
        return existing;
      }

      const newChatRef = doc(collection(db, 'chats'));
      const newChat: ChatDoc = {
        id: newChatRef.id,
        type: 'direct',
        title: '',
        avatarUrl: '',
        directKey: key,
        createdBy: publicProfile.uid,
        memberUids: [publicProfile.uid, targetUser.uid],
        unreadBy: [],
        lastMessageText: '',
        lastMessageType: 'system',
        lastMessageSenderId: '',
        lastMessageAt: null,
        createdAt: null,
        updatedAt: null,
      };

      await setDoc(newChatRef, {
        ...newChat,
        lastMessageAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setActiveChatId(newChatRef.id);
      setActiveSection('chats');
      setInspectedUser(null);
      setMobileShowDetail(true);
      return newChat;
    },
    [publicProfile, chats]
  );

  const createGroupChat = async (title: string, members: PublicUserProfile[]) => {
    if (!publicProfile) return;
    const memberUids = Array.from(
      new Set([publicProfile.uid, ...members.map((m) => m.uid)])
    ).slice(0, 50);
    const chatRef = doc(collection(db, 'chats'));
    await setDoc(chatRef, {
      id: chatRef.id,
      type: 'group',
      title: title.slice(0, 80),
      avatarUrl: '',
      directKey: '',
      createdBy: publicProfile.uid,
      memberUids,
      unreadBy: memberUids.filter((id) => id !== publicProfile.uid),
      lastMessageText: 'Группа создана',
      lastMessageType: 'system',
      lastMessageSenderId: publicProfile.uid,
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setActiveChatId(chatRef.id);
    setActiveSection('chats');
    setMobileShowDetail(true);
  };

  const createChannel = async (payload: {
    title: string;
    handle: string;
    description: string;
    isPublic: boolean;
  }) => {
    if (!publicProfile) return;
    const cleanHandle = payload.handle.trim().toLowerCase().replace(/^@/, '');
    if (cleanHandle) {
      if (!/^[a-z0-9_]{3,24}$/.test(cleanHandle)) {
        throw new Error('Адрес канала должен содержать 3–24 символа (a-z, 0-9, _).');
      }
      const existingHandle = await getDoc(doc(db, 'nova_handles', cleanHandle));
      if (existingHandle.exists()) {
        throw new Error('Этот @адрес уже занят пользователем или другим каналом.');
      }
    }

    const chatRef = doc(collection(db, 'chats'));
    const batch = writeBatch(db);
    if (cleanHandle) {
      batch.set(doc(db, 'nova_handles', cleanHandle), {
        uid: publicProfile.uid,
        handle: cleanHandle,
        createdAt: serverTimestamp(),
      });
    }
    batch.set(chatRef, {
      id: chatRef.id,
      type: 'channel',
      title: payload.title.slice(0, 80),
      description: payload.description.slice(0, 280),
      handle: cleanHandle,
      isPublic: payload.isPublic,
      avatarUrl: '',
      directKey: '',
      createdBy: publicProfile.uid,
      memberUids: [publicProfile.uid],
      unreadBy: [],
      lastMessageText: 'Канал создан',
      lastMessageType: 'system',
      lastMessageSenderId: publicProfile.uid,
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    setActiveChatId(chatRef.id);
    setActiveSection('chats');
    setInspectedUser(null);
    setMobileShowDetail(true);
  };

  const handleSubscribeChannel = async (chatId: string) => {
    if (!publicProfile) return;
    await updateDoc(doc(db, 'chats', chatId), {
      memberUids: arrayUnion(publicProfile.uid),
      updatedAt: serverTimestamp(),
    });
  };

  const handleUnsubscribeChannel = async (chatId: string) => {
    if (!publicProfile) return;
    await updateDoc(doc(db, 'chats', chatId), {
      memberUids: arrayRemove(publicProfile.uid),
      unreadBy: arrayRemove(publicProfile.uid),
      updatedAt: serverTimestamp(),
    });
  };

  const handleDeleteChannel = async (chatId: string) => {
    if (!publicProfile) return;
    const target = chats.find((c) => c.id === chatId);
    await deleteDoc(doc(db, 'chats', chatId));
    if (target?.handle) {
      await deleteDoc(doc(db, 'nova_handles', target.handle)).catch(() => {});
    }
    setActiveChatId(null);
    setMobileShowDetail(false);
  };

  const handleStartCall = async (
    partner: PublicUserProfile,
    callType: 'audio' | 'video',
    existingChatId?: string
  ) => {
    if (!publicProfile) return;
    const chat = existingChatId
      ? chats.find((c) => c.id === existingChatId) || (await createOrOpenDirectChat(partner))
      : await createOrOpenDirectChat(partner);

    const callRef = doc(collection(db, 'calls'));
    setActiveCall({
      id: callRef.id,
      chatId: chat.id,
      callerId: publicProfile.uid,
      calleeId: partner.uid,
      callerName: publicProfile.username,
      callerAvatar: publicProfile.avatarUrl,
      callType,
      status: 'ringing',
      offerType: '',
      offerSdp: '',
      answerType: '',
      answerSdp: '',
      createdAt: null,
      updatedAt: null,
    });
  };

  const handleGiftSentToUser = async (
    recipient: PublicUserProfile,
    gift: GiftItem,
    note: string
  ) => {
    if (!publicProfile) return;
    const chat = await createOrOpenDirectChat(recipient);
    const msgRef = doc(collection(db, `chats/${chat.id}/messages`));
    const batch = writeBatch(db);
    batch.set(msgRef, {
      id: msgRef.id,
      chatId: chat.id,
      senderId: publicProfile.uid,
      type: 'gift',
      text: note.slice(0, 4000),
      mediaUrl: '',
      fileName: '',
      fileSize: 0,
      mimeType: '',
      durationSec: 0,
      replyToId: '',
      replyToSenderName: '',
      replyToPreview: '',
      giftId: gift.id,
      edited: false,
      deleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'chats', chat.id), {
      lastMessageText: `Подарок: ${gift.name}`,
      lastMessageType: 'gift',
      lastMessageSenderId: publicProfile.uid,
      lastMessageAt: serverTimestamp(),
      unreadBy: chat.memberUids.filter((id) => id !== publicProfile.uid),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    await refreshEconomy();
  };

  const handleBuyOrEquipBackground = async (bgId: string, isOwned: boolean) => {
    if (!publicProfile) return;
    if (isOwned) {
      await equipProfileBackground(bgId);
    } else {
      await buyProfileBackground(bgId);
    }
    await updateDoc(doc(db, 'users', publicProfile.uid), {
      equippedBackground: bgId,
      updatedAt: serverTimestamp(),
    });
    await refreshEconomy();
  };

  const handleBuyOrEquipTextSkin = async (skinId: string, isOwned: boolean) => {
    if (isOwned) {
      await equipTextSkin(skinId);
    } else {
      await buyTextSkin(skinId);
    }
    await refreshEconomy();
  };

  const handleSaveProfile = async (updates: {
    username: string;
    novaId: string;
    bio: string;
    avatarUrl: string;
  }) => {
    if (!publicProfile) return;
    const nextHandle = updates.novaId.toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(nextHandle)) {
      throw new Error('ID должен содержать от 3 до 24 символов (a-z, 0-9, _).');
    }

    if (nextHandle !== publicProfile.novaId) {
      const targetHandleRef = doc(db, 'nova_handles', nextHandle);
      const existingHandle = await getDoc(targetHandleRef);
      if (existingHandle.exists() && existingHandle.data()?.uid !== publicProfile.uid) {
        throw new Error('Этот уникальный ID уже занят другим пользователем.');
      }
      const batch = writeBatch(db);
      batch.set(targetHandleRef, {
        uid: publicProfile.uid,
        handle: nextHandle,
        createdAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'nova_handles', publicProfile.novaId));
      await batch.commit();
    }

    await updateDoc(doc(db, 'users', publicProfile.uid), {
      username: updates.username.slice(0, 64),
      novaId: nextHandle,
      bio: updates.bio.slice(0, 280),
      avatarUrl: updates.avatarUrl.slice(0, 1024),
      updatedAt: serverTimestamp(),
    });
  };

  const handleSavePrivacy = async (updates: {
    isDiscoverable: boolean;
    privacyShowOnline: boolean;
    privacyShowLastSeen: boolean;
    privacyAllowCallsFrom: PrivacyCallScope;
  }) => {
    if (!publicProfile) return;
    await updateDoc(doc(db, 'users', publicProfile.uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  };

  const handleSavePreferences = async (updates: {
    settingsNotifications: boolean;
    settingsSounds: boolean;
    settingsCallRingtone: boolean;
    settingsCallVideoQuality: VideoQuality;
  }) => {
    if (!privateProfile) return;
    await updateDoc(doc(db, 'users_private', privateProfile.uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  };

  const handleToggleBlock = async (targetUser: PublicUserProfile) => {
    if (!publicProfile || !privateProfile) return;
    const isBlocked = privateProfile.blockedUids.includes(targetUser.uid);
    const blockDocId = `${publicProfile.uid}_${targetUser.uid}`;

    if (isBlocked) {
      await deleteDoc(doc(db, 'blocks', blockDocId));
      await updateDoc(doc(db, 'users_private', publicProfile.uid), {
        blockedUids: arrayRemove(targetUser.uid),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'blocks', blockDocId), {
        blockerId: publicProfile.uid,
        blockedId: targetUser.uid,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'users_private', publicProfile.uid), {
        blockedUids: arrayUnion(targetUser.uid),
        updatedAt: serverTimestamp(),
      });
    }
  };

  const handleUnblockUser = async (targetUid: string) => {
    if (!publicProfile) return;
    await deleteDoc(doc(db, 'blocks', `${publicProfile.uid}_${targetUid}`)).catch(() => {});
    await updateDoc(doc(db, 'users_private', publicProfile.uid), {
      blockedUids: arrayRemove(targetUid),
      updatedAt: serverTimestamp(),
    });
  };

  const handleSignOut = async () => {
    if (publicProfile) {
      await updateDoc(doc(db, 'users', publicProfile.uid), {
        onlineStatus: 'offline',
        lastSeenAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
    await signOut(auth);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#090711] flex flex-col items-center justify-center gap-4">
        <NovaLogo size="lg" />
        <p className="text-sm text-[#A69EC2]">Загрузка NOVA...</p>
      </div>
    );
  }

  if (!firebaseUser || !firebaseUser.emailVerified) {
    return (
      <AuthScreen
        unverifiedUser={firebaseUser && !firebaseUser.emailVerified ? firebaseUser : null}
        onUserVerified={async () => {
          if (auth.currentUser) {
            await ensureUserProvisioned(auth.currentUser);
            setFirebaseUser({ ...auth.currentUser } as User);
          }
        }}
      />
    );
  }

  if (!publicProfile || !privateProfile || profileLoading) {
    return (
      <div className="min-h-screen bg-[#090711] flex flex-col items-center justify-center gap-4">
        <NovaLogo size="lg" />
        <p className="text-sm text-[#A69EC2]">Подготовка вашего профиля...</p>
      </div>
    );
  }

  const activeChat =
    chats.find((c) => c.id === activeChatId) ||
    publicChannels.find((c) => c.id === activeChatId) ||
    null;
  const blockedUsersList = privateProfile.blockedUids
    .map((uid) => usersByUid[uid])
    .filter((u): u is PublicUserProfile => Boolean(u));

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#090711] text-[#F5F3FF] flex">
      {/* Left Navigation + Chats List */}
      <div
        className={`w-full md:w-[350px] lg:w-[380px] shrink-0 h-full ${
          mobileShowDetail ? 'hidden md:block' : 'block'
        }`}
      >
        <ChatSidebar
          currentUser={publicProfile}
          chats={chats}
          usersByUid={usersByUid}
          knownUsers={knownUsersList}
          publicChannels={publicChannels}
          activeChatId={activeChatId}
          activeSection={activeSection}
          economyMe={economyMe}
          onSelectChat={(chatId) => {
            setActiveChatId(chatId);
            setActiveSection('chats');
            setInspectedUser(null);
            setMobileShowDetail(true);
          }}
          onOpenDirectWithUser={async (u) => {
            await createOrOpenDirectChat(u);
          }}
          onSearchGlobal={searchGlobal}
          onSelectSection={(sec) => {
            setActiveSection(sec);
            setInspectedUser(null);
            if (sec !== 'chats') {
              setMobileShowDetail(true);
            } else {
              setMobileShowDetail(Boolean(activeChatId));
            }
          }}
          onOpenNewChat={(initialMode = 'group') => {
            setNewChatInitialMode(initialMode);
            setShowNewChatModal(true);
          }}
        />
      </div>

      {/* Main Content Stage */}
      <main
        className={`flex-1 h-full min-w-0 relative ${
          mobileShowDetail ? 'block' : 'hidden md:block'
        }`}
      >
        {inspectedUser ? (
          <div className="h-full flex flex-col">
            <div className="px-4 py-3 bg-[#0E0B18] border-b border-white/[0.07] flex items-center gap-3">
              <button
                type="button"
                onClick={() => setInspectedUser(null)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-xs font-medium text-white"
              >
                Назад
              </button>
              <span className="font-display text-sm font-bold text-white truncate">
                Профиль {inspectedUser.username}
              </span>
            </div>
            <div className="flex-1 min-h-0">
              <ProfileView
                profile={inspectedUser}
                isOwnProfile={inspectedUser.uid === publicProfile.uid}
                economyMe={economyMe}
                isBlocked={privateProfile.blockedUids.includes(inspectedUser.uid)}
                onStartDirectChat={(u) => void createOrOpenDirectChat(u)}
                onStartCall={(u, type) => void handleStartCall(u, type)}
                onOpenGiftModal={(u) => setGiftTargetUser(u)}
                onToggleBlock={(u) => void handleToggleBlock(u)}
              />
            </div>
          </div>
        ) : activeSection === 'profile' ? (
          <div className="h-full flex flex-col">
            <div className="md:hidden px-4 py-3 bg-[#0E0B18] border-b border-white/[0.07] flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileShowDetail(false)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/[0.06] text-xs font-medium text-white"
              >
                Чаты
              </button>
              <span className="font-display text-sm font-bold text-white">Профиль</span>
            </div>
            <div className="flex-1 min-h-0">
              <ProfileView
                profile={publicProfile}
                isOwnProfile
                economyMe={economyMe}
                onOpenSettings={() => setActiveSection('settings')}
                onBuyOrEquipBackground={handleBuyOrEquipBackground}
                onBuyOrEquipTextSkin={handleBuyOrEquipTextSkin}
              />
            </div>
          </div>
        ) : activeSection === 'settings' ? (
          <div className="h-full flex flex-col">
            <div className="md:hidden px-4 py-3 bg-[#0E0B18] border-b border-white/[0.07] flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileShowDetail(false)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/[0.06] text-xs font-medium text-white"
              >
                Чаты
              </button>
              <span className="font-display text-sm font-bold text-white">Настройки</span>
            </div>
            <div className="flex-1 min-h-0">
              <SettingsView
                publicProfile={publicProfile}
                privateProfile={privateProfile}
                blockedUsers={blockedUsersList}
                onSaveProfile={handleSaveProfile}
                onSavePrivacy={handleSavePrivacy}
                onSavePreferences={handleSavePreferences}
                onUnblockUser={handleUnblockUser}
                onSignOut={handleSignOut}
              />
            </div>
          </div>
        ) : activeChat ? (
          <ChatWindow
            chat={activeChat}
            currentUser={publicProfile}
            usersByUid={usersByUid}
            knownUsers={knownUsersList}
            blockedUids={privateProfile.blockedUids}
            soundsEnabled={privateProfile.settingsSounds}
            onBackMobile={() => setMobileShowDetail(false)}
            onOpenUserProfile={(u) => setInspectedUser(u)}
            onOpenGiftShopFor={(uid) => {
              const target = usersByUid[uid];
              if (target) setGiftTargetUser(target);
            }}
            onStartCall={(partner, type, chatId) =>
              void handleStartCall(partner, type, chatId)
            }
            onUnblockUser={handleUnblockUser}
            onSubscribeChannel={handleSubscribeChannel}
            onUnsubscribeChannel={handleUnsubscribeChannel}
            onDeleteChannel={handleDeleteChannel}
          />
        ) : (
          <div className="relative h-full flex items-center justify-center p-6 overflow-hidden">
            <ChatBackdrop />
            <div className="relative z-10 max-w-md w-full rounded-3xl bg-[#110D1E]/85 backdrop-blur-md border border-white/[0.08] p-8 text-center space-y-4">
              <div className="flex justify-center">
                <NovaLogo size="lg" />
              </div>
              <h2 className="font-display text-xl font-bold text-white">
                Добро пожаловать в NOVA
              </h2>
              <p className="text-sm text-[#A69EC2] leading-relaxed">
                Выберите чат или канал слева, найдите собеседников и каналы через поиск по @id или создайте свой канал или группу.
              </p>
              <button
                type="button"
                onClick={() => {
                  setNewChatInitialMode('channel');
                  setShowNewChatModal(true);
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-sm font-medium text-white inline-flex items-center gap-2 hover:opacity-95 transition-opacity"
              >
                <MessageSquarePlus className="w-4 h-4" />
                Создать группу или канал
              </button>
            </div>
          </div>
        )}
      </main>

      {/* New Chat / Group / Channel Modal */}
      {showNewChatModal && (
        <NewChatModal
          currentUid={publicProfile.uid}
          initialMode={newChatInitialMode}
          knownUsers={knownUsersList}
          onSearchUsers={searchUsers}
          onCreateDirectChat={async (u) => {
            await createOrOpenDirectChat(u);
          }}
          onCreateGroupChat={createGroupChat}
          onCreateChannel={createChannel}
          onClose={() => setShowNewChatModal(false)}
        />
      )}

      {/* Send Gift Modal (from Chat or Profile) */}
      {giftTargetUser && (
        <SendGiftModal
          senderName={publicProfile.username}
          recipient={giftTargetUser}
          crystals={economyMe?.crystals ?? 0}
          onClose={() => setGiftTargetUser(null)}
          onGiftSent={handleGiftSentToUser}
        />
      )}

      {/* Active / Incoming WebRTC Call Overlay */}
      {activeCall && (
        <CallOverlay
          callSession={activeCall}
          currentUid={publicProfile.uid}
          peerUser={
            activeCall.callerId === publicProfile.uid
              ? usersByUid[activeCall.calleeId]
              : usersByUid[activeCall.callerId]
          }
          ringtoneEnabled={privateProfile.settingsCallRingtone}
          videoQuality={privateProfile.settingsCallVideoQuality}
          onClose={() => setActiveCall(null)}
        />
      )}

      {/* Crystal Earned Notification */}
      {crystalToast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-2xl bg-gradient-to-r from-[#9147FF] to-[#FF55C8] px-4 py-3 text-xs font-semibold text-white shadow-2xl flex items-center gap-2 animate-nova-in">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{crystalToast}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <NovaWorkspace />
    </ErrorBoundary>
  );
}
