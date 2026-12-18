import { useRef, useState } from 'react';
import {
  Ban,
  Bell,
  Camera,
  Check,
  LogOut,
  PhoneCall,
  Save,
  Shield,
  Volume2,
} from 'lucide-react';
import { uploadMediaFile } from '../lib/api';
import type {
  PrivacyCallScope,
  PrivateUserProfile,
  PublicUserProfile,
  VideoQuality,
} from '../types/nova';
import { UserAvatar } from './UserAvatar';

interface SettingsViewProps {
  publicProfile: PublicUserProfile;
  privateProfile: PrivateUserProfile;
  blockedUsers: PublicUserProfile[];
  onSaveProfile: (updates: {
    username: string;
    novaId: string;
    bio: string;
    avatarUrl: string;
  }) => Promise<void>;
  onSavePrivacy: (updates: {
    isDiscoverable: boolean;
    privacyShowOnline: boolean;
    privacyShowLastSeen: boolean;
    privacyAllowCallsFrom: PrivacyCallScope;
  }) => Promise<void>;
  onSavePreferences: (updates: {
    settingsNotifications: boolean;
    settingsSounds: boolean;
    settingsCallRingtone: boolean;
    settingsCallVideoQuality: VideoQuality;
  }) => Promise<void>;
  onUnblockUser: (targetUid: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function SettingsView({
  publicProfile,
  privateProfile,
  blockedUsers,
  onSaveProfile,
  onSavePrivacy,
  onSavePreferences,
  onUnblockUser,
  onSignOut,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [username, setUsername] = useState(publicProfile.username);
  const [novaId, setNovaId] = useState(publicProfile.novaId);
  const [bio, setBio] = useState(publicProfile.bio);
  const [avatarUrl, setAvatarUrl] = useState(publicProfile.avatarUrl);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [isDiscoverable, setIsDiscoverable] = useState(publicProfile.isDiscoverable);
  const [showOnline, setShowOnline] = useState(publicProfile.privacyShowOnline);
  const [showLastSeen, setShowLastSeen] = useState(publicProfile.privacyShowLastSeen);
  const [allowCallsFrom, setAllowCallsFrom] = useState<PrivacyCallScope>(
    publicProfile.privacyAllowCallsFrom
  );

  const [notifications, setNotifications] = useState(privateProfile.settingsNotifications);
  const [sounds, setSounds] = useState(privateProfile.settingsSounds);
  const [ringtone, setRingtone] = useState(privateProfile.settingsCallRingtone);
  const [videoQuality, setVideoQuality] = useState<VideoQuality>(
    privateProfile.settingsCallVideoQuality
  );

  const [savingSection, setSavingSection] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setStatusMsg(null);
    try {
      const uploaded = await uploadMediaFile(file, file.name, 'avatars');
      setAvatarUrl(uploaded.url);
      setStatusMsg({ type: 'ok', text: 'Аватар загружен. Нажмите «Сохранить профиль».' });
    } catch (err: unknown) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Не удалось загрузить фото.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSection('profile');
    setStatusMsg(null);
    try {
      await onSaveProfile({
        username: username.trim(),
        novaId: novaId.trim().toLowerCase(),
        bio: bio.trim(),
        avatarUrl,
      });
      setStatusMsg({ type: 'ok', text: 'Профиль обновлён.' });
    } catch (err: unknown) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Не удалось обновить профиль.',
      });
    } finally {
      setSavingSection(null);
    }
  };

  const handleSavePrivacyClick = async () => {
    setSavingSection('privacy');
    setStatusMsg(null);
    try {
      await onSavePrivacy({
        isDiscoverable,
        privacyShowOnline: showOnline,
        privacyShowLastSeen: showLastSeen,
        privacyAllowCallsFrom: allowCallsFrom,
      });
      setStatusMsg({ type: 'ok', text: 'Настройки приватности сохранены.' });
    } catch (err: unknown) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Ошибка сохранения приватности.',
      });
    } finally {
      setSavingSection(null);
    }
  };

  const handleSavePrefsClick = async () => {
    setSavingSection('prefs');
    setStatusMsg(null);
    try {
      await onSavePreferences({
        settingsNotifications: notifications,
        settingsSounds: sounds,
        settingsCallRingtone: ringtone,
        settingsCallVideoQuality: videoQuality,
      });
      setStatusMsg({ type: 'ok', text: 'Настройки уведомлений и звонков сохранены.' });
    } catch (err: unknown) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Ошибка сохранения настроек.',
      });
    } finally {
      setSavingSection(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#090711]">
      <div className="max-w-3xl mx-auto p-4 sm:p-8 space-y-6 animate-nova-in">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-white">Настройки NOVA</h1>
            <p className="text-xs text-[#9389B5]">{privateProfile.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Выйти
          </button>
        </div>

        {statusMsg && (
          <div
            className={`rounded-2xl px-4 py-3 text-sm border flex items-center gap-2 ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
            }`}
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Profile Edit */}
        <form
          onSubmit={handleSaveProfileSubmit}
          className="rounded-3xl bg-[#110D1E] border border-white/[0.08] p-6 space-y-5"
        >
          <h2 className="font-display text-base font-bold text-white">Изменение профиля</h2>

          <div className="flex items-center gap-4">
            <UserAvatar name={username || 'N'} avatarUrl={avatarUrl} size="xl" />
            <div className="space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleAvatarUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white inline-flex items-center gap-2 transition-colors"
              >
                <Camera className="w-4 h-4 text-[#FF55C8]" />
                {uploadingAvatar ? 'Загрузка...' : 'Загрузить аватарку'}
              </button>
              <p className="text-[11px] text-[#857BA8]">PNG, JPG или WebP</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#C8BFE6] mb-1.5">
                Имя пользователя
              </label>
              <input
                type="text"
                required
                maxLength={64}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full min-h-[42px] px-4 rounded-xl bg-[#18132B] border border-white/10 text-sm text-white focus:outline-none focus:border-[#9147FF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C8BFE6] mb-1.5">
                Уникальный ID (латиница, цифры, _)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#857BA8] font-mono-num">
                  @
                </span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={24}
                  pattern="[a-z0-9_]+"
                  value={novaId}
                  onChange={(e) =>
                    setNovaId(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))
                  }
                  className="w-full min-h-[42px] pl-8 pr-4 rounded-xl bg-[#18132B] border border-white/10 text-sm font-mono-num text-white focus:outline-none focus:border-[#9147FF]"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#C8BFE6] mb-1.5">Описание</label>
            <textarea
              rows={3}
              maxLength={280}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Расскажите о себе..."
              className="w-full p-3.5 rounded-xl bg-[#18132B] border border-white/10 text-sm text-white placeholder-[#6F668E] focus:outline-none focus:border-[#9147FF]"
            />
          </div>

          <button
            type="submit"
            disabled={savingSection === 'profile'}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-xs font-medium text-white inline-flex items-center gap-2 hover:opacity-95 transition-opacity disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {savingSection === 'profile' ? 'Сохранение...' : 'Сохранить профиль'}
          </button>
        </form>

        {/* Privacy */}
        <div className="rounded-3xl bg-[#110D1E] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#9147FF]" />
            <h2 className="font-display text-base font-bold text-white">Приватность</h2>
          </div>

          <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
            <div>
              <p className="text-sm text-white">Находить меня через поиск</p>
              <p className="text-xs text-[#8D83AF]">Другие пользователи увидят вас по имени и @id</p>
            </div>
            <input
              type="checkbox"
              checked={isDiscoverable}
              onChange={(e) => setIsDiscoverable(e.target.checked)}
              className="w-5 h-5 accent-[#9147FF]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
            <div>
              <p className="text-sm text-white">Показывать статус «В сети»</p>
              <p className="text-xs text-[#8D83AF]">Отображение активного индикатора рядом с аватаркой</p>
            </div>
            <input
              type="checkbox"
              checked={showOnline}
              onChange={(e) => setShowOnline(e.target.checked)}
              className="w-5 h-5 accent-[#9147FF]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
            <div>
              <p className="text-sm text-white">Показывать время последнего визита</p>
              <p className="text-xs text-[#8D83AF]">Когда вы последний раз открывали NOVA</p>
            </div>
            <input
              type="checkbox"
              checked={showLastSeen}
              onChange={(e) => setShowLastSeen(e.target.checked)}
              className="w-5 h-5 accent-[#9147FF]"
            />
          </label>

          <div className="pt-2">
            <label className="block text-xs font-medium text-[#C8BFE6] mb-1.5">
              Кто может звонить мне
            </label>
            <select
              value={allowCallsFrom}
              onChange={(e) => setAllowCallsFrom(e.target.value as PrivacyCallScope)}
              className="w-full min-h-[42px] px-4 rounded-xl bg-[#18132B] border border-white/10 text-sm text-white focus:outline-none focus:border-[#9147FF]"
            >
              <option value="everyone">Все пользователи</option>
              <option value="contacts">Только собеседники в чатах</option>
              <option value="nobody">Никто</option>
            </select>
          </div>

          <button
            type="button"
            disabled={savingSection === 'privacy'}
            onClick={() => void handleSavePrivacyClick()}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white transition-colors"
          >
            {savingSection === 'privacy' ? 'Сохранение...' : 'Сохранить приватность'}
          </button>
        </div>

        {/* Notifications, Sounds & Calls */}
        <div className="rounded-3xl bg-[#110D1E] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#FF55C8]" />
            <h2 className="font-display text-base font-bold text-white">
              Уведомления, звуки и звонки
            </h2>
          </div>

          <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
            <div className="flex items-center gap-3">
              <Bell className="w-4 h-4 text-[#9C92BD]" />
              <div>
                <p className="text-sm text-white">Уведомления о новых сообщениях</p>
                <p className="text-xs text-[#8D83AF]">Показывать всплывающие оповещения</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={notifications}
              onChange={(e) => setNotifications(e.target.checked)}
              className="w-5 h-5 accent-[#FF55C8]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
            <div className="flex items-center gap-3">
              <Volume2 className="w-4 h-4 text-[#9C92BD]" />
              <div>
                <p className="text-sm text-white">Звуки отправки и получения</p>
                <p className="text-xs text-[#8D83AF]">Мягкие звуковые отклики в диалогах</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={sounds}
              onChange={(e) => setSounds(e.target.checked)}
              className="w-5 h-5 accent-[#FF55C8]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
            <div className="flex items-center gap-3">
              <PhoneCall className="w-4 h-4 text-[#9C92BD]" />
              <div>
                <p className="text-sm text-white">Мелодия входящего звонка</p>
                <p className="text-xs text-[#8D83AF]">Проигрывать рингтон при вызове WebRTC</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={ringtone}
              onChange={(e) => setRingtone(e.target.checked)}
              className="w-5 h-5 accent-[#FF55C8]"
            />
          </label>

          <div className="pt-1">
            <label className="block text-xs font-medium text-[#C8BFE6] mb-1.5">
              Качество видео в звонках
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setVideoQuality('hd')}
                className={`flex-1 min-h-[40px] rounded-xl text-xs font-medium border transition-colors ${
                  videoQuality === 'hd'
                    ? 'bg-[#9147FF]/25 border-[#9147FF] text-white'
                    : 'bg-[#18132B] border-white/10 text-[#A69EC2]'
                }`}
              >
                HD (720p)
              </button>
              <button
                type="button"
                onClick={() => setVideoQuality('sd')}
                className={`flex-1 min-h-[40px] rounded-xl text-xs font-medium border transition-colors ${
                  videoQuality === 'sd'
                    ? 'bg-[#9147FF]/25 border-[#9147FF] text-white'
                    : 'bg-[#18132B] border-white/10 text-[#A69EC2]'
                }`}
              >
                Экономия трафика (480p)
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={savingSection === 'prefs'}
            onClick={() => void handleSavePrefsClick()}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white transition-colors"
          >
            {savingSection === 'prefs' ? 'Сохранение...' : 'Сохранить настройки'}
          </button>
        </div>

        {/* Blocked Users */}
        <div className="rounded-3xl bg-[#110D1E] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Ban className="w-4 h-4 text-rose-400" />
            <h2 className="font-display text-base font-bold text-white">
              Заблокированные пользователи ({blockedUsers.length})
            </h2>
          </div>

          {blockedUsers.length === 0 ? (
            <p className="text-xs text-[#8D83AF]">
              Чёрный список пуст. Вы можете заблокировать пользователя из его профиля или чата.
            </p>
          ) : (
            <div className="space-y-2">
              {blockedUsers.map((u) => (
                <div
                  key={u.uid}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#18132B] border border-white/[0.06]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar name={u.username} avatarUrl={u.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{u.username}</p>
                      <p className="text-xs text-[#8D83AF] font-mono-num">@{u.novaId}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onUnblockUser(u.uid)}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white whitespace-nowrap"
                  >
                    Разблокировать
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
