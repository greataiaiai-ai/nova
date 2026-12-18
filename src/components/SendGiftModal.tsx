import { useState } from 'react';
import { Send, X } from 'lucide-react';
import { GIFTS_CATALOG, type GiftItem } from '../data/catalog';
import { sendGiftApi } from '../lib/api';
import type { PublicUserProfile } from '../types/nova';
import { CrystalIcon, GiftArtwork } from './GiftArtwork';
import { UserAvatar } from './UserAvatar';

interface SendGiftModalProps {
  senderName: string;
  recipient: PublicUserProfile;
  crystals: number;
  onClose: () => void;
  onGiftSent: (recipient: PublicUserProfile, gift: GiftItem, message: string) => Promise<void>;
}

const PRICE_TIERS: Array<5 | 10 | 20 | 50 | 100> = [5, 10, 20, 50, 100];

export function SendGiftModal({
  senderName,
  recipient,
  crystals,
  onClose,
  onGiftSent,
}: SendGiftModalProps) {
  const [selectedGift, setSelectedGift] = useState<GiftItem | null>(null);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const handleConfirmSend = async () => {
    if (!selectedGift) return;
    setError('');
    setSending(true);
    try {
      await sendGiftApi({
        recipientUid: recipient.uid,
        giftId: selectedGift.id,
        senderName,
        message: note.trim(),
      });
      await onGiftSent(recipient, selectedGift, note.trim());
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Не удалось отправить подарок.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl bg-[#120E20] border border-white/12 overflow-hidden animate-nova-in">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <UserAvatar name={recipient.username} avatarUrl={recipient.avatarUrl} size="md" />
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-white truncate">
                Подарок для {recipient.username}
              </h2>
              <p className="text-xs text-[#A69EC2] font-mono-num">@{recipient.novaId}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/[0.08] inline-flex items-center gap-1.5 text-xs font-mono-num font-bold text-[#E9D5FF]">
              <CrystalIcon className="w-4 h-4" />
              <span>{crystals}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#A69EC2] hover:text-white"
              aria-label="Закрыть"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Gifts Grid */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {PRICE_TIERS.map((tierPrice) => {
            const tierItems = GIFTS_CATALOG.filter((g) => g.price === tierPrice);
            return (
              <div key={tierPrice} className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-display font-bold text-[#D8B4FE]">
                  <CrystalIcon className="w-3.5 h-3.5" />
                  <span>{tierPrice} кристаллов</span>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  {tierItems.map((gift) => {
                    const isSelected = selectedGift?.id === gift.id;
                    const canAfford = crystals >= gift.price;
                    return (
                      <button
                        key={gift.id}
                        type="button"
                        onClick={() => setSelectedGift(gift)}
                        className={`p-3.5 rounded-2xl border text-left flex items-center gap-3.5 transition-all ${
                          isSelected
                            ? 'bg-[#9147FF]/20 border-[#FF55C8] ring-2 ring-[#FF55C8]/30'
                            : 'bg-[#171229] border-white/[0.07] hover:border-white/20'
                        } ${!canAfford ? 'opacity-65' : ''}`}
                      >
                        <div className="w-13 h-13 rounded-xl bg-[#090711] flex items-center justify-center shrink-0">
                          <GiftArtwork giftId={gift.id} className="w-10 h-10" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-display text-sm font-bold text-white truncate">
                            {gift.name}
                          </p>
                          <p className="text-[11px] text-[#9C92BD] line-clamp-2 mt-0.5">
                            {gift.description}
                          </p>
                          <span className="inline-flex items-center gap-1 mt-1.5 text-xs font-mono-num font-bold text-[#E9D5FF]">
                            <CrystalIcon className="w-3.5 h-3.5" />
                            {gift.price}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Confirm */}
        <div className="px-6 py-4 bg-[#0E0B18] border-t border-white/[0.08] space-y-3">
          {error && (
            <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
              {error}
            </p>
          )}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Поздравление к подарку (необязательно)..."
              className="flex-1 min-h-[42px] px-4 rounded-xl bg-[#18132B] border border-white/10 text-sm text-white placeholder-[#6F668E] focus:outline-none focus:border-[#9147FF]"
            />
            <button
              type="button"
              disabled={!selectedGift || crystals < (selectedGift?.price ?? 0) || sending}
              onClick={() => void handleConfirmSend()}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-xs font-medium text-white inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity disabled:opacity-45 whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              {sending
                ? 'Отправка...'
                : selectedGift
                  ? crystals < selectedGift.price
                    ? `Нужно ${selectedGift.price} крист.`
                    : `Отправить за ${selectedGift.price} крист.`
                  : 'Выберите подарок'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
