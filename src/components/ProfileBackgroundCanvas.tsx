interface ProfileBackgroundCanvasProps {
  backgroundId: string;
  className?: string;
}

const PARTICLE_POSITIONS = [
  { left: '12%', top: '22%', size: 6, delay: '0s', dur: '5.2s', color: '#FF55C8' },
  { left: '28%', top: '68%', size: 4, delay: '0.8s', dur: '6.4s', color: '#F472B6' },
  { left: '44%', top: '30%', size: 8, delay: '1.4s', dur: '5.8s', color: '#9147FF' },
  { left: '62%', top: '76%', size: 5, delay: '0.4s', dur: '4.9s', color: '#FF55C8' },
  { left: '78%', top: '20%', size: 7, delay: '1.9s', dur: '6.1s', color: '#E879F9' },
  { left: '88%', top: '58%', size: 4, delay: '1.1s', dur: '5.5s', color: '#FF55C8' },
  { left: '18%', top: '82%', size: 5, delay: '2.2s', dur: '6.8s', color: '#C084FC' },
  { left: '53%', top: '14%', size: 6, delay: '0.6s', dur: '5.1s', color: '#FF55C8' },
];

const SAKURA_PETALS = [
  { left: '10%', top: '18%', size: 8, delay: '0s', dur: '6.2s' },
  { left: '26%', top: '48%', size: 6, delay: '1.1s', dur: '7.1s' },
  { left: '42%', top: '22%', size: 9, delay: '0.5s', dur: '5.8s' },
  { left: '64%', top: '62%', size: 7, delay: '1.8s', dur: '6.6s' },
  { left: '82%', top: '30%', size: 8, delay: '0.9s', dur: '6.0s' },
  { left: '91%', top: '72%', size: 6, delay: '2.1s', dur: '7.4s' },
];

const RAIN_DROPS = [
  { left: '8%', delay: '0s', dur: '1.5s', color: '#9147FF' },
  { left: '18%', delay: '0.4s', dur: '1.8s', color: '#FF55C8' },
  { left: '31%', delay: '0.9s', dur: '1.4s', color: '#C084FC' },
  { left: '46%', delay: '0.2s', dur: '1.7s', color: '#FF55C8' },
  { left: '59%', delay: '0.7s', dur: '1.3s', color: '#9147FF' },
  { left: '72%', delay: '0.3s', dur: '1.9s', color: '#F472B6' },
  { left: '86%', delay: '0.8s', dur: '1.5s', color: '#9147FF' },
];

const STARS = [
  { left: '8%', top: '16%', size: 2, opacity: 0.7 },
  { left: '19%', top: '42%', size: 1.5, opacity: 0.5 },
  { left: '34%', top: '14%', size: 2.5, opacity: 0.85 },
  { left: '47%', top: '52%', size: 1.5, opacity: 0.6 },
  { left: '61%', top: '24%', size: 2, opacity: 0.9 },
  { left: '74%', top: '48%', size: 2.5, opacity: 0.7 },
  { left: '84%', top: '18%', size: 1.5, opacity: 0.6 },
  { left: '91%', top: '66%', size: 2, opacity: 0.8 },
  { left: '26%', top: '79%', size: 2, opacity: 0.65 },
  { left: '66%', top: '82%', size: 1.5, opacity: 0.55 },
];

export function ProfileBackgroundCanvas({
  backgroundId,
  className = '',
}: ProfileBackgroundCanvasProps) {
  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      {backgroundId === 'default' && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 80% 0%, rgba(145,71,255,0.16), transparent 55%), linear-gradient(160deg, #130F22 0%, #090711 100%)',
          }}
        />
      )}

      {backgroundId === 'neon_gradient' && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(145,71,255,0.58) 0%, rgba(192,38,211,0.44) 50%, rgba(255,85,200,0.52) 100%), #090711',
          }}
        />
      )}

      {backgroundId === 'sakura_sunset' && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(145deg, #2B1037 0%, #7E225B 48%, #D97757 100%)',
          }}
        >
          {SAKURA_PETALS.map((p, idx) => (
            <span
              key={idx}
              className="absolute rounded-tl-full rounded-br-full bg-pink-200/80"
              style={{
                left: p.left,
                top: p.top,
                width: `${p.size}px`,
                height: `${p.size * 0.65}px`,
                boxShadow: '0 0 8px rgba(251,207,232,0.7)',
                animation: `nova-float-particle ${p.dur} ease-in-out ${p.delay} infinite`,
              }}
            />
          ))}
        </div>
      )}

      {backgroundId === 'emerald_forest' && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 20% 20%, rgba(16,185,129,0.42), transparent 58%), radial-gradient(circle at 80% 80%, rgba(6,78,59,0.8), #04120E 100%)',
          }}
        />
      )}

      {backgroundId === 'cyber_wave' && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, #120624 0%, #4C1D95 48%, #DB2777 78%, #090711 100%)',
          }}
        >
          <div
            className="animate-aurora-shift absolute inset-x-0 bottom-0 h-1/2 opacity-40"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,85,200,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(145,71,255,0.45) 1px, transparent 1px)',
              backgroundSize: '28px 18px',
            }}
          />
        </div>
      )}

      {backgroundId === 'amber_flame' && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 75% 20%, rgba(245,158,11,0.52), transparent 55%), radial-gradient(circle at 20% 85%, rgba(225,29,72,0.48), #14070B 85%)',
          }}
        />
      )}

      {backgroundId === 'ocean_depth' && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(155deg, #06202B 0%, #0E4D64 48%, #091526 100%)',
          }}
        >
          <div
            className="animate-aurora-shift absolute -inset-10 opacity-50 blur-2xl"
            style={{
              background:
                'radial-gradient(ellipse at 30% 35%, rgba(34,211,238,0.55), transparent 55%), radial-gradient(ellipse at 70% 70%, rgba(59,130,246,0.45), transparent 55%)',
            }}
          />
        </div>
      )}

      {backgroundId === 'cosmos' && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 25% 20%, rgba(76,29,149,0.55), transparent 60%), radial-gradient(circle at 85% 80%, rgba(30,27,75,0.7), #06040D 100%)',
          }}
        >
          {STARS.map((s, idx) => (
            <span
              key={idx}
              className="absolute rounded-full bg-white"
              style={{
                left: s.left,
                top: s.top,
                width: `${s.size}px`,
                height: `${s.size}px`,
                opacity: s.opacity,
                boxShadow: '0 0 8px rgba(255,255,255,0.75)',
              }}
            />
          ))}
        </div>
      )}

      {backgroundId === 'purple_mist' && (
        <div className="absolute inset-0 bg-[#090711]">
          <div
            className="absolute -top-16 -left-12 w-72 h-72 rounded-full blur-3xl opacity-50"
            style={{ background: 'radial-gradient(circle, #9147FF 0%, transparent 70%)' }}
          />
          <div
            className="absolute -bottom-20 right-0 w-80 h-80 rounded-full blur-3xl opacity-40"
            style={{ background: 'radial-gradient(circle, #FF55C8 0%, transparent 72%)' }}
          />
        </div>
      )}

      {backgroundId === 'galaxy' && (
        <div className="absolute inset-0 bg-[#070510]">
          <div
            className="animate-galaxy-spin absolute -inset-24 opacity-60 blur-2xl"
            style={{
              background:
                'conic-gradient(from 0deg at 50% 50%, transparent 0deg, #9147FF 70deg, transparent 150deg, #FF55C8 240deg, transparent 320deg)',
            }}
          />
          {STARS.map((s, idx) => (
            <span
              key={idx}
              className="absolute rounded-full bg-white"
              style={{
                left: s.left,
                top: s.top,
                width: `${s.size}px`,
                height: `${s.size}px`,
                opacity: s.opacity,
              }}
            />
          ))}
        </div>
      )}

      {backgroundId === 'pink_particles' && (
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(155deg, #1E0B33 0%, #3A0E42 52%, #090711 100%)',
          }}
        >
          {PARTICLE_POSITIONS.map((p, idx) => (
            <span
              key={idx}
              className="absolute rounded-full"
              style={{
                left: p.left,
                top: p.top,
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: p.color,
                boxShadow: `0 0 14px ${p.color}`,
                animation: `nova-float-particle ${p.dur} ease-in-out ${p.delay} infinite`,
              }}
            />
          ))}
        </div>
      )}

      {backgroundId === 'aurora_wave' && (
        <div className="absolute inset-0 bg-[#090711]">
          <div
            className="animate-aurora-shift absolute -inset-12 opacity-65 blur-2xl"
            style={{
              background:
                'radial-gradient(ellipse at 25% 30%, rgba(145,71,255,0.75), transparent 55%), radial-gradient(ellipse at 75% 65%, rgba(255,85,200,0.65), transparent 55%)',
            }}
          />
        </div>
      )}

      {backgroundId === 'crystal_rain' && (
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, #0D081D 0%, #170C2E 55%, #090711 100%)',
          }}
        >
          {RAIN_DROPS.map((drop, idx) => (
            <span
              key={idx}
              className="absolute top-0 w-[2px] h-14 rounded-full opacity-75"
              style={{
                left: drop.left,
                background: `linear-gradient(to bottom, transparent, ${drop.color})`,
                animation: `nova-rain-fall ${drop.dur} linear ${drop.delay} infinite`,
              }}
            />
          ))}
        </div>
      )}

      {/* Subtle contrast scrim for crisp text legibility */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#090711]/90 via-[#090711]/25 to-transparent" />
    </div>
  );
}
