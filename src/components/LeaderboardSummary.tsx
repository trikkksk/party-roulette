import React from 'react';
import { ArrowLeft, Award, Crown, Flame, Gamepad2, Lock, RotateCcw, Trophy } from 'lucide-react';
import { Language, Player } from '../types/game';
import { getT } from '../i18n/translations';

interface LeaderboardProps {
  lang: Language;
  players: Player[];
  isSummary?: boolean;
  durationSec?: number;
  cardsPlayed?: number;
  onPlayAgain?: () => void;
  onBack: () => void;
}

export const LeaderboardSummary: React.FC<LeaderboardProps> = ({
  lang,
  players,
  isSummary = false,
  durationSec = 0,
  cardsPlayed = 0,
  onPlayAgain,
  onBack,
}) => {
  const t = getT(lang);
  const ranked = [...players].sort((a, b) => b.score - a.score || b.completedChallenges - a.completedChallenges);
  const champion = ranked[0];
  const daredevil = [...players].sort((a, b) => b.completedChallenges - a.completedChallenges)[0];
  const miniChamp = [...players].sort((a, b) => b.miniGameWins - a.miniGameWins)[0];
  const secretAgent = [...players].sort((a, b) => b.secretsCompleted - a.secretsCompleted)[0];

  const mins = Math.floor(durationSec / 60);
  const secs = durationSec % 60;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 pb-16 pt-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-slate-200 hover:bg-white/10"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{isSummary ? t.backHome : t.back}</span>
        </button>
        <h2 className="font-display text-xl font-bold text-white">
          {isSummary ? t.summaryTitle : t.leaderboard}
        </h2>
        <div className="w-16" />
      </div>

      {isSummary && (
        <div className="grid grid-cols-2 gap-3">
          <div className="glass-panel rounded-2xl p-4 text-center">
            <p className="text-xs text-slate-400">{t.gameDuration}</p>
            <p className="font-mono mt-1 text-2xl tabular-nums font-extrabold text-sky-300">
              {mins}:{String(secs).padStart(2, '0')}
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-4 text-center">
            <p className="text-xs text-slate-400">{t.cardsPlayed}</p>
            <p className="font-mono mt-1 text-2xl tabular-nums font-extrabold text-fuchsia-300">
              {cardsPlayed}
            </p>
          </div>
        </div>
      )}

      {/* Ranked Podium List */}
      <div className="glass-panel-strong rounded-3xl p-5 space-y-2.5">
        {ranked.map((p, idx) => (
          <div
            key={p.id}
            className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 ${
              idx === 0
                ? 'border-amber-400/50 bg-amber-500/12'
                : 'border-white/10 bg-white/[0.03]'
            }`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="w-6 text-center font-mono text-sm tabular-nums font-extrabold text-slate-400">
                {idx === 0 ? <Crown className="mx-auto h-5 w-5 text-amber-300" /> : `#${idx + 1}`}
              </span>
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl"
                style={{ backgroundColor: `${p.color}30`, border: `1px solid ${p.color}66` }}
              >
                {p.avatar}
              </span>
              <div className="min-w-0">
                <p className="truncate font-bold text-white">{p.name}</p>
                <p className="text-xs text-slate-400 tabular-nums">
                  {p.completedChallenges} {t.challenges} · {p.miniGameWins} {t.miniGameWins} · {p.secretsCompleted} {t.secrets}
                </p>
              </div>
            </div>
            <span className="shrink-0 font-mono text-lg tabular-nums font-extrabold text-white">
              {p.score} <span className="text-xs font-medium text-slate-400">{t.points}</span>
            </span>
          </div>
        ))}
      </div>

      {/* Funny Player Awards */}
      {isSummary && players.length > 0 && (
        <div className="space-y-3">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-white">
            <Award className="h-5 w-5 text-fuchsia-400" />
            <span>{t.awardsTitle}</span>
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              { title: t.awardChampion, p: champion, icon: <Trophy className="h-5 w-5 text-amber-300" /> },
              { title: t.awardDaredevil, p: daredevil, icon: <Flame className="h-5 w-5 text-rose-400" /> },
              { title: t.awardMiniGame, p: miniChamp, icon: <Gamepad2 className="h-5 w-5 text-sky-400" /> },
              { title: t.awardSecret, p: secretAgent, icon: <Lock className="h-5 w-5 text-purple-400" /> },
            ].map((aw) =>
              aw.p ? (
                <div key={aw.title} className="glass-panel flex items-center gap-3 rounded-2xl p-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/5">
                    {aw.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-400">{aw.title}</p>
                    <p className="truncate font-display text-base font-bold text-white">
                      {aw.p.avatar} {aw.p.name}
                    </p>
                  </div>
                </div>
              ) : null
            )}
          </div>
        </div>
      )}

      {isSummary && onPlayAgain && (
        <button
          type="button"
          onClick={onPlayAgain}
          className="btn-neon inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base font-extrabold text-white"
        >
          <RotateCcw className="h-5 w-5" />
          <span>{t.playAgain}</span>
        </button>
      )}
    </div>
  );
};
