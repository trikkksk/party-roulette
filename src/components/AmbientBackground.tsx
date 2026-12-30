import React, { useMemo } from 'react';

const HERO_BG = '/src/assets/images/party_hero_backdrop_1798669311258.jpg';

interface AmbientBackgroundProps {
  animationsEnabled: boolean;
}

export const AmbientBackground: React.FC<AmbientBackgroundProps> = ({ animationsEnabled }) => {
  const particles = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        id: i,
        left: `${(i * 19 + 7) % 94}%`,
        top: `${(i * 29 + 14) % 92}%`,
        size: 3 + (i % 4),
        delay: `${(i * 0.7) % 8}s`,
        duration: `${10 + (i % 7) * 2}s`,
        drift: `${(i % 2 === 0 ? 1 : -1) * (12 + (i % 5) * 6)}px`,
        color:
          i % 4 === 0
            ? 'rgba(168,85,247,0.55)'
            : i % 4 === 1
              ? 'rgba(236,72,153,0.48)'
              : i % 4 === 2
                ? 'rgba(56,189,248,0.42)'
                : 'rgba(34,197,94,0.38)',
      })),
    []
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#07040f]" aria-hidden="true">
      <img
        src={HERO_BG}
        alt=""
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover opacity-35"
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = 'none';
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#07040f]/80 via-[#0d061c]/72 to-[#07040f]/95" />

      {/* Animated neon aura orbs */}
      <div
        className={`absolute -top-28 -left-24 h-80 w-80 rounded-full bg-purple-600/25 blur-[96px] ${
          animationsEnabled ? 'animate-aurora' : ''
        }`}
      />
      <div
        className={`absolute top-1/3 -right-24 h-96 w-96 rounded-full bg-fuchsia-600/20 blur-[110px] ${
          animationsEnabled ? 'animate-aurora' : ''
        }`}
        style={{ animationDelay: '-5s' }}
      />
      <div
        className={`absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-sky-500/18 blur-[100px] ${
          animationsEnabled ? 'animate-aurora' : ''
        }`}
        style={{ animationDelay: '-9s' }}
      />

      {/* Interactive-feel floating bokeh particles */}
      {animationsEnabled &&
        particles.map((p) => (
          <span
            key={p.id}
            className="animate-particle absolute rounded-full"
            style={{
              left: p.left,
              top: p.top,
              width: p.size,
              height: p.size,
              backgroundColor: p.color,
              boxShadow: `0 0 ${p.size * 3}px ${p.color}`,
              animationDelay: p.delay,
              ['--dur' as string]: p.duration,
              ['--drift-x' as string]: p.drift,
            }}
          />
        ))}
    </div>
  );
};
