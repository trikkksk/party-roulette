import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Droplets,
  EyeOff,
  Flame,
  Gamepad2,
  Gavel,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCw,
  SkipForward,
  Timer,
  Trophy,
  Vote,
  X,
} from 'lucide-react';
import {
  DrinkMode,
  EmojiReaction,
  GameCard,
  Language,
  Player,
} from '../types/game';
import { getT } from '../i18n/translations';
import { CATEGORY_MAP, INTENSITY_META } from '../data/categories';
import { formatCardText } from '../data/cards';
import { REACTION_EMOJIS } from '../data/avatars';
import { CategoryIcon } from './CategoryIcon';

const CARD_BACK_IMG = '/src/assets/images/party_card_back_1798669311659.jpg';

interface GameStageProps {
  lang: Language;
  isMultiplayer: boolean;
  isHost: boolean;
  roomCode?: string;
  round: number;
  maxRounds: number;
  paused: boolean;
  card: GameCard | null;
  cardFlipped: boolean;
  cardTimerSeconds: number;
  activePlayer: Player | null;
  secondaryPlayerId?: string;
  players: Player[];
  drinkMode: DrinkMode;
  activeRule: { sk: string; en: string; roundsLeft: number } | null;
  skipRequestsCount: number;
  alreadyRequestedSkip: boolean;
  reactions: EmojiReaction[];
  scoringEnabled: boolean;
  onFlip: () => void;
  onComplete: () => void;
  onSkip: () => void;
  onNext: () => void;
  onRequestSkip: () => void;
  onPauseToggle: () => void;
  onOpenWheel: () => void;
  onOpenVoting: () => void;
  onOpenSecret: () => void;
  onOpenMiniGames: () => void;
  onOpenLeaderboard: () => void;
  onEndGame: () => void;
  onSendReaction: (emoji: string) => void;
  onSwitchLang: () => void;
}

export const GameStage: React.FC<GameStageProps> = ({
  lang,
  isMultiplayer,
  isHost,
  roomCode,
  round,
  maxRounds,
  paused,
  card,
  cardFlipped,
  cardTimerSeconds,
  activePlayer,
  secondaryPlayerId,
  players,
  drinkMode,
  activeRule,
  skipRequestsCount,
  alreadyRequestedSkip,
  reactions,
  scoringEnabled,
  onFlip,
  onComplete,
  onSkip,
  onNext,
  onRequestSkip,
  onPauseToggle,
  onOpenWheel,
  onOpenVoting,
  onOpenSecret,
  onOpenMiniGames,
  onOpenLeaderboard,
  onEndGame,
  onSendReaction,
  onSwitchLang,
}) => {
  const t = getT(lang);
  const [timerLeft, setTimerLeft] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [isFS, setIsFS] = useState(false);
  const [todChoice, setTodChoice] = useState<'truth' | 'dare' | null>(null);

  useEffect(() => {
    setTimerLeft(cardTimerSeconds || card?.timerSeconds || 0);
    setTimerRunning(false);
    setTodChoice(null);
  }, [card?.id, cardTimerSeconds]);

  useEffect(() => {
    if (!timerRunning || timerLeft <= 0) {
      if (timerLeft <= 0) setTimerRunning(false);
      return;
    }
    const id = setTimeout(() => setTimerLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [timerRunning, timerLeft]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().then(() => setIsFS(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFS(false)).catch(() => {});
    }
  };

  const catMeta = card ? CATEGORY_MAP[card.category] ?? CATEGORY_MAP.classic : CATEGORY_MAP.classic;
  const formattedText = card
    ? formatCardText(card, lang, players, activePlayer?.id, secondaryPlayerId, drinkMode)
    : '';

  // Split Truth or Dare nicely if pipe-separated
  const isTod = card?.category === 'truth_or_dare' && formattedText.includes('|');
  const [truthPart, darePart] = isTod ? formattedText.split('|').map((s) => s.trim()) : ['', ''];

  const canControl = !isMultiplayer || isHost;
  const freshReactions = reactions.filter((r) => Date.now() - r.sentAt < 2800);

  return (
    <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-4xl flex-col px-3.5 pb-safe pt-safe sm:px-6">
      {/* Floating live emoji bursts */}
      <div className="pointer-events-none fixed inset-x-0 bottom-28 z-40 flex justify-around overflow-hidden h-64" aria-hidden="true">
        {freshReactions.map((r) => (
          <div
            key={`${r.playerId}_${r.sentAt}`}
            className="animate-emoji-rise flex flex-col items-center"
            style={{ ['--emoji-drift' as string]: `${((r.sentAt % 40) - 20)}px` }}
          >
            <span className="text-4xl drop-shadow-lg">{r.emoji}</span>
            <span className="text-[11px] font-bold text-white/90 bg-black/50 rounded px-1.5">{r.playerName}</span>
          </div>
        ))}
      </div>

      {/* Compact Top Bar */}
      <div className="flex items-center justify-between gap-2 pb-3">
        <div className="flex min-w-0 items-center gap-2 text-xs text-slate-300">
          <span className="font-mono font-bold tabular-nums text-white">
            {t.round} {round}/{maxRounds}
          </span>
          {roomCode && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-purple-300">#{roomCode}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onSwitchLang}
            className="min-h-[38px] rounded-xl border border-white/12 bg-white/5 px-2.5 text-xs font-bold uppercase text-slate-100 hover:bg-white/10"
          >
            {lang}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-white/12 bg-white/5 text-slate-200 hover:bg-white/10"
            aria-label={isFS ? t.exitFullscreen : t.fullscreen}
          >
            {isFS ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          {scoringEnabled && (
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-white/12 bg-white/5 text-amber-300 hover:bg-white/10"
              aria-label={t.leaderboard}
            >
              <Trophy className="h-4 w-4" />
            </button>
          )}
          {canControl && (
            <button
              type="button"
              onClick={onPauseToggle}
              className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-white/12 bg-white/5 text-slate-200 hover:bg-white/10"
              aria-label={paused ? t.resume : t.pause}
            >
              {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={onEndGame}
            className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
            aria-label={t.endGame}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Active Temporary Rule Banner */}
      {activeRule && activeRule.roundsLeft > 0 && (
        <div className="mb-3 flex items-center gap-2.5 rounded-2xl border border-teal-400/35 bg-teal-500/12 px-3.5 py-2.5 text-xs text-teal-100">
          <Gavel className="h-4 w-4 shrink-0 text-teal-300" />
          <p className="min-w-0 flex-1 font-medium leading-snug">
            {lang === 'sk' ? activeRule.sk : activeRule.en}
          </p>
          <span className="shrink-0 font-mono tabular-nums font-bold text-teal-300">
            {activeRule.roundsLeft}
          </span>
        </div>
      )}

      {/* Active Player Spotlight */}
      {activePlayer && (
        <div className="mb-3 flex items-center justify-center gap-2.5 text-center">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-xl text-lg"
            style={{ backgroundColor: `${activePlayer.color}30`, border: `1px solid ${activePlayer.color}88` }}
          >
            {activePlayer.avatar}
          </span>
          <span className="font-display text-lg font-extrabold text-white">{activePlayer.name}</span>
          {scoringEnabled && (
            <span className="font-mono text-xs tabular-nums text-amber-300">
              {activePlayer.score} {t.points}
            </span>
          )}
        </div>
      )}

      {/* Center 3D Flippable Game Card */}
      <div className="flex flex-1 flex-col items-center justify-center py-2">
        <div className="card-scene w-full max-w-md aspect-[3/4] max-h-[54dvh]">
          <div
            onClick={() => {
              if (!cardFlipped && canControl) onFlip();
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !cardFlipped && canControl) onFlip();
            }}
            className={`card-inner cursor-pointer ${cardFlipped ? 'is-flipped' : ''}`}
          >
            {/* Card Back (Generated Art Deco Texture) */}
            <div className="card-face card-face-back overflow-hidden rounded-[28px] border border-fuchsia-400/35 bg-[#120826] shadow-[0_24px_70px_-20px_rgba(168,85,247,0.55)]">
              <img
                src={CARD_BACK_IMG}
                alt=""
                referrerPolicy="no-referrer"
                className="h-full w-full scale-[1.07] object-cover opacity-85"
                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-t from-[#07040f]/85 via-[#07040f]/25 to-[#07040f]/65 p-6 text-center">
                <div className="rounded-2xl border border-white/15 bg-black/55 px-5 py-3 backdrop-blur-md">
                  <p className="font-display text-2xl font-extrabold tracking-tight text-white">
                    {t.appName}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-fuchsia-200">
                    {canControl ? t.tapToReveal : t.waitingForHost}
                  </p>
                </div>
              </div>
            </div>

            {/* Card Front */}
            <div
              className={`card-face card-face-front flex flex-col justify-between overflow-hidden rounded-[28px] border bg-gradient-to-br p-6 sm:p-7 shadow-[0_24px_70px_-20px_rgba(236,72,153,0.45)] backdrop-blur-xl ${catMeta.gradient}`}
              style={{
                borderColor: `${catMeta.accent}88`,
                backgroundColor: '#110922',
              }}
            >
              {/* Category Header */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold tracking-wide" style={{ color: catMeta.accent }}>
                  <CategoryIcon name={catMeta.icon} className="h-4 w-4" />
                  <span>{lang === 'sk' ? catMeta.nameSk : catMeta.nameEn}</span>
                </div>
                {card && (
                  <span className="text-xs font-semibold text-slate-400">
                    {lang === 'sk' ? INTENSITY_META[card.intensity].nameSk : INTENSITY_META[card.intensity].nameEn}
                  </span>
                )}
              </div>

              {/* Card Body */}
              <div className="my-auto flex flex-col items-center gap-4 py-4 text-center">
                {card?.waterBreak && (
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/20 text-cyan-300">
                    <Droplets className="h-6 w-6" />
                  </div>
                )}

                {isTod && !todChoice ? (
                  <div className="w-full space-y-3">
                    <p className="font-display text-2xl font-extrabold text-white">
                      {lang === 'sk' ? 'Vyber si svoj osud!' : 'Pick your fate!'}
                    </p>
                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setTodChoice('truth'); }}
                        className="min-h-[54px] rounded-2xl border border-sky-400/50 bg-sky-500/20 font-display text-base font-extrabold text-sky-100 hover:bg-sky-500/30"
                      >
                        {t.chooseTruth}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setTodChoice('dare'); }}
                        className="min-h-[54px] rounded-2xl border border-rose-400/50 bg-rose-500/20 font-display text-base font-extrabold text-rose-100 hover:bg-rose-500/30"
                      >
                        {t.chooseDare}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="font-display text-[1.4rem] font-extrabold leading-snug text-white sm:text-[1.7rem]">
                    {isTod ? (todChoice === 'truth' ? truthPart : darePart) : formattedText}
                  </p>
                )}

                {/* Built-in Card Timer */}
                {(cardTimerSeconds || card?.timerSeconds || 0) > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (timerLeft === 0) setTimerLeft(cardTimerSeconds || card?.timerSeconds || 15);
                      setTimerRunning((r) => !r);
                    }}
                    className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 font-mono text-sm tabular-nums font-bold ${
                      timerRunning
                        ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                        : 'border-white/15 bg-white/10 text-white'
                    }`}
                  >
                    <Timer className="h-4 w-4" />
                    <span>{timerLeft}s {timerRunning ? '⏸' : '▶'}</span>
                  </button>
                )}

                {card?.isDrinking && drinkMode !== 'alcohol_free' && (
                  <p className="text-[11px] font-medium text-slate-400">
                    {t.alcoholFreeNote}
                  </p>
                )}

                {/* Contextual Launch Buttons for interactive cards */}
                {card?.type === 'vote' || card?.type === 'choice' ? (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onOpenVoting(); }}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-sky-400/50 bg-sky-500/20 px-5 text-xs font-bold text-sky-100 hover:bg-sky-500/30"
                  >
                    <Vote className="h-4 w-4" />
                    <span>{t.votingTitle}</span>
                  </button>
                ) : card?.type === 'minigame' ? (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onOpenMiniGames(); }}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-blue-400/50 bg-blue-500/20 px-5 text-xs font-bold text-blue-100 hover:bg-blue-500/30"
                  >
                    <Gamepad2 className="h-4 w-4" />
                    <span>{t.miniGamesTitle}</span>
                  </button>
                ) : card?.type === 'secret' ? (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onOpenSecret(); }}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-purple-400/50 bg-purple-500/20 px-5 text-xs font-bold text-purple-100 hover:bg-purple-500/30"
                  >
                    <EyeOff className="h-4 w-4" />
                    <span>{t.secretTitle}</span>
                  </button>
                ) : null}
              </div>

              {/* Subtle Bottom Hint */}
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  {card?.isCustom ? (lang === 'sk' ? 'Vlastná karta' : 'Custom card') : card?.id.toUpperCase()}
                </span>
                {skipRequestsCount > 0 && (
                  <span className="text-amber-300">
                    {skipRequestsCount} {lang === 'sk' ? 'žiadosť o preskok' : 'skip req'}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Primary Action Controls (Natural Thumb Zone) */}
      <div className="space-y-2.5 pt-2">
        {!cardFlipped ? (
          canControl ? (
            <button
              type="button"
              onClick={onFlip}
              className="btn-neon min-h-[54px] w-full rounded-2xl text-base font-extrabold text-white"
            >
              {t.tapCardFlip}
            </button>
          ) : (
            <div className="glass-panel rounded-2xl py-3.5 text-center text-sm font-semibold text-slate-300">
              {t.waitingForHost}
            </div>
          )
        ) : canControl ? (
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onSkip}
              className="inline-flex min-h-[52px] items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/5 px-2 text-xs font-bold text-slate-200 hover:bg-white/10 active:scale-95 sm:text-sm"
            >
              <SkipForward className="h-4 w-4 shrink-0" />
              <span className="truncate">{t.skipBtn}</span>
            </button>
            <button
              type="button"
              onClick={onComplete}
              className="inline-flex min-h-[52px] items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-2 text-xs font-extrabold text-white hover:bg-emerald-500 active:scale-95 sm:text-sm"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span className="truncate">{t.completedBtn}</span>
            </button>
            <button
              type="button"
              onClick={onNext}
              className="btn-neon inline-flex min-h-[52px] items-center justify-center gap-1.5 rounded-2xl px-2 text-xs font-extrabold text-white sm:text-sm"
            >
              <Flame className="h-4 w-4 shrink-0" />
              <span className="truncate">{t.nextCardBtn}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={alreadyRequestedSkip}
            onClick={onRequestSkip}
            className="min-h-[50px] w-full rounded-2xl border border-amber-400/35 bg-amber-500/15 text-sm font-bold text-amber-100 disabled:opacity-60"
          >
            {alreadyRequestedSkip ? t.skipRequested : t.requestSkip}
          </button>
        )}

        {/* Quick Feature Bar */}
        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={onOpenWheel}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border border-white/10 bg-white/[0.04] text-[11px] font-semibold text-purple-200 hover:bg-white/10"
          >
            <RotateCw className="h-4 w-4" />
            <span>{t.wheelBtn}</span>
          </button>
          <button
            type="button"
            onClick={onOpenVoting}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border border-white/10 bg-white/[0.04] text-[11px] font-semibold text-sky-200 hover:bg-white/10"
          >
            <Vote className="h-4 w-4" />
            <span>{t.voteBtn}</span>
          </button>
          <button
            type="button"
            onClick={onOpenSecret}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border border-white/10 bg-white/[0.04] text-[11px] font-semibold text-fuchsia-200 hover:bg-white/10"
          >
            <EyeOff className="h-4 w-4" />
            <span>{t.secretBtn}</span>
          </button>
          <button
            type="button"
            onClick={onOpenMiniGames}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border border-white/10 bg-white/[0.04] text-[11px] font-semibold text-emerald-200 hover:bg-white/10"
          >
            <Gamepad2 className="h-4 w-4" />
            <span>{t.miniGamesBtn}</span>
          </button>
        </div>

        {/* Live Emoji Reactions Bar */}
        <div className="flex items-center justify-between gap-1 rounded-2xl border border-white/10 bg-white/[0.03] px-2 py-1.5">
          {REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onSendReaction(emoji)}
              className="flex h-10 flex-1 items-center justify-center rounded-xl text-xl transition hover:bg-white/10 active:scale-125"
              aria-label={`React ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>

      {/* Pause Overlay */}
      {paused && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6 backdrop-blur-md">
          <div className="glass-panel-strong w-full max-w-sm rounded-3xl p-7 text-center">
            <h3 className="font-display text-2xl font-extrabold text-white">{t.pausedTitle}</h3>
            <p className="mt-2 text-sm text-slate-300">{t.pausedDesc}</p>
            <div className="mt-6 flex flex-col gap-2.5">
              {canControl && (
                <button
                  type="button"
                  onClick={onPauseToggle}
                  className="btn-neon min-h-[50px] rounded-xl text-sm font-extrabold text-white"
                >
                  {t.resume}
                </button>
              )}
              <button
                type="button"
                onClick={onEndGame}
                className="min-h-[48px] rounded-xl border border-rose-400/35 bg-rose-500/15 text-sm font-bold text-rose-200"
              >
                {t.endGame}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
