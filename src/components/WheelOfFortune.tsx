import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { Language, Player, WheelOutcome } from '../types/game';
import { getT } from '../i18n/translations';
import { soundFX, triggerHaptic } from '../services/audio';
import { CATEGORIES } from '../data/categories';

interface WheelSegment {
  type: WheelOutcome['type'];
  labelSk: string;
  labelEn: string;
  shortSk: string;
  shortEn: string;
  color: string;
}

const SEGMENTS: WheelSegment[] = [
  { type: 'random_player', labelSk: 'Náhodný hráč', labelEn: 'Random Player', shortSk: 'Hráč', shortEn: 'Player', color: '#a855f7' },
  { type: 'random_category', labelSk: 'Náhodná kategória', labelEn: 'Random Category', shortSk: 'Kategória', shortEn: 'Category', color: '#ec4899' },
  { type: 'truth', labelSk: 'Pravda', labelEn: 'Truth', shortSk: 'Pravda', shortEn: 'Truth', color: '#38bdf8' },
  { type: 'dare', labelSk: 'Výzva', labelEn: 'Dare', shortSk: 'Výzva', shortEn: 'Dare', color: '#f43f5e' },
  { type: 'group_challenge', labelSk: 'Skupinová výzva', labelEn: 'Group Challenge', shortSk: 'Skupina', shortEn: 'Group', color: '#f59e0b' },
  { type: 'secret_mission', labelSk: 'Tajná misia', labelEn: 'Secret Mission', shortSk: 'Tajná', shortEn: 'Secret', color: '#8b5cf6' },
  { type: 'optional_toast', labelSk: 'Voliteľný prípitok', labelEn: 'Optional Toast', shortSk: 'Prípitok', shortEn: 'Toast', color: '#d946ef' },
  { type: 'bonus_points', labelSk: 'Bonusové body', labelEn: 'Bonus Points', shortSk: '+20 bodov', shortEn: '+20 pts', color: '#22c55e' },
  { type: 'water_break', labelSk: 'Pauza na vodu', labelEn: 'Water Break', shortSk: 'Voda', shortEn: 'Water', color: '#06b6d4' },
  { type: 'mystery_card', labelSk: 'Tajomná karta', labelEn: 'Mystery Card', shortSk: 'Mystery', shortEn: 'Mystery', color: '#eab308' },
];

interface WheelOfFortuneProps {
  lang: Language;
  players: Player[];
  isHost: boolean;
  isMultiplayer: boolean;
  syncedOutcome?: WheelOutcome | null;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  animationsEnabled: boolean;
  drinkMode: 'alcohol' | 'alcohol_free' | 'mixed';
  onSpinComplete?: (outcome: WheelOutcome) => void;
  onAwardBonus?: (playerId: string, points: number) => void;
  onTriggerSecret?: (player: Player) => void;
  onBack: () => void;
}

export const WheelOfFortune: React.FC<WheelOfFortuneProps> = ({
  lang,
  players,
  isHost,
  isMultiplayer,
  syncedOutcome,
  soundEnabled,
  vibrationEnabled,
  animationsEnabled,
  drinkMode,
  onSpinComplete,
  onAwardBonus,
  onTriggerSecret,
  onBack,
}) => {
  const t = getT(lang);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<WheelOutcome | null>(syncedOutcome ?? null);
  const lastSpunRef = useRef<number>(syncedOutcome?.spunAt ?? 0);

  const sliceAngle = 360 / SEGMENTS.length;

  const paths = useMemo(() => {
    const cx = 160;
    const cy = 160;
    const r = 148;
    return SEGMENTS.map((seg, i) => {
      const startDeg = i * sliceAngle - 90;
      const endDeg = (i + 1) * sliceAngle - 90;
      const start = (startDeg * Math.PI) / 180;
      const end = (endDeg * Math.PI) / 180;
      const x1 = cx + r * Math.cos(start);
      const y1 = cy + r * Math.sin(start);
      const x2 = cx + r * Math.cos(end);
      const y2 = cy + r * Math.sin(end);
      const midDeg = startDeg + sliceAngle / 2;
      const midRad = (midDeg * Math.PI) / 180;
      const tx = cx + r * 0.64 * Math.cos(midRad);
      const ty = cy + r * 0.64 * Math.sin(midRad);
      return {
        seg,
        d: `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`,
        tx,
        ty,
        textRotate: midDeg + 90,
      };
    });
  }, [sliceAngle]);

  const animateTo = (outcome: WheelOutcome) => {
    setSpinning(true);
    setResult(null);
    setRotation(outcome.angle);

    let tickCount = 0;
    const tickTimer = setInterval(() => {
      tickCount += 1;
      soundFX.tick(soundEnabled);
      if (tickCount > 14) clearInterval(tickTimer);
    }, 180);

    setTimeout(() => {
      clearInterval(tickTimer);
      setSpinning(false);
      setResult(outcome);
      soundFX.wheelStop(soundEnabled);
      triggerHaptic(vibrationEnabled, [30, 40, 60]);
      if (animationsEnabled) {
        confetti({
          particleCount: 55,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#a855f7', '#ec4899', '#38bdf8', '#22c55e', '#fbbf24'],
        });
      }
    }, animationsEnabled ? 3600 : 120);
  };

  // Sync wheel spins received from host in multiplayer
  useEffect(() => {
    if (!syncedOutcome || syncedOutcome.spunAt === lastSpunRef.current) return;
    lastSpunRef.current = syncedOutcome.spunAt;
    animateTo(syncedOutcome);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncedOutcome?.spunAt]);

  const handleSpin = () => {
    if (spinning || (isMultiplayer && !isHost)) return;

    const winningIndex = Math.floor(Math.random() * SEGMENTS.length);
    const seg = SEGMENTS[winningIndex];
    const targetPlayer =
      players[Math.floor(Math.random() * Math.max(1, players.length))] ?? {
        id: 'p1',
        name: lang === 'sk' ? 'Hráč' : 'Player',
      };
    const randomCat = CATEGORIES[Math.floor(Math.random() * (CATEGORIES.length - 1))];

    let detailSk = '';
    let detailEn = '';
    switch (seg.type) {
      case 'random_player':
        detailSk = `Spotlight patrí hráčovi: ${targetPlayer.name}`;
        detailEn = `Spotlight lands on: ${targetPlayer.name}`;
        break;
      case 'random_category':
        detailSk = `Ďalšia téma: ${randomCat.nameSk}`;
        detailEn = `Next deck vibe: ${randomCat.nameEn}`;
        break;
      case 'bonus_points':
        detailSk = `${targetPlayer.name} získava +20 bonusových bodov!`;
        detailEn = `${targetPlayer.name} wins +20 bonus points!`;
        break;
      case 'water_break':
        detailSk = 'Všetci si dajte dúšok čistej vody a natiahnite sa.';
        detailEn = 'Everyone grab a sip of water and reset!';
        break;
      case 'optional_toast':
        detailSk =
          drinkMode === 'alcohol_free'
            ? 'Spoločný nealko prípitok na túto skvelú partiu!'
            : 'Voliteľný spoločný prípitok (alebo nealko)!';
        detailEn =
          drinkMode === 'alcohol_free'
            ? 'Everyone raise a non-alcoholic glass to great friends!'
            : 'Optional group toast (or water/soda cheer)!';
        break;
      case 'secret_mission':
        detailSk = `Tajná misia vybrala hráča: ${targetPlayer.name}`;
        detailEn = `Secret mission target: ${targetPlayer.name}`;
        break;
      case 'truth':
        detailSk = `${targetPlayer.name} odpovedá na úprimnú pravdu!`;
        detailEn = `${targetPlayer.name} takes an honest Truth!`;
        break;
      case 'dare':
        detailSk = `${targetPlayer.name} plní odvážnu výzvu!`;
        detailEn = `${targetPlayer.name} takes a bold Dare!`;
        break;
      case 'group_challenge':
        detailSk = 'Všetci spoločne: vymyslite pózu a urobte skupinové foto!';
        detailEn = 'Everyone together: strike a crazy group photo pose!';
        break;
      case 'mystery_card':
        detailSk = 'Otočte ďalšiu kartu a nechajte osud rozhodnúť!';
        detailEn = 'Flip the next card for a wildcard surprise!';
        break;
    }

    const baseTurns = (Math.floor(rotation / 360) + 6) * 360;
    const centerOfSlice = winningIndex * sliceAngle + sliceAngle / 2;
    const jitter = (Math.random() - 0.5) * (sliceAngle * 0.45);
    const finalAngle = baseTurns + (360 - centerOfSlice) + jitter;

    const outcome: WheelOutcome = {
      id: `wh_${Date.now()}`,
      type: seg.type,
      labelSk: seg.labelSk,
      labelEn: seg.labelEn,
      color: seg.color,
      resultDetailSk: detailSk,
      resultDetailEn: detailEn,
      targetPlayerId: targetPlayer.id,
      targetPlayerName: targetPlayer.name,
      angle: finalAngle,
      spunAt: Date.now(),
    };

    lastSpunRef.current = outcome.spunAt;
    if (onSpinComplete) onSpinComplete(outcome);
    animateTo(outcome);

    if (seg.type === 'bonus_points' && onAwardBonus) {
      setTimeout(() => onAwardBonus(targetPlayer.id, 20), animationsEnabled ? 3600 : 120);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 px-4 pb-12 pt-4">
      <div className="flex w-full items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-slate-200 hover:bg-white/10"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.back}</span>
        </button>
        <h2 className="font-display text-xl font-bold text-white">{t.wheelTitle}</h2>
        <div className="w-16" />
      </div>

      <div className="relative flex flex-col items-center">
        {/* Top pointer */}
        <div
          className="z-20 -mb-4 h-0 w-0 border-l-[14px] border-r-[14px] border-t-[26px] border-l-transparent border-r-transparent border-t-amber-300 drop-shadow-[0_4px_10px_rgba(251,191,36,0.75)]"
          aria-hidden="true"
        />

        <div className="relative rounded-full p-2.5 shadow-[0_0_65px_-10px_rgba(168,85,247,0.55)] ring-2 ring-purple-400/40 bg-[#0b0618]">
          <svg
            viewBox="0 0 320 320"
            className="h-[296px] w-[296px] sm:h-[348px] sm:w-[348px]"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: animationsEnabled
                ? 'transform 3.55s cubic-bezier(0.14, 0.85, 0.16, 1)'
                : 'none',
            }}
            role="img"
            aria-label={t.wheelTitle}
          >
            {paths.map(({ seg, d, tx, ty, textRotate }) => (
              <g key={seg.type}>
                <path d={d} fill={seg.color} stroke="#0a0514" strokeWidth="2.5" />
                <text
                  x={tx}
                  y={ty}
                  fill="#ffffff"
                  fontSize="11.5"
                  fontWeight="700"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  transform={`rotate(${textRotate}, ${tx}, ${ty})`}
                >
                  {lang === 'sk' ? seg.shortSk : seg.shortEn}
                </text>
              </g>
            ))}
            <circle cx="160" cy="160" r="34" fill="#090514" stroke="#f8fafc" strokeWidth="5" />
            <circle cx="160" cy="160" r="12" fill="#e879f9" />
          </svg>
        </div>
      </div>

      {/* Outcome Card */}
      {result && (
        <div
          className="glass-panel-strong animate-fade-in-up w-full rounded-3xl p-5 text-center"
          style={{ borderColor: `${result.color}66` }}
        >
          <p className="text-xs font-semibold tracking-wider text-slate-400">
            {lang === 'sk' ? 'Výsledok kolesa' : 'Wheel Result'}
          </p>
          <h3 className="font-display mt-1 text-2xl font-extrabold" style={{ color: result.color }}>
            {lang === 'sk' ? result.labelSk : result.labelEn}
          </h3>
          <p className="mt-2 text-sm text-slate-200">
            {lang === 'sk' ? result.resultDetailSk : result.resultDetailEn}
          </p>
          {result.type === 'secret_mission' && onTriggerSecret && result.targetPlayerId && (
            <button
              type="button"
              onClick={() => {
                const p = players.find((pl) => pl.id === result.targetPlayerId);
                if (p) onTriggerSecret(p);
              }}
              className="mt-4 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-purple-400/40 bg-purple-500/20 px-4 py-2 text-sm font-semibold text-purple-100 hover:bg-purple-500/30"
            >
              <Sparkles className="h-4 w-4" />
              <span>{t.sendSecret}</span>
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        disabled={spinning || (isMultiplayer && !isHost)}
        onClick={handleSpin}
        className="btn-neon min-h-[54px] w-full max-w-xs rounded-2xl px-6 py-3.5 text-base font-extrabold text-white disabled:opacity-50"
      >
        {spinning
          ? t.spinning
          : isMultiplayer && !isHost
            ? t.waitingForHost
            : t.spinWheel}
      </button>
    </div>
  );
};
