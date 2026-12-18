interface UserAvatarProps {
  name: string;
  avatarUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  isOnline?: boolean;
  isGroup?: boolean;
  isChannel?: boolean;
}

const SIZE_MAP = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

export function UserAvatar({
  name,
  avatarUrl,
  size = 'md',
  isOnline = false,
  isGroup = false,
  isChannel = false,
}: UserAvatarProps) {
  const initials = (name || 'N')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'N';

  return (
    <div className={`relative shrink-0 ${SIZE_MAP[size]}`}>
      <div
        className="w-full h-full rounded-full overflow-hidden flex items-center justify-center font-display font-bold text-white ring-1 ring-white/12"
        style={{
          background: isChannel
            ? 'linear-gradient(135deg, #A855F7 0%, #EC4899 100%)'
            : isGroup
              ? 'linear-gradient(135deg, #6D28D9 0%, #DB2777 100%)'
              : 'linear-gradient(135deg, #9147FF 0%, #FF55C8 100%)',
        }}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>
      {isOnline && (
        <span
          className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-[#090711]"
          title="В сети"
        />
      )}
    </div>
  );
}
