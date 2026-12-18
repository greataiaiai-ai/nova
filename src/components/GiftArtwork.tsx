export function CrystalIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="novaCrystalGrad" x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C084FC" />
          <stop offset="50%" stopColor="#9147FF" />
          <stop offset="100%" stopColor="#FF55C8" />
        </linearGradient>
      </defs>
      <path d="M12 2L19 9L12 22L5 9L12 2Z" fill="url(#novaCrystalGrad)" />
      <path d="M12 2L15.5 9L12 22L8.5 9L12 2Z" fill="white" fillOpacity="0.24" />
      <path d="M5 9H19" stroke="white" strokeOpacity="0.45" strokeWidth="1" />
    </svg>
  );
}

export function GiftArtwork({
  giftId,
  className = 'w-12 h-12',
}: {
  giftId: string;
  className?: string;
}) {
  switch (giftId) {
    case 'crystal_spark':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path d="M32 8L46 24L32 56L18 24L32 8Z" fill="#9147FF" />
          <path d="M32 8L38 24L32 56L26 24L32 8Z" fill="#D8B4FE" fillOpacity="0.5" />
          <path d="M50 12L52 17L57 19L52 21L50 26L48 21L43 19L48 17L50 12Z" fill="#FF55C8" />
        </svg>
      );
    case 'neon_heart':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path
            d="M32 53C32 53 10 39 10 23C10 15.8 15.8 10 23 10C27.4 10 30.6 12.2 32 15.2C33.4 12.2 36.6 10 41 10C48.2 10 54 15.8 54 23C54 39 32 53 32 53Z"
            fill="#FF55C8"
          />
          <path
            d="M22 18C18.5 18 16 20.8 16 24"
            stroke="white"
            strokeOpacity="0.6"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'nova_vinyl':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="24" fill="#1E1433" stroke="#9147FF" strokeWidth="2.5" />
          <circle cx="32" cy="32" r="16" stroke="#FF55C8" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="4 4" />
          <circle cx="32" cy="32" r="8" fill="#FF55C8" />
          <circle cx="32" cy="32" r="3" fill="#090711" />
        </svg>
      );
    case 'comet_rose':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path d="M32 34V56" stroke="#A855F7" strokeWidth="3" strokeLinecap="round" />
          <path d="M32 45C24 45 20 40 20 36C25 36 29 39 32 45Z" fill="#9147FF" />
          <circle cx="32" cy="24" r="12" fill="#EC4899" />
          <path d="M24 20C28 15 36 15 40 20C36 26 28 26 24 20Z" fill="#FBCFE8" fillOpacity="0.65" />
        </svg>
      );
    case 'cyber_headphones':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path d="M14 34V28C14 18 22 10 32 10C42 10 50 18 50 28V34" stroke="#9147FF" strokeWidth="4.5" strokeLinecap="round" />
          <rect x="9" y="30" width="11" height="20" rx="5" fill="#FF55C8" />
          <rect x="44" y="30" width="11" height="20" rx="5" fill="#FF55C8" />
          <circle cx="14.5" cy="40" r="2.5" fill="white" />
          <circle cx="49.5" cy="40" r="2.5" fill="white" />
        </svg>
      );
    case 'aurora_orb':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <defs>
            <radialGradient id="orbG" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#F5D0FE" />
              <stop offset="45%" stopColor="#9147FF" />
              <stop offset="100%" stopColor="#3B0764" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="30" r="20" fill="url(#orbG)" />
          <ellipse cx="32" cy="54" rx="14" ry="4" fill="#9147FF" fillOpacity="0.4" />
          <path d="M18 28C24 22 40 22 46 28" stroke="#FF55C8" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'nebula_crown':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path d="M10 46L14 20L26 32L32 14L38 32L50 20L54 46H10Z" fill="#9147FF" stroke="#F472B6" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="32" cy="12" r="3.5" fill="#FF55C8" />
          <circle cx="14" cy="18" r="2.5" fill="#F472B6" />
          <circle cx="50" cy="18" r="2.5" fill="#F472B6" />
          <rect x="12" y="46" width="40" height="6" rx="3" fill="#FF55C8" />
        </svg>
      );
    case 'plasma_phoenix':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <path d="M32 10C40 18 52 20 54 32C46 34 40 40 32 54C24 40 18 34 10 32C12 20 24 18 32 10Z" fill="#FF55C8" />
          <path d="M32 18C37 24 42 28 32 46C22 28 27 24 32 18Z" fill="#FBBF24" />
        </svg>
      );
    case 'supernova_core':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <circle cx="32" cy="32" r="22" stroke="#9147FF" strokeWidth="2" strokeDasharray="6 4" />
          <path d="M32 8L37 27L56 32L37 37L32 56L27 37L8 32L27 27L32 8Z" fill="#FF55C8" />
          <circle cx="32" cy="32" r="7" fill="white" />
        </svg>
      );
    case 'galactic_prism':
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
          <polygon points="32,6 56,26 46,56 18,56 8,26" fill="#9147FF" stroke="#FF55C8" strokeWidth="2.5" />
          <polygon points="32,6 44,28 32,56 20,28" fill="#FF55C8" fillOpacity="0.6" />
          <circle cx="32" cy="30" r="5" fill="white" />
        </svg>
      );
  }
}
