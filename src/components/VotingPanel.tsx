import React, { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { ArrowLeft, Check, EyeOff, Timer, Trophy, Users } from 'lucide-react';
import { ActiveVoteState, Language, Player } from '../types/game';
import { getT } from '../i18n/translations';
import { VoteRecord } from '../services/multiplayer';
import { soundFX, triggerHaptic } from '../services/audio';

interface VotingPanelProps {
  lang: Language;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  isMultiplayer: boolean;
  voteState: ActiveVoteState | null;
  votes: VoteRecord[];
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  animationsEnabled: boolean;
  onStartVote?: (mode: 'player' | 'options', questionSk: string, questionEn: string, anonymous: boolean) => void;
  onCastVote: (targetId: string) => Promise<void> | void;
  onRevealNow?: () => void;
  onBack: () => void;
}

export const VotingPanel: React.FC<VotingPanelProps> = ({
  lang,
  players,
  currentPlayerId,
  isHost,
  isMultiplayer,
  voteState,
  votes,
  soundEnabled,
  vibrationEnabled,
  animationsEnabled,
  onStartVote,
  onCastVote,
  onRevealNow,
  onBack,
}) => {
  const t = getT(lang);
  const [selectedLocal, setSelectedLocal] = useState<string>('');
  const [localVotes, setLocalVotes] = useState<Record<string, number>>({});
  const [localStepIdx, setLocalStepIdx] = useState(0);
  const [localRevealed, setLocalRevealed] = useState(false);
  const [customQSk, setCustomQSk] = useState('');
  const [customQEn, setCustomQEn] = useState('');
  const [anonToggle, setAnonToggle] = useState(voteState?.anonymous ?? false);
  const [secondsLeft, setSecondsLeft] = useState(25);
  const [submitting, setSubmitting] = useState(false);

  const myRemoteVote = useMemo(
    () => votes.find((v) => v.voterId === currentPlayerId)?.targetId ?? '',
    [votes, currentPlayerId]
  );

  // Countdown timer
  useEffect(() => {
    if (!voteState || voteState.status !== 'open') return;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((voteState.endsAt - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem === 0 && isHost && isMultiplayer && onRevealNow) {
        onRevealNow();
      }
    };
    tick();
    const id = setInterval(tick, 400);
    return () => clearInterval(id);
  }, [voteState, isHost, isMultiplayer, onRevealNow]);

  // Reset local voting state when session changes
  useEffect(() => {
    setSelectedLocal('');
    setLocalVotes({});
    setLocalStepIdx(0);
    setLocalRevealed(false);
  }, [voteState?.sessionId]);

  const isRevealed = isMultiplayer ? voteState?.status === 'revealed' : localRevealed;

  useEffect(() => {
    if (isRevealed) {
      soundFX.voteReveal(soundEnabled);
      triggerHaptic(vibrationEnabled, [25, 30, 50]);
      if (animationsEnabled) {
        confetti({
          particleCount: 45,
          spread: 60,
          origin: { y: 0.65 },
          colors: ['#a855f7', '#ec4899', '#38bdf8', '#22c55e'],
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRevealed]);

  const candidates = useMemo(() => {
    if (!voteState) return [];
    if (voteState.mode === 'options' && voteState.options?.length) {
      return voteState.options.map((o) => ({
        id: o.id,
        label: lang === 'sk' ? o.labelSk : o.labelEn,
        avatar: o.id === 'A' ? 'A' : 'B',
        color: o.id === 'A' ? '#a855f7' : '#38bdf8',
      }));
    }
    return players.map((p) => ({
      id: p.id,
      label: p.name,
      avatar: p.avatar,
      color: p.color,
    }));
  }, [voteState, players, lang]);

  const tally = useMemo(() => {
    const counts: Record<string, number> = {};
    candidates.forEach((c) => {
      counts[c.id] = 0;
    });
    if (isMultiplayer) {
      votes.forEach((v) => {
        counts[v.targetId] = (counts[v.targetId] ?? 0) + 1;
      });
    } else {
      Object.entries(localVotes).forEach(([k, v]) => {
        counts[k] = v;
      });
    }
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    const maxCount = Math.max(0, ...Object.values(counts));
    const winners = maxCount > 0 ? candidates.filter((c) => counts[c.id] === maxCount) : [];
    return { counts, total, maxCount, winners };
  }, [candidates, votes, localVotes, isMultiplayer]);

  const handleCast = async (targetId: string) => {
    if (isMultiplayer) {
      if (myRemoteVote || submitting || !voteState || voteState.status !== 'open') return;
      setSubmitting(true);
      try {
        await onCastVote(targetId);
        soundFX.pop(soundEnabled);
        triggerHaptic(vibrationEnabled, 18);
      } finally {
        setSubmitting(false);
      }
    } else {
      // Pass-the-phone single-device secret voting
      setLocalVotes((prev) => ({ ...prev, [targetId]: (prev[targetId] ?? 0) + 1 }));
      soundFX.pop(soundEnabled);
      triggerHaptic(vibrationEnabled, 18);
      if (localStepIdx + 1 >= players.length) {
        setLocalRevealed(true);
      } else {
        setLocalStepIdx((s) => s + 1);
      }
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pb-12 pt-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-slate-200 hover:bg-white/10"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.back}</span>
        </button>
        <h2 className="font-display text-xl font-bold text-white">{t.votingTitle}</h2>
        <div className="w-16" />
      </div>

      {/* Host quick vote creator if idle */}
      {(!voteState || voteState.status === 'idle') && isHost && onStartVote && (
        <div className="glass-panel-strong rounded-3xl p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-white">
            {lang === 'sk' ? 'Spustiť nové hlasovanie' : 'Start a Live Poll'}
          </h3>
          <input
            type="text"
            value={customQSk}
            onChange={(e) => setCustomQSk(e.target.value)}
            placeholder={lang === 'sk' ? 'Otázka (napr. Kto najskôr zaspí?)' : 'Slovak question (optional)'}
            className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-sm text-white placeholder-slate-400 focus:border-fuchsia-400 focus:outline-none"
          />
          <input
            type="text"
            value={customQEn}
            onChange={(e) => setCustomQEn(e.target.value)}
            placeholder={lang === 'sk' ? 'Otázka v angličtine (voliteľné)' : 'Question (e.g. Who falls asleep first?)'}
            className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-sm text-white placeholder-slate-400 focus:border-fuchsia-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setAnonToggle((v) => !v)}
            className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border px-4 text-sm font-medium transition ${
              anonToggle
                ? 'border-purple-400/50 bg-purple-500/20 text-purple-100'
                : 'border-white/10 bg-white/5 text-slate-300'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <EyeOff className="h-4 w-4" />
              {t.anonymousVoting}
            </span>
            <span className="text-xs font-bold">{anonToggle ? 'ON' : 'OFF'}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onStartVote(
                'player',
                customQSk.trim() || 'Kto by sa najskôr stratil na vlastnej párty?',
                customQEn.trim() || 'Who is most likely to get lost at their own party?',
                anonToggle
              )
            }
            className="btn-neon min-h-[50px] w-full rounded-2xl text-sm font-extrabold text-white"
          >
            {lang === 'sk' ? 'Otvoriť hlasovanie' : 'Open Voting'}
          </button>
        </div>
      )}

      {voteState && voteState.status !== 'idle' && (
        <div className="glass-panel-strong rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 text-sky-400" />
              <span className="tabular-nums font-semibold">
                {isMultiplayer
                  ? `${votes.length}/${players.length}`
                  : isRevealed
                    ? `${players.length}/${players.length}`
                    : `${localStepIdx + 1}/${players.length}`}
              </span>
            </span>
            {voteState.anonymous && (
              <span className="inline-flex items-center gap-1 text-purple-300">
                <EyeOff className="h-3.5 w-3.5" />
                {t.anonymousVoting}
              </span>
            )}
            {!isRevealed && isMultiplayer && (
              <span className="inline-flex items-center gap-1 font-mono tabular-nums font-bold text-amber-300">
                <Timer className="h-4 w-4" />
                {secondsLeft}s
              </span>
            )}
          </div>

          <h3 className="font-display text-center text-2xl font-extrabold leading-snug text-white">
            {lang === 'sk' ? voteState.questionSk : voteState.questionEn}
          </h3>

          {!isMultiplayer && !isRevealed && players[localStepIdx] && (
            <div className="rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/10 py-2.5 text-center text-sm font-semibold text-fuchsia-100">
              {t.passPhoneTitle} <span className="text-white">{players[localStepIdx].name}</span>
            </div>
          )}

          {/* Voting Buttons or Revealed Results */}
          {!isRevealed ? (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {candidates.map((c) => {
                const chosen = isMultiplayer ? myRemoteVote === c.id : selectedLocal === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={submitting || (isMultiplayer && !!myRemoteVote)}
                    onClick={() => handleCast(c.id)}
                    className={`flex min-h-[58px] items-center gap-3 rounded-2xl border px-4 py-3 text-left transition active:scale-[0.98] ${
                      chosen
                        ? 'border-emerald-400/70 bg-emerald-500/20 text-white'
                        : 'border-white/12 bg-white/[0.04] text-slate-100 hover:border-purple-400/50 hover:bg-purple-500/15'
                    } disabled:opacity-75`}
                  >
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg font-bold text-white"
                      style={{ backgroundColor: `${c.color}33`, border: `1px solid ${c.color}77` }}
                    >
                      {c.avatar}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-semibold">{c.label}</span>
                    {chosen && <Check className="h-5 w-5 shrink-0 text-emerald-300" />}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              {tally.winners.length > 1 && (
                <p className="text-center text-sm font-bold text-amber-300">{t.tieResult}</p>
              )}
              {candidates
                .map((c) => ({
                  ...c,
                  count: tally.counts[c.id] ?? 0,
                  pct: tally.total > 0 ? Math.round(((tally.counts[c.id] ?? 0) / tally.total) * 100) : 0,
                }))
                .sort((a, b) => b.count - a.count)
                .map((c) => {
                  const isWin = tally.maxCount > 0 && c.count === tally.maxCount;
                  const voters = !voteState.anonymous && isMultiplayer
                    ? votes
                        .filter((v) => v.targetId === c.id)
                        .map((v) => players.find((p) => p.id === v.voterId)?.name)
                        .filter(Boolean)
                    : [];
                  return (
                    <div
                      key={c.id}
                      className={`rounded-2xl border p-3.5 ${
                        isWin
                          ? 'border-amber-400/60 bg-amber-500/10'
                          : 'border-white/10 bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="text-lg">{c.avatar}</span>
                          <span className="truncate font-bold text-white">{c.label}</span>
                          {isWin && <Trophy className="h-4 w-4 shrink-0 text-amber-300" />}
                        </div>
                        <span className="shrink-0 font-mono text-sm tabular-nums font-bold text-slate-200">
                          {c.pct}% ({c.count} {t.votesCount})
                        </span>
                      </div>
                      <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full transition-all duration-700 ease-out"
                          style={{ width: `${c.pct}%`, backgroundColor: isWin ? '#fbbf24' : c.color }}
                        />
                      </div>
                      {voters.length > 0 && (
                        <p className="mt-1.5 text-xs text-slate-400">{voters.join(', ')}</p>
                      )}
                    </div>
                  );
                })}
            </div>
          )}

          {isMultiplayer && !isRevealed && myRemoteVote && (
            <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-center text-sm font-medium text-emerald-200">
              {t.voteSubmitted} · {t.waitingVotes}
            </div>
          )}

          {isMultiplayer && isHost && !isRevealed && onRevealNow && (
            <button
              type="button"
              onClick={onRevealNow}
              className="btn-neon min-h-[48px] w-full rounded-xl text-sm font-bold text-white"
            >
              {t.revealResults}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
