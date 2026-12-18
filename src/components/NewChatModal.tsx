import { useEffect, useState } from 'react';
import { Check, Megaphone, MessageSquarePlus, Search, Users, X } from 'lucide-react';
import type { PublicUserProfile } from '../types/nova';
import { UserAvatar } from './UserAvatar';

interface NewChatModalProps {
  currentUid: string;
  initialMode?: 'direct' | 'group' | 'channel';
  knownUsers: PublicUserProfile[];
  onSearchUsers: (queryText: string) => Promise<PublicUserProfile[]>;
  onCreateDirectChat: (targetUser: PublicUserProfile) => Promise<void>;
  onCreateGroupChat: (title: string, members: PublicUserProfile[]) => Promise<void>;
  onCreateChannel: (payload: {
    title: string;
    handle: string;
    description: string;
    isPublic: boolean;
  }) => Promise<void>;
  onClose: () => void;
}

export function NewChatModal({
  currentUid,
  initialMode = 'group',
  knownUsers,
  onSearchUsers,
  onCreateDirectChat,
  onCreateGroupChat,
  onCreateChannel,
  onClose,
}: NewChatModalProps) {
  const [mode, setMode] = useState<'direct' | 'group' | 'channel'>(initialMode);
  const [queryText, setQueryText] = useState('');
  const [users, setUsers] = useState<PublicUserProfile[]>(
    knownUsers.filter((u) => u.uid !== currentUid)
  );
  const [loadingSearch, setLoadingSearch] = useState(false);

  // Group state
  const [groupTitle, setGroupTitle] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<PublicUserProfile[]>([]);

  // Channel state
  const [channelTitle, setChannelTitle] = useState('');
  const [channelHandle, setChannelHandle] = useState('');
  const [channelDesc, setChannelDesc] = useState('');
  const [channelPublic, setChannelPublic] = useState(true);

  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (mode === 'channel') return;
    let active = true;
    setLoadingSearch(true);
    onSearchUsers(queryText.trim())
      .then((res) => {
        if (active) setUsers(res.filter((u) => u.uid !== currentUid));
      })
      .finally(() => {
        if (active) setLoadingSearch(false);
      });
    return () => {
      active = false;
    };
  }, [queryText, currentUid, mode, onSearchUsers]);

  const toggleGroupMember = (user: PublicUserProfile) => {
    setSelectedMembers((prev) =>
      prev.some((m) => m.uid === user.uid)
        ? prev.filter((m) => m.uid !== user.uid)
        : [...prev, user]
    );
  };

  const handleSelectDirect = async (user: PublicUserProfile) => {
    setCreating(true);
    setError('');
    try {
      await onCreateDirectChat(user);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Не удалось создать чат.');
    } finally {
      setCreating(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupTitle.trim()) {
      setError('Введите название группы.');
      return;
    }
    if (selectedMembers.length === 0) {
      setError('Выберите хотя бы одного участника.');
      return;
    }
    setCreating(true);
    setError('');
    try {
      await onCreateGroupChat(groupTitle.trim(), selectedMembers);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Не удалось создать группу.');
    } finally {
      setCreating(false);
    }
  };

  const handleCreateChannelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = channelTitle.trim();
    const cleanHandle = channelHandle.trim().toLowerCase().replace(/^@/, '');

    if (!title) {
      setError('Введите название канала.');
      return;
    }
    if (channelPublic && !cleanHandle) {
      setError('Укажите публичный @адрес канала, чтобы его можно было найти в поиске.');
      return;
    }
    if (cleanHandle && !/^[a-z0-9_]{3,24}$/.test(cleanHandle)) {
      setError('Ссылка канала должна содержать 3–24 символа (a-z, 0-9, _).');
      return;
    }

    setCreating(true);
    setError('');
    try {
      await onCreateChannel({
        title,
        handle: cleanHandle,
        description: channelDesc.trim(),
        isPublic: channelPublic,
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Не удалось создать канал.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-[#120E20] border border-white/12 p-6 space-y-5 animate-nova-in">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-white">Создать в NOVA</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#A69EC2] hover:text-white"
            aria-label="Закрыть"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.06]">
          <button
            type="button"
            onClick={() => {
              setMode('direct');
              setError('');
            }}
            className={`flex-1 min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
              mode === 'direct'
                ? 'bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-white'
                : 'text-[#A69EC2] hover:text-white'
            }`}
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            Чат
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('group');
              setError('');
            }}
            className={`flex-1 min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
              mode === 'group'
                ? 'bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-white'
                : 'text-[#A69EC2] hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Группа
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('channel');
              setError('');
            }}
            className={`flex-1 min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
              mode === 'channel'
                ? 'bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-white'
                : 'text-[#A69EC2] hover:text-white'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" />
            Канал
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        {mode === 'channel' ? (
          <form onSubmit={handleCreateChannelSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#C8BFE6]">Название канала</label>
              <input
                type="text"
                maxLength={80}
                value={channelTitle}
                onChange={(e) => setChannelTitle(e.target.value)}
                placeholder="Например: Новости NOVA"
                className="w-full min-h-[42px] px-4 rounded-xl bg-[#18132B] border border-white/10 text-sm text-white placeholder-[#6F668E] focus:outline-none focus:border-[#9147FF]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#C8BFE6]">
                Публичный @адрес (для поиска)
              </label>
              <input
                type="text"
                maxLength={25}
                value={channelHandle}
                onChange={(e) =>
                  setChannelHandle(
                    e.target.value.toLowerCase().replace(/^@/, '').replace(/[^a-z0-9_]/g, '')
                  )
                }
                placeholder="nova_news"
                className="w-full min-h-[42px] px-4 rounded-xl bg-[#18132B] border border-white/10 text-sm font-mono-num text-white placeholder-[#6F668E] focus:outline-none focus:border-[#9147FF]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#C8BFE6]">Описание</label>
              <textarea
                rows={3}
                maxLength={280}
                value={channelDesc}
                onChange={(e) => setChannelDesc(e.target.value)}
                placeholder="О чём этот канал..."
                className="w-full px-4 py-2.5 rounded-xl bg-[#18132B] border border-white/10 text-sm text-white placeholder-[#6F668E] focus:outline-none focus:border-[#9147FF] resize-none"
              />
            </div>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] cursor-pointer">
              <div>
                <p className="text-xs font-medium text-white">Публичный канал</p>
                <p className="text-[11px] text-[#8D83AF]">
                  Канал будет находиться в общем поиске NOVA
                </p>
              </div>
              <input
                type="checkbox"
                checked={channelPublic}
                onChange={(e) => setChannelPublic(e.target.checked)}
                className="w-4 h-4 accent-[#9147FF]"
              />
            </label>

            <button
              type="submit"
              disabled={creating}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-sm font-medium text-white hover:opacity-95 transition-opacity disabled:opacity-45"
            >
              {creating ? 'Создание канала...' : 'Создать канал'}
            </button>
          </form>
        ) : (
          <>
            {mode === 'group' && (
              <input
                type="text"
                maxLength={80}
                value={groupTitle}
                onChange={(e) => setGroupTitle(e.target.value)}
                placeholder="Название группы..."
                className="w-full min-h-[42px] px-4 rounded-xl bg-[#18132B] border border-white/10 text-sm text-white placeholder-[#6F668E] focus:outline-none focus:border-[#9147FF]"
              />
            )}

            <div className="relative">
              <Search className="w-4 h-4 text-[#7D739E] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Поиск пользователей по имени или @id..."
                className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-[#18132B] border border-white/10 text-sm text-white placeholder-[#6F668E] focus:outline-none focus:border-[#9147FF]"
              />
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1.5">
              {loadingSearch ? (
                <p className="text-xs text-[#8D83AF] py-6 text-center">Поиск пользователей...</p>
              ) : users.length === 0 ? (
                <p className="text-xs text-[#8D83AF] py-6 text-center">
                  Пользователи не найдены.
                </p>
              ) : (
                users.map((u) => {
                  const isSelected = selectedMembers.some((m) => m.uid === u.uid);
                  return (
                    <button
                      key={u.uid}
                      type="button"
                      disabled={creating}
                      onClick={() =>
                        mode === 'direct' ? void handleSelectDirect(u) : toggleGroupMember(u)
                      }
                      className={`w-full p-2.5 rounded-2xl flex items-center gap-3 text-left transition-colors ${
                        isSelected
                          ? 'bg-[#9147FF]/25 border border-[#9147FF]/60'
                          : 'hover:bg-white/[0.06] border border-transparent'
                      }`}
                    >
                      <UserAvatar
                        name={u.username}
                        avatarUrl={u.avatarUrl}
                        size="md"
                        isOnline={u.privacyShowOnline && u.onlineStatus === 'online'}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white truncate">{u.username}</p>
                        <p className="text-xs text-[#8D83AF] font-mono-num truncate">@{u.novaId}</p>
                      </div>
                      {mode === 'group' && isSelected && (
                        <span className="w-6 h-6 rounded-full bg-[#FF55C8] flex items-center justify-center text-white">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {mode === 'group' && (
              <form onSubmit={handleCreateGroup}>
                <button
                  type="submit"
                  disabled={creating || selectedMembers.length === 0}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-sm font-medium text-white hover:opacity-95 transition-opacity disabled:opacity-45"
                >
                  {creating
                    ? 'Создание...'
                    : `Создать группу (${selectedMembers.length} уч.)`}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
