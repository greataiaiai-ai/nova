import { Crown, Flame, Leaf, Snowflake, Sparkles, Zap } from 'lucide-react';
import { TEXT_SKINS_CATALOG } from '../data/catalog';

interface StyledSkinTextProps {
  text: string;
  skinId?: string;
  className?: string;
  showIcon?: boolean;
}

export function StyledSkinText({
  text,
  skinId = 'default',
  className = '',
  showIcon = true,
}: StyledSkinTextProps) {
  const skin = TEXT_SKINS_CATALOG.find((s) => s.id === skinId) || TEXT_SKINS_CATALOG[0];

  if (skin.id === 'default') {
    return <span className={className}>{text}</span>;
  }

  const renderBadgeIcon = () => {
    if (!showIcon || skin.badgeIcon === 'none') return null;
    const iconClass = 'w-4 h-4 shrink-0 inline-block';
    switch (skin.badgeIcon) {
      case 'leaf':
        return <Leaf className={`${iconClass} text-emerald-400`} />;
      case 'sparkles':
        return <Sparkles className={`${iconClass} text-[#C084FC]`} />;
      case 'zap':
        return <Zap className={`${iconClass} text-[#FF55C8]`} />;
      case 'flame':
        return <Flame className={`${iconClass} text-orange-400`} />;
      case 'snowflake':
        return <Snowflake className={`${iconClass} text-sky-300`} />;
      case 'crown':
        return <Crown className={`${iconClass} text-amber-300`} />;
      case 'prism':
        return <Sparkles className={`${iconClass} text-pink-300`} />;
      default:
        return null;
    }
  };

  return (
    <span className={`inline-flex items-center gap-1.5 max-w-full ${className}`}>
      <span
        className={`bg-clip-text text-transparent truncate ${
          skin.animated ? 'animate-nova-text-shimmer' : ''
        }`}
        style={{
          backgroundImage: skin.gradient,
          filter:
            skin.glowColor !== 'transparent'
              ? `drop-shadow(0 0 10px ${skin.glowColor})`
              : undefined,
        }}
      >
        {text}
      </span>
      {renderBadgeIcon()}
    </span>
  );
}
