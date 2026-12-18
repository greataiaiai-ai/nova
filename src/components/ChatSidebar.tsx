import { useEffect, useMemo, useState } from 'react';
import {
  Megaphone,
  MessageSquare,
  Plus,
  Search,
  Settings,
  User,
  Users,
  X,
} from 'lucide-react';
import type { ChatDoc, EconomyMeState, PublicUserProfile } from '../types/nova';
import { CrystalIcon } from './GiftArtwork';
import { NovaLogo } from './NovaLogo';
import { UserAvatar } from './UserAvatar';

export type NavSection = 'chats' | 'profile' | 'settings';
type SidebarFilter = 'all' | 'chats' | 'channels';

interface ChatSidebarProps {
  currentUser: PublicUserProfile;
  chats: ChatDoc[];
  usersByUid: Record<string, PublicUserProfile>;
  knownUsers: PublicUserProfile[];
  publicChannels: ChatDoc[];
  activeChatId: string | null;
  activeSection: NavSection;
  economyMe: EconomyMeState | null;
  onSelectChat: (chatId: string) => void;
  onOpenDirectWithUser: (user: PublicUserProfile) => Promise<void>;
  onSearchGlobal: (queryText: string) => Promise<{
    users: PublicUserProfile[];
    channels: ChatDoc[];
  }>;
  onSelectSection: (section: NavSection) => void;
  onOpenNewChat: (initialMode?: 'direct' | 'group' | 'channel') => void;
}

function formatChatTime(chat: ChatDoc): string {
  const ts = chat.lastMessageAt?.toDate?.();
  if (!ts) return '';
  const now = new Date();
  const isToday =
    ts.getDate() === now.getDate() &&
    ts.getMonth() === now.getMonth() &&
    ts.getFullYear() === now.getFullYear();
  if (isToday) {
    return ts.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  }
  return ts.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
}

function formatLastPreview(chat: ChatDoc): string {
  if (chat.lastMessageText) return chat.lastMessageText;
  switch (chat.lastMessageType) {
    case 'image':
      return 'Фотография';
    case 'video':
      return 'Видео';
    case 'voice':
      return 'Голосовое сообщение';
    case 'file':
      return 'Файл';
    case 'gift':
      return 'Подарок NOVA';
    case 'call':
      return 'Звонок';
    default:
      return chat.type === 'channel' ? 'Канал создан' : 'Нет сообщений';
  }
}

export function ChatSidebar({
  currentUser,
  chats,
  usersByUid,
  knownUsers,
  publicChannels,
  activeChatId,
  activeSection,
  economyMe,
  onSelectChat,
  onOpenDirectWithUser,
  onSearchGlobal,
  onSelectSection,
  onOpenNewChat,
}: ChatSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [folderFilter, setFolderFilter] = useState<SidebarFilter>('all');
  const [globalUsers, setGlobalUsers] = useState<PublicUserProfile[]>(knownUsers);
  const [globalChannels, setGlobalChannels] = useState<ChatDoc[]>(publicChannels);
  const [searchingGlobal, setSearchingGlobal] = useState(false);
  const [openingUid, setOpeningUid] = useState<string | null>(null);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setGlobalUsers(knownUsers);
      setGlobalChannels(publicChannels);
      return;
    }

    let cancelled = false;
    setSearchingGlobal(true);
    const timer = window.setTimeout(() => {
      onSearchGlobal(searchQuery.trim())
        .then((res) => {
          if (!cancelled) {
            setGlobalUsers(res.users);
            setGlobalChannels(res.channels);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setSearchingGlobal(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, knownUsers, publicChannels, onSearchGlobal]);

  const enrichedChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^@/, '');
    return chats
      .filter((chat) => {
        if (folderFilter === 'channels') return chat.type === 'channel';
        if (folderFilter === 'chats') return chat.type === 'direct' || chat.type === 'group';
        return true;
      })
      .map((chat) => {
        if (chat.type === 'direct') {
          const partnerUid =
            chat.memberUids.find((uid) => uid !== currentUser.uid) || currentUser.uid;
          const partner = usersByUid[partnerUid];
          const displayName = partner?.username || chat.title || 'Пользователь NOVA';
          const avatarUrl = partner?.avatarUrl || '';
          const isOnline = Boolean(
            partner?.privacyShowOnline && partner?.onlineStatus === 'online'
          );
          return { chat, displayName, avatarUrl, isOnline, partner };
        }
        return {
          chat,
          displayName: chat.title || (chat.type === 'channel' ? 'Канал NOVA' : 'Групповой чат'),
          avatarUrl: chat.avatarUrl,
          isOnline: false,
          partner: undefined,
        };
      })
      .filter((item) => {
        if (!q) return true;
        return (
          item.displayName.toLowerCase().includes(q) ||
          (item.partner?.novaId || '').toLowerCase().includes(q) ||
          (item.chat.handle || '').toLowerCase().includes(q) ||
          item.chat.lastMessageText.toLowerCase().includes(q)
        );
      });
  }, [chats, usersByUid, currentUser.uid, searchQuery, folderFilter]);

  const existingDirectPartnerUids = useMemo(() => {
    const set = new Set<string>();
    chats.forEach((c) => {
      if (c.type === 'direct') {
        c.memberUids.forEach((uid) => {
          if (uid !== currentUser.uid) set.add(uid);
        });
      }
    });
    return set;
  }, [chats, currentUser.uid]);

  const existingChatIds = useMemo(() => new Set(chats.map((c) => c.id)), [chats]);

  const cleanQuery = searchQuery.trim().toLowerCase().replace(/^@/, '');

  const matchingGlobalChannels = useMemo(() => {
    if (!cleanQuery) return [];
    return globalChannels.filter((ch) => {
      if (existingChatIds.has(ch.id)) return false;
      return (
        ch.title.toLowerCase().includes(cleanQuery) ||
        (ch.handle || '').toLowerCase().includes(cleanQuery) ||
        (ch.description || '').toLowerCase().includes(cleanQuery)
      );
    });
  }, [globalChannels, existingChatIds, cleanQuery]);

  const matchingGlobalContacts = useMemo(() => {
    if (!cleanQuery) return [];
    return globalUsers.filter((u) => {
      if (u.uid === currentUser.uid) return false;
      if (existingDirectPartnerUids.has(u.uid)) return false;
      return (
        u.username.toLowerCase().includes(cleanQuery) ||
        u.novaId.toLowerCase().includes(cleanQuery)
      );
    });
  }, [globalUsers, currentUser.uid, existingDirectPartnerUids, cleanQuery]);

  const discoveryChannels = useMemo(
    () => publicChannels.filter((ch) => !existingChatIds.has(ch.id)).slice(0, 6),
    [publicChannels, existingChatIds]
  );

  const discoveryContacts = useMemo(
    () =>
      knownUsers
        .filter((u) => u.uid !== currentUser.uid && !existingDirectPartnerUids.has(u.uid))
        .slice(0, 6),
    [knownUsers, currentUser.uid, existingDirectPartnerUids]
  );

  const unreadChatsCount = useMemo(
    () => chats.filter((c) => c.unreadBy.includes(currentUser.uid)).length,
    [chats, currentUser.uid]
  );

  const handleContactClick = async (user: PublicUserProfile) => {
    setOpeningUid(user.uid);
    try {
      await onOpenDirectWithUser(user);
      setSearchQuery('');
    } finally {
      setOpeningUid(null);
    }
  };

  const handleGlobalChannelClick = (channelId: string) => {
    onSelectChat(channelId);
    setSearchQuery('');
  };

  const hasSearchQuery = cleanQuery.length > 0;
  const noSearchResults =
    hasSearchQuery &&
    enrichedChats.length === 0 &&
    matchingGlobalChannels.length === 0 &&
    matchingGlobalContacts.length === 0 &&
    !searchingGlobal;

  return (
    <aside className="h-full flex flex-col bg-[#0E0B18] border-r border-white/[0.07]">
      {/* Brand & Actions Header */}
      <div className="px-4 pt-3.5 pb-3 flex items-center justify-between gap-3 border-b border-white/[0.06]">
        <div className="flex items-center gap-3 min-w-0">
          <NovaLogo size="sm" />
          <div className="min-w-0">
            <span className="font-display text-xl font-extrabold tracking-tight text-white">
              NOVA
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectSection('profile')}
            className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.07] inline-flex items-center gap-1.5 text-xs font-mono-num font-semibold text-[#E9D5FF] transition-colors"
            title="Кристаллы и оформление профиля"
          >
            <CrystalIcon className="w-3.5 h-3.5" />
            <span>{economyMe?.crystals ?? 0}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenNewChat('group')}
            className="w-9 h-9 rounded-xl bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-white flex items-center justify-center hover:opacity-95 transition-opacity shrink-0 shadow-[0_4px_16px_rgba(145,71,255,0.35)]"
            title="Создать чат, группу или канал"
            aria-label="Создать чат, группу или канал"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Telegram-style Global Search & Folders */}
      <div className="px-3.5 pt-3 pb-2 space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[#7D739E] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Поиск чатов, людей и каналов..."
            className="w-full min-h-[40px] pl-10 pr-9 rounded-xl bg-[#161227] border border-white/[0.07] text-sm text-white placeholder-[#6F668E] focus:outline-none focus:border-[#9147FF] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="w-7 h-7 rounded-lg hover:bg-white/10 text-[#8D83AF] hover:text-white flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2"
              aria-label="Очистить поиск"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {!hasSearchQuery && (
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.05]">
            {(
              [
                { id: 'all', label: 'Все' },
                { id: 'chats', label: 'Чаты' },
                { id: 'channels', label: 'Каналы' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFolderFilter(tab.id)}
                className={`flex-1 min-h-[30px] rounded-lg text-xs font-medium transition-colors ${
                  folderFilter === tab.id
                    ? 'bg-white/[0.09] text-white'
                    : 'text-[#8D83AF] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Chats + Telegram-style Global Search Results */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-1">
        {hasSearchQuery ? (
          <>
            {enrichedChats.length > 0 && (
              <div className="pt-1 pb-2 space-y-1">
                <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#857BA8]">
                  Ваши чаты и каналы
                </p>
                {enrichedChats.map(({ chat, displayName, avatarUrl, isOnline }) => {
                  const isSelected = activeSection === 'chats' && activeChatId === chat.id;
                  const isUnread = chat.unreadBy.includes(currentUser.uid);

                  return (
                    <button
                      key={chat.id}
                      type="button"
                      onClick={() => {
                        onSelectChat(chat.id);
                        setSearchQuery('');
                      }}
                      className={`w-full px-3 py-2.5 rounded-2xl flex items-center gap-3 text-left transition-colors ${
                        isSelected
                          ? 'bg-gradient-to-r from-[#9147FF]/22 to-[#FF55C8]/14 border border-[#9147FF]/35'
                          : 'hover:bg-white/[0.04] border border-transparent'
                      }`}
                    >
                      <UserAvatar
                        name={displayName}
                        avatarUrl={avatarUrl}
                        size="md"
                        isOnline={isOnline}
                        isGroup={chat.type === 'group'}
                        isChannel={chat.type === 'channel'}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-semibold text-white truncate inline-flex items-center gap-1.5">
                            {chat.type === 'channel' && (
                              <Megaphone className="w-3.5 h-3.5 text-[#FF55C8] shrink-0" />
                            )}
                            {chat.type === 'group' && (
                              <Users className="w-3.5 h-3.5 text-[#C084FC] shrink-0" />
                            )}
                            <span className="truncate">{displayName}</span>
                          </span>
                          <span className="text-[11px] font-mono-num text-[#857BA8] shrink-0">
                            {formatChatTime(chat)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p
                            className={`text-xs truncate ${
                              isUnread ? 'text-white font-medium' : 'text-[#8D83AF]'
                            }`}
                          >
                            {chat.lastMessageSenderId === currentUser.uid ? 'Вы: ' : ''}
                            {formatLastPreview(chat)}
                          </p>
                          {isUnread && (
                            <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-[#9147FF] to-[#FF55C8] shrink-0" />
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {(matchingGlobalChannels.length > 0 || matchingGlobalContacts.length > 0) && (
              <div className="pt-1 pb-2 space-y-1">
                <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#FF55C8]">
                  Глобальный поиск
                </p>

                {matchingGlobalChannels.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleGlobalChannelClick(ch.id)}
                    className={`w-full px-3 py-2.5 rounded-2xl flex items-center gap-3 text-left transition-colors ${
                      activeSection === 'chats' && activeChatId === ch.id
                        ? 'bg-gradient-to-r from-[#9147FF]/22 to-[#FF55C8]/14 border border-[#9147FF]/35'
                        : 'hover:bg-white/[0.04] border border-transparent'
                    }`}
                  >
                    <UserAvatar
                      name={ch.title}
                      avatarUrl={ch.avatarUrl}
                      size="md"
                      isChannel
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-semibold text-white truncate inline-flex items-center gap-1.5">
                          <Megaphone className="w-3.5 h-3.5 text-[#FF55C8] shrink-0" />
                          <span className="truncate">{ch.title}</span>
                        </span>
                        <span className="text-[11px] text-[#C084FC] shrink-0">Канал</span>
                      </div>
                      <p className="text-xs text-[#8D83AF] truncate mt-0.5">
                        {ch.handle ? `@${ch.handle} · ` : ''}
                        {ch.memberUids.length} подп.
                      </p>
                    </div>
                  </button>
                ))}

                {matchingGlobalContacts.map((u) => (
                  <button
                    key={u.uid}
                    type="button"
                    disabled={openingUid === u.uid}
                    onClick={() => void handleContactClick(u)}
                    className="w-full px-3 py-2.5 rounded-2xl flex items-center gap-3 text-left hover:bg-white/[0.04] border border-transparent transition-colors disabled:opacity-50"
                  >
                    <UserAvatar
                      name={u.username}
                      avatarUrl={u.avatarUrl}
                      size="md"
                      isOnline={u.privacyShowOnline && u.onlineStatus === 'online'}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-semibold text-white truncate">
                          {u.username}
                        </span>
                        <span className="text-[11px] text-[#9C92BD] shrink-0">Контакт</span>
                      </div>
                      <p className="text-xs text-[#8D83AF] font-mono-num truncate mt-0.5">
                        @{u.novaId}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {searchingGlobal && (
              <p className="px-3 py-4 text-center text-xs text-[#8D83AF]">
                Поиск контактов и каналов...
              </p>
            )}

            {noSearchResults && (
              <div className="px-4 py-10 text-center space-y-2">
                <p className="text-sm font-medium text-[#BFB7DA]">Ничего не найдено</p>
                <p className="text-xs text-[#7D739E] leading-relaxed">
                  Проверьте имя, @id или название канала, либо создайте новый канал кнопкой «+».
                </p>
              </div>
            )}
          </>
        ) : enrichedChats.length === 0 ? (
          <div className="space-y-4 py-3">
            <div className="px-3 py-4 rounded-2xl bg-white/[0.02] border border-white/[0.06] text-center space-y-2.5">
              <p className="text-sm font-medium text-[#D2CCE8]">
                {folderFilter === 'channels'
                  ? 'Вы пока не подписаны на каналы'
                  : 'Список чатов пуст'}
              </p>
              <p className="text-xs text-[#7D739E] leading-relaxed">
                Введите имя, @id или название канала в поиск выше — как в Telegram, все люди и каналы появятся сразу.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenNewChat('channel')}
                  className="min-h-[34px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-xs font-medium text-white hover:opacity-95 transition-opacity inline-flex items-center gap-1.5"
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  Создать канал
                </button>
                <button
                  type="button"
                  onClick={() => onOpenNewChat('group')}
                  className="min-h-[34px] px-3 py-1.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-medium text-white transition-colors inline-flex items-center gap-1.5"
                >
                  <Users className="w-3.5 h-3.5" />
                  Группу
                </button>
              </div>
            </div>

            {discoveryChannels.length > 0 && (
              <div className="space-y-1">
                <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#FF55C8]">
                  Открытые каналы NOVA
                </p>
                {discoveryChannels.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleGlobalChannelClick(ch.id)}
                    className="w-full px-3 py-2.5 rounded-2xl flex items-center gap-3 text-left hover:bg-white/[0.04] transition-colors"
                  >
                    <UserAvatar name={ch.title} avatarUrl={ch.avatarUrl} size="md" isChannel />
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-sm font-semibold text-white truncate inline-flex items-center gap-1.5">
                        <Megaphone className="w-3.5 h-3.5 text-[#FF55C8] shrink-0" />
                        <span className="truncate">{ch.title}</span>
                      </p>
                      <p className="text-xs text-[#8D83AF] truncate">
                        {ch.handle ? `@${ch.handle} · ` : ''}
                        {ch.memberUids.length} подп.
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {folderFilter !== 'channels' && discoveryContacts.length > 0 && (
              <div className="space-y-1">
                <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#857BA8]">
                  Люди в NOVA
                </p>
                {discoveryContacts.map((u) => (
                  <button
                    key={u.uid}
                    type="button"
                    disabled={openingUid === u.uid}
                    onClick={() => void handleContactClick(u)}
                    className="w-full px-3 py-2.5 rounded-2xl flex items-center gap-3 text-left hover:bg-white/[0.04] transition-colors disabled:opacity-50"
                  >
                    <UserAvatar
                      name={u.username}
                      avatarUrl={u.avatarUrl}
                      size="md"
                      isOnline={u.privacyShowOnline && u.onlineStatus === 'online'}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-sm font-semibold text-white truncate">
                        {u.username}
                      </p>
                      <p className="text-xs text-[#8D83AF] font-mono-num truncate">@{u.novaId}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          enrichedChats.map(({ chat, displayName, avatarUrl, isOnline }) => {
            const isSelected = activeSection === 'chats' && activeChatId === chat.id;
            const isUnread = chat.unreadBy.includes(currentUser.uid);

            return (
              <button
                key={chat.id}
                type="button"
                onClick={() => onSelectChat(chat.id)}
                className={`w-full px-3 py-2.5 rounded-2xl flex items-center gap-3 text-left transition-colors ${
                  isSelected
                    ? 'bg-gradient-to-r from-[#9147FF]/22 to-[#FF55C8]/14 border border-[#9147FF]/35'
                    : 'hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <UserAvatar
                  name={displayName}
                  avatarUrl={avatarUrl}
                  size="md"
                  isOnline={isOnline}
                  isGroup={chat.type === 'group'}
                  isChannel={chat.type === 'channel'}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-white truncate inline-flex items-center gap-1.5">
                      {chat.type === 'channel' && (
                        <Megaphone className="w-3.5 h-3.5 text-[#FF55C8] shrink-0" />
                      )}
                      {chat.type === 'group' && (
                        <Users className="w-3.5 h-3.5 text-[#C084FC] shrink-0" />
                      )}
                      <span className="truncate">{displayName}</span>
                    </span>
                    <span className="text-[11px] font-mono-num text-[#857BA8] shrink-0">
                      {formatChatTime(chat)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <p
                      className={`text-xs truncate ${
                        isUnread ? 'text-white font-medium' : 'text-[#8D83AF]'
                      }`}
                    >
                      {chat.lastMessageSenderId === currentUser.uid ? 'Вы: ' : ''}
                      {formatLastPreview(chat)}
                    </p>
                    {isUnread && (
                      <span
                        className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-[#9147FF] to-[#FF55C8] shrink-0"
                        title="Непрочитано"
                      />
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Bottom Navigation Bar (3 clean tabs) */}
      <nav className="grid grid-cols-3 border-t border-white/[0.07] bg-[#0B0814] px-2 py-1.5">
        <button
          type="button"
          onClick={() => onSelectSection('chats')}
          className={`relative min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
            activeSection === 'chats' ? 'text-white bg-white/[0.06]' : 'text-[#857BA8] hover:text-white'
          }`}
        >
          <MessageSquare className={`w-4 h-4 ${activeSection === 'chats' ? 'text-[#FF55C8]' : ''}`} />
          <span>Чаты</span>
          {unreadChatsCount > 0 && (
            <span className="absolute top-1.5 right-6 min-w-[16px] h-4 px-1 rounded-full bg-[#FF55C8] text-[10px] font-mono-num font-bold text-white flex items-center justify-center">
              {unreadChatsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onSelectSection('profile')}
          className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
            activeSection === 'profile' ? 'text-white bg-white/[0.06]' : 'text-[#857BA8] hover:text-white'
          }`}
        >
          <User className={`w-4 h-4 ${activeSection === 'profile' ? 'text-[#FF55C8]' : ''}`} />
          <span>Профиль</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectSection('settings')}
          className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
            activeSection === 'settings' ? 'text-white bg-white/[0.06]' : 'text-[#857BA8] hover:text-white'
          }`}
        >
          <Settings className={`w-4 h-4 ${activeSection === 'settings' ? 'text-[#FF55C8]' : ''}`} />
          <span>Настройки</span>
        </button>
      </nav>
    </aside>
  );
}
