import { useEffect, useState } from 'react';
import {
  Ban,
  Check,
  Clock,
  Copy,
  Gift,
  MessageCircle,
  Palette,
  Phone,
  Settings,
  Sparkles,
  Video,
  Wand2,
} from 'lucide-react';
import {
  BACKGROUNDS_CATALOG,
  CRYSTALS_PER_MILESTONE,
  GIFTS_CATALOG,
  SECONDS_PER_CRYSTAL_MILESTONE,
  TEXT_SKINS_CATALOG,
} from '../data/catalog';
import { fetchUserEconomyProfile } from '../lib/api';
import type {
  EconomyMeState,
  EconomyPublicProfileState,
  PublicUserProfile,
} from '../types/nova';
import { CrystalIcon, GiftArtwork } from './GiftArtwork';
import { ProfileBackgroundCanvas } from './ProfileBackgroundCanvas';
import { StyledSkinText } from './StyledSkinText';
import { UserAvatar } from './UserAvatar';

interface ProfileViewProps {
  profile: PublicUserProfile;
  isOwnProfile: boolean;
  economyMe: EconomyMeState | null;
  isBlocked?: boolean;
  onOpenSettings?: () => void;
  onBuyOrEquipBackground?: (bgId: string, isOwned: boolean) => Promise<void>;
  onBuyOrEquipTextSkin?: (skinId: string, isOwned: boolean) => Promise<void>;
  onOpenGiftModal?: (user: PublicUserProfile) => void;
  onStartDirectChat?: (user: PublicUserProfile) => void;
  onStartCall?: (user: PublicUserProfile, type: 'audio' | 'video') => void;
  onToggleBlock?: (user: PublicUserProfile) => void;
}

function formatDurationHMS(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${hrs} ч ${String(mins).padStart(2, '0')} м ${String(secs).padStart(2, '0')} с`;
}

export function ProfileView({
  profile,
  isOwnProfile,
  economyMe,
  isBlocked = false,
  onOpenSettings,
  onBuyOrEquipBackground,
  onBuyOrEquipTextSkin,
  onOpenGiftModal,
  onStartDirectChat,
  onStartCall,
  onToggleBlock,
}: ProfileViewProps) {
  const [remoteEconomy, setRemoteEconomy] = useState<EconomyPublicProfileState | null>(null);
  const [loadingRemote, setLoadingRemote] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [customTab, setCustomTab] = useState<'backgrounds' | 'skins'>('backgrounds');
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (isOwnProfile) {
      setRemoteEconomy(null);
      return;
    }
    let cancelled = false;
    setLoadingRemote(true);
    fetchUserEconomyProfile(profile.uid)
      .then((data) => {
        if (!cancelled) setRemoteEconomy(data);
      })
      .catch(() => {
        if (!cancelled) setRemoteEconomy(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingRemote(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOwnProfile, profile.uid]);

  const activeBackground = isOwnProfile
    ? economyMe?.equippedBackground || profile.equippedBackground || 'default'
    : remoteEconomy?.equippedBackground || profile.equippedBackground || 'default';

  const activeTextSkinId = isOwnProfile
    ? economyMe?.equippedTextSkin || 'default'
    : remoteEconomy?.equippedTextSkin || 'default';

  const activeTextSkinMeta =
    TEXT_SKINS_CATALOG.find((s) => s.id === activeTextSkinId) || TEXT_SKINS_CATALOG[0];

  const receivedGifts = isOwnProfile
    ? economyMe?.receivedGifts || []
    : remoteEconomy?.receivedGifts || [];

  const crystals = economyMe?.crystals ?? 0;
  const ownedBgs = economyMe?.ownedBackgrounds || ['default'];
  const ownedTextSkins = economyMe?.ownedTextSkins || ['default'];

  const secondsIntoMilestone = economyMe?.secondsIntoMilestone ?? 0;
  const progressPct = Math.min(
    100,
    Math.round((secondsIntoMilestone / SECONDS_PER_CRYSTAL_MILESTONE) * 1000) / 10
  );
  const remainingSeconds = Math.max(0, SECONDS_PER_CRYSTAL_MILESTONE - secondsIntoMilestone);

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(`@${profile.novaId}`);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleBackgroundAction = async (bgId: string, isOwned: boolean) => {
    if (!onBuyOrEquipBackground) return;
    setActionMsg(null);
    setBusyItemId(bgId);
    try {
      await onBuyOrEquipBackground(bgId, isOwned);
      setActionMsg({
        type: 'ok',
        text: isOwned ? 'Фон профиля обновлён!' : 'Фон приобретён и установлен!',
      });
    } catch (err: unknown) {
      setActionMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Не удалось применить фон.',
      });
    } finally {
      setBusyItemId(null);
    }
  };

  const handleTextSkinAction = async (skinId: string, isOwned: boolean) => {
    if (!onBuyOrEquipTextSkin) return;
    setActionMsg(null);
    setBusyItemId(skinId);
    try {
      await onBuyOrEquipTextSkin(skinId, isOwned);
      setActionMsg({
        type: 'ok',
        text: isOwned ? 'Скин текста обновлён!' : 'Скин текста приобретён и применён!',
      });
    } catch (err: unknown) {
      setActionMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Не удалось применить скин текста.',
      });
    } finally {
      setBusyItemId(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#090711]">
      <div className="max-w-4xl mx-auto p-4 sm:p-8 space-y-6 animate-nova-in">
        {/* Hero Profile Banner */}
        <div className="relative rounded-3xl overflow-hidden border border-white/10 min-h-[260px] flex flex-col justify-end p-6 sm:p-8">
          <ProfileBackgroundCanvas backgroundId={activeBackground} />

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
            <div className="flex items-center sm:items-end gap-4 sm:gap-5">
              <UserAvatar
                name={profile.username}
                avatarUrl={profile.avatarUrl}
                size="xl"
                isOnline={profile.privacyShowOnline && profile.onlineStatus === 'online'}
              />
              <div className="min-w-0 space-y-1">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white truncate">
                  <StyledSkinText text={profile.username} skinId={activeTextSkinId} />
                </h1>
                <div className="flex flex-wrap items-center gap-2 text-sm text-[#CFC8E8]">
                  <button
                    type="button"
                    onClick={handleCopyId}
                    className="inline-flex items-center gap-1.5 font-mono-num text-xs text-[#E9D5FF] hover:text-white transition-colors"
                    title="Скопировать уникальный ID"
                  >
                    <span>@{profile.novaId}</span>
                    {copiedId ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 opacity-70" />
                    )}
                  </button>
                  <span aria-hidden="true" className="text-white/30">
                    ·
                  </span>
                  <span className="text-xs text-[#B8AFD6]">
                    {profile.privacyShowOnline && profile.onlineStatus === 'online'
                      ? 'В сети'
                      : 'Не в сети'}
                  </span>
                </div>
              </div>
            </div>

            {isOwnProfile ? (
              <div className="flex flex-wrap items-center gap-2">
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-xs font-medium text-white inline-flex items-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap"
                  >
                    <Settings className="w-4 h-4" />
                    Редактировать профиль
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {onStartDirectChat && (
                  <button
                    type="button"
                    onClick={() => onStartDirectChat(profile)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-xs font-medium text-white inline-flex items-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Написать
                  </button>
                )}
                {onStartCall && !isBlocked && (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartCall(profile, 'audio')}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors"
                      title="Голосовой звонок"
                    >
                      <Phone className="w-4 h-4 text-[#C084FC]" />
                      Звонок
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartCall(profile, 'video')}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors"
                      title="Видеозвонок"
                    >
                      <Video className="w-4 h-4 text-[#FF55C8]" />
                      Видео
                    </button>
                  </>
                )}
                {onOpenGiftModal && (
                  <button
                    type="button"
                    onClick={() => onOpenGiftModal(profile)}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Gift className="w-4 h-4 text-[#FF55C8]" />
                    Подарить
                  </button>
                )}
                {onToggleBlock && (
                  <button
                    type="button"
                    onClick={() => onToggleBlock(profile)}
                    className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      isBlocked
                        ? 'bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                        : 'bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                    }`}
                  >
                    <Ban className="w-4 h-4" />
                    {isBlocked ? 'Разблокировать' : 'Заблокировать'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Bio & Crystal Balance */}
        <div className="grid md:grid-cols-12 gap-5">
          <div className="md:col-span-7 rounded-2xl bg-[#110D1E] border border-white/[0.08] p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold text-[#C8BFE6]">О себе</h2>
            <p
              className={`text-base leading-relaxed whitespace-pre-wrap ${
                profile.bio && activeTextSkinMeta.id !== 'default'
                  ? `bg-clip-text text-transparent font-medium ${
                      activeTextSkinMeta.animated ? 'animate-nova-text-shimmer' : ''
                    }`
                  : 'text-[#F5F3FF]'
              }`}
              style={
                profile.bio && activeTextSkinMeta.id !== 'default'
                  ? { backgroundImage: activeTextSkinMeta.gradient }
                  : undefined
              }
            >
              {profile.bio ? profile.bio : 'Пользователь пока не добавил описание профиля.'}
            </p>
            <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center gap-3 text-xs text-[#8D83AF]">
              <span>
                ID: <span className="font-mono-num text-[#CFC8E8]">@{profile.novaId}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Фон:{' '}
                <span className="text-[#CFC8E8]">
                  {BACKGROUNDS_CATALOG.find((b) => b.id === activeBackground)?.name || 'Обсидиан'}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Скин текста: <span className="text-[#CFC8E8]">{activeTextSkinMeta.name}</span>
              </span>
            </div>
          </div>

          <div className="md:col-span-5 rounded-2xl bg-[#110D1E] border border-white/[0.08] p-5 flex flex-col justify-between gap-4">
            {isOwnProfile ? (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-[#9C92BD]">Баланс кристаллов</p>
                    <div className="flex items-center gap-2 mt-1">
                      <CrystalIcon className="w-6 h-6" />
                      <span className="font-display text-3xl font-extrabold text-white font-mono-num">
                        {crystals}
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] text-[#B8AFD6] text-right">
                    +5 за регистрацию
                    <br />+{CRYSTALS_PER_MILESTONE} / 10 ч онлайн
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#B3AAD0] inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#9147FF]" />
                      Активность до +{CRYSTALS_PER_MILESTONE} крист.
                    </span>
                    <span className="font-mono-num text-[#E9D5FF]">{progressPct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/[0.07] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#9147FF] to-[#FF55C8] transition-all duration-500"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#857BA8]">
                    <span className="font-mono-num">
                      Всего: {formatDurationHMS(economyMe?.totalActiveSeconds ?? 0)}
                    </span>
                    <span className="font-mono-num">
                      Осталось: {formatDurationHMS(remainingSeconds)}
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-[#9C92BD]">Достижения в NOVA</p>
                <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                  <span className="text-sm text-[#DCD6F7]">Получено подарков</span>
                  <span className="font-mono-num text-lg font-bold text-[#FF55C8]">
                    {loadingRemote ? '...' : receivedGifts.length}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-sm text-[#DCD6F7]">Активного времени</span>
                  <span className="font-mono-num text-sm font-semibold text-[#C084FC]">
                    {loadingRemote ? '...' : `${remoteEconomy?.totalActiveHours ?? 0} ч`}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Own Profile Customization: Backgrounds & Text Skins */}
        {isOwnProfile && (
          <div className="rounded-3xl bg-[#110D1E] border border-white/[0.08] p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-bold text-white">
                  Оформление профиля
                </h2>
                <p className="text-xs text-[#9389B5]">
                  Открывайте любые фоны и скины текста за кристаллы и сразу применяйте их в профиле.
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.07] w-fit">
                <button
                  type="button"
                  onClick={() => setCustomTab('backgrounds')}
                  className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    customTab === 'backgrounds'
                      ? 'bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-white'
                      : 'text-[#A69EC2] hover:text-white'
                  }`}
                >
                  <Palette className="w-3.5 h-3.5" />
                  Фоны ({BACKGROUNDS_CATALOG.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCustomTab('skins')}
                  className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    customTab === 'skins'
                      ? 'bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-white'
                      : 'text-[#A69EC2] hover:text-white'
                  }`}
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  Скины текста ({TEXT_SKINS_CATALOG.length})
                </button>
              </div>
            </div>

            {actionMsg && (
              <div
                className={`rounded-2xl px-4 py-2.5 text-xs border ${
                  actionMsg.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                }`}
              >
                {actionMsg.text}
              </div>
            )}

            {customTab === 'backgrounds' ? (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {BACKGROUNDS_CATALOG.map((bg) => {
                  const isOwned = ownedBgs.includes(bg.id);
                  const isEquipped = bg.id === activeBackground;
                  const canAfford = crystals >= bg.price;

                  return (
                    <div
                      key={bg.id}
                      className={`rounded-2xl overflow-hidden bg-[#171229] border flex flex-col justify-between transition-all ${
                        isEquipped ? 'border-[#FF55C8]' : 'border-white/[0.08]'
                      }`}
                    >
                      <div className="relative h-28 p-3.5 flex flex-col justify-between">
                        <ProfileBackgroundCanvas backgroundId={bg.id} />
                        <div className="relative z-10 flex items-center justify-between text-[11px]">
                          <span className="text-white/85">
                            {bg.animated ? 'Анимированный' : 'Статичный'}
                          </span>
                          {isEquipped && (
                            <span className="inline-flex items-center gap-1 text-[#FF55C8] font-semibold">
                              <Check className="w-3 h-3" />
                              Активен
                            </span>
                          )}
                        </div>
                        <h3 className="relative z-10 font-display text-sm font-bold text-white">
                          {bg.name}
                        </h3>
                      </div>

                      <div className="p-3.5 space-y-2.5">
                        <p className="text-xs text-[#9C92BD] line-clamp-2">{bg.description}</p>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-[#E9D5FF]">
                            <CrystalIcon className="w-3.5 h-3.5" />
                            {bg.price === 0 ? 'Базовый' : bg.price}
                          </span>
                          <button
                            type="button"
                            disabled={
                              busyItemId === bg.id || isEquipped || (!isOwned && !canAfford)
                            }
                            onClick={() => void handleBackgroundAction(bg.id, isOwned)}
                            className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-medium transition-opacity whitespace-nowrap disabled:opacity-45 ${
                              isEquipped
                                ? 'bg-white/[0.06] text-[#A69EC2]'
                                : isOwned
                                  ? 'bg-white/10 hover:bg-white/15 text-white'
                                  : 'bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-white hover:opacity-95'
                            }`}
                          >
                            {busyItemId === bg.id
                              ? '...'
                              : isEquipped
                                ? 'Выбран'
                                : isOwned
                                  ? 'Применить'
                                  : canAfford
                                    ? `Открыть (${bg.price})`
                                    : `Нужно ${bg.price}`}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3.5">
                {TEXT_SKINS_CATALOG.map((skin) => {
                  const isOwned = ownedTextSkins.includes(skin.id);
                  const isEquipped = skin.id === activeTextSkinId;
                  const canAfford = crystals >= skin.price;

                  return (
                    <div
                      key={skin.id}
                      className={`rounded-2xl bg-[#171229] border p-4 flex flex-col justify-between gap-3 transition-all ${
                        isEquipped ? 'border-[#FF55C8]' : 'border-white/[0.08]'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[#C8BFE6]">
                              {skin.name}
                            </span>
                            {skin.animated && (
                              <span className="text-[10px] text-[#B8AFD6]">
                                Анимация
                              </span>
                            )}
                          </div>
                          {isEquipped && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-[#FF55C8] font-semibold">
                              <Check className="w-3 h-3" />
                              Активен
                            </span>
                          )}
                        </div>
                        <div className="rounded-xl bg-[#0D0A18] border border-white/[0.06] px-3.5 py-2.5">
                          <StyledSkinText
                            text={profile.username}
                            skinId={skin.id}
                            className="font-display text-xl font-extrabold text-white"
                          />
                        </div>
                        <p className="text-xs text-[#9C92BD]">{skin.description}</p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                        <span className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-[#E9D5FF]">
                          <CrystalIcon className="w-3.5 h-3.5" />
                          {skin.price === 0 ? 'Базовый' : skin.price}
                        </span>
                        <button
                          type="button"
                          disabled={
                            busyItemId === skin.id || isEquipped || (!isOwned && !canAfford)
                          }
                          onClick={() => void handleTextSkinAction(skin.id, isOwned)}
                          className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-medium transition-opacity whitespace-nowrap disabled:opacity-45 ${
                            isEquipped
                              ? 'bg-white/[0.06] text-[#A69EC2]'
                              : isOwned
                                ? 'bg-white/10 hover:bg-white/15 text-white'
                                : 'bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-white hover:opacity-95'
                          }`}
                        >
                          {busyItemId === skin.id
                            ? '...'
                            : isEquipped
                              ? 'Выбран'
                              : isOwned
                                ? 'Применить'
                                : canAfford
                                  ? `Открыть (${skin.price})`
                                  : `Нужно ${skin.price}`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Received Gifts Collection */}
        <div className="rounded-2xl bg-[#110D1E] border border-white/[0.08] p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#FF55C8]" />
              <h2 className="font-display text-base font-bold text-white">
                Коллекция подарков ({receivedGifts.length})
              </h2>
            </div>
            {!isOwnProfile && onOpenGiftModal && (
              <button
                type="button"
                onClick={() => onOpenGiftModal(profile)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-xs font-medium text-white hover:opacity-95 transition-opacity whitespace-nowrap"
              >
                Отправить подарок
              </button>
            )}
          </div>

          {receivedGifts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 py-10 px-4 text-center space-y-2">
              <p className="text-sm text-[#B3AAD0]">Подарков пока нет</p>
              <p className="text-xs text-[#7D739E]">
                {isOwnProfile
                  ? 'Здесь появятся подарки, которые вам отправят собеседники в чатах.'
                  : 'Вы можете стать первым, кто отправит подарок этому пользователю.'}
              </p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {receivedGifts.map((rec) => {
                const meta = GIFTS_CATALOG.find((g) => g.id === rec.giftId);
                return (
                  <div
                    key={rec.id}
                    className="rounded-2xl bg-[#171229] border border-white/[0.08] p-4 flex items-start gap-3.5"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-[#0D0A18] border border-white/[0.06] flex items-center justify-center shrink-0">
                      <GiftArtwork giftId={rec.giftId} className="w-11 h-11" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-sm font-bold text-white truncate">
                          {meta?.name || 'Подарок NOVA'}
                        </h3>
                        <span className="inline-flex items-center gap-1 font-mono-num text-[11px] text-[#E9D5FF] shrink-0">
                          <CrystalIcon className="w-3 h-3" />
                          {meta?.price ?? 0}
                        </span>
                      </div>
                      <p className="text-xs text-[#A69EC2] truncate">От: {rec.fromName}</p>
                      {rec.message && (
                        <p className="text-xs text-[#DCD6F7] bg-white/[0.04] rounded-lg px-2.5 py-1.5 mt-1 line-clamp-2">
                          «{rec.message}»
                        </p>
                      )}
                      <p className="text-[11px] text-[#776D97] font-mono-num pt-0.5">
                        {new Date(rec.createdAt).toLocaleDateString('ru-RU')}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Own Crystal Ledger */}
        {isOwnProfile && economyMe && economyMe.ledger.length > 0 && (
          <div className="rounded-2xl bg-[#110D1E] border border-white/[0.08] p-5 space-y-3">
            <h2 className="font-display text-sm font-bold text-white">История кристаллов</h2>
            <div className="divide-y divide-white/[0.06]">
              {economyMe.ledger.slice(0, 8).map((entry) => (
                <div key={entry.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="text-[#E5E0F7] truncate">{entry.description}</p>
                    <p className="text-[11px] text-[#7D739E] font-mono-num">
                      {new Date(entry.createdAt).toLocaleString('ru-RU')}
                    </p>
                  </div>
                  <span
                    className={`font-mono-num font-bold shrink-0 ${
                      entry.amount > 0
                        ? 'text-emerald-400'
                        : entry.amount < 0
                          ? 'text-[#FF55C8]'
                          : 'text-[#A69EC2]'
                    }`}
                  >
                    {entry.amount > 0 ? `+${entry.amount}` : entry.amount} крист.
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
