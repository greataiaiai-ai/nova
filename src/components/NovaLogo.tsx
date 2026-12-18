import { useState } from 'react';

interface NovaLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'w-11 h-11',
  md: 'w-14 h-14',
  lg: 'w-24 h-24',
};

export function NovaLogo({ size = 'md', className = '' }: NovaLogoProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <div
      className={`relative shrink-0 flex items-center justify-center ${SIZE_CLASSES[size]} ${className}`}
      aria-label="NOVA"
    >
      {!imgError ? (
        <img
          src="/assets/nova-logo.png"
          alt="NOVA"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-contain select-none drop-shadow-[0_0_16px_rgba(145,71,255,0.45)]"
        />
      ) : (
        <svg
          viewBox="0 0 64 64"
          className="w-full h-full drop-shadow-[0_0_16px_rgba(145,71,255,0.45)]"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="novaRibbonGrad" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#9147FF" />
              <stop offset="55%" stopColor="#C026D3" />
              <stop offset="100%" stopColor="#FF55C8" />
            </linearGradient>
          </defs>
          <path
            d="M12 46C12 24 22 14 31 24L41 36C47 43 52 38 52 24C52 38 45 50 35 42L24 30C18 24 14 32 12 46Z"
            fill="url(#novaRibbonGrad)"
          />
        </svg>
      )}
    </div>
  );
}
