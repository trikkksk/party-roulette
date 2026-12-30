import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, EyeOff, Lock, Send, XCircle } from 'lucide-react';
import { ActiveMissionMeta, Language, Player, SecretMissionDoc } from '../types/game';
import { getT } from '../i18n/translations';
import { SECRET_CARDS } from '../data/cards/part3';

interface SecretMissionPanelProps {
  lang: Language;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  isMultiplayer: boolean;
  activeMission?: ActiveMissionMeta | null;
  myMissions: SecretMissionDoc[];
  localMission: { target: Player; textSk: string; textEn: string; status: 'active' | 'completed' | 'cancelled' } | null;
  onSendMission: (target: Player, textSk: string, textEn: string) => Promise<void> | void;
  onResolveMission: (status: 'completed' | 'cancelled') => Promise<void> | void;
  onBack: () => void;
}

export const SecretMissionPanel: React.FC<SecretMissionPanelProps> = ({
  lang,
  players,
  currentPlayerId,
  isHost,
  isMultiplayer,
  activeMission,
  myMissions,
  localMission,
  onSendMission,
  onResolveMission,
  onBack,
}) => {
  const t = getT(lang);
  const [selectedTargetId, setSelectedTargetId] = useState<string>(players[0]?.id ?? '');
  const [localRevealed, setLocalRevealed] = useState(false);
  const [sending, setSending] = useState(false);

  const myActiveDoc = activeMission
    ? myMissions.find((m) => m.missionId === activeMission.missionId)
    : undefined;

  const isTargetMe = isMultiplayer && activeMission?.targetPlayerId === currentPlayerId;

  const handleDispatch = async (randomTarget = false) => {
    const target = randomTarget
      ? players[Math.floor(Math.random() * players.length)]
      : players.find((p) => p.id === selectedTargetId) ?? players[0];
    if (!target) return;

    const card = SECRET_CARDS[Math.floor(Math.random() * SECRET_CARDS.length)];
    setSending(true);
    setLocalRevealed(false);
    try {
      await onSendMission(target, card.sk, card.en);
    } finally {
      setSending(false);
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
        <h2 className="font-display text-xl font-bold text-white">{t.secretTitle}</h2>
        <div className="w-16" />
      </div>

      {/* Host / Single Device Dispatcher */}
      {(isHost || !isMultiplayer) && (
        <div className="glass-panel rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-purple-200">
            <EyeOff className="h-4 w-4 text-purple-400" />
            <span>{t.sendSecret}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {players.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedTargetId(p.id)}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition ${
                  selectedTargetId === p.id
                    ? 'border-purple-400 bg-purple-500/25 text-white'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <span>{p.avatar}</span>
                <span>{p.name}</span>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={sending}
              onClick={() => handleDispatch(false)}
              className="btn-neon inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold text-white disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>{lang === 'sk' ? 'Poslať vybranému' : 'Send to Selected'}</span>
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={() => handleDispatch(true)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-purple-400/40 bg-purple-500/15 px-4 text-sm font-bold text-purple-100 hover:bg-purple-500/25 disabled:opacity-50"
            >
              <span>{lang === 'sk' ? 'Náhodný hráč' : 'Random Player'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Active mission display */}
      {isMultiplayer ? (
        activeMission ? (
          <div className="glass-panel-strong rounded-3xl p-6 text-center space-y-4">
            {isTargetMe && myActiveDoc ? (
              <>
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-500/20 text-purple-300 ring-1 ring-purple-400/40">
                  <Lock className="h-7 w-7" />
                </div>
                <p className="text-xs font-semibold text-purple-300">{t.secretYourMission}</p>
                <p className="font-display text-2xl font-bold leading-snug text-white">
                  {lang === 'sk' ? myActiveDoc.textSk : myActiveDoc.textEn}
                </p>
                {activeMission.status === 'active' ? (
                  <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => onResolveMission('completed')}
                      className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-500"
                    >
                      <CheckCircle2 className="h-5 w-5" />
                      <span>{t.secretComplete}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveMission('cancelled')}
                      className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-semibold text-slate-300 hover:bg-white/10"
                    >
                      <XCircle className="h-5 w-5" />
                      <span>{t.secretCancel}</span>
                    </button>
                  </div>
                ) : (
                  <p className="text-sm font-bold text-emerald-300">
                    {activeMission.status === 'completed'
                      ? lang === 'sk' ? 'Misia splnená!' : 'Mission completed!'
                      : lang === 'sk' ? 'Misia zrušená' : 'Mission cancelled'}
                  </p>
                )}
              </>
            ) : (
              <>
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-800/80 text-purple-300 ring-1 ring-white/10">
                  <EyeOff className="h-7 w-7" />
                </div>
                <p className="text-sm text-slate-300">
                  {t.secretPublicAlert}{' '}
                  <span className="font-bold text-white">{activeMission.targetPlayerName}</span>
                </p>
                <p className="text-xs text-slate-400">{t.secretHiddenNote}</p>
                {activeMission.status !== 'active' && (
                  <p className="pt-2 text-sm font-bold text-emerald-300">
                    {activeMission.status === 'completed'
                      ? lang === 'sk' ? 'Dokončené! (+25)' : 'Completed! (+25)'
                      : lang === 'sk' ? 'Zrušené' : 'Cancelled'}
                  </p>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="glass-panel rounded-3xl p-8 text-center text-sm text-slate-400">
            {t.noSecretYet}
          </div>
        )
      ) : localMission ? (
        <div className="glass-panel-strong rounded-3xl p-6 text-center space-y-4">
          <p className="text-sm text-slate-300">
            {t.passPhoneTitle} <span className="font-bold text-white">{localMission.target.name}</span>
          </p>
          {!localRevealed ? (
            <button
              type="button"
              onClick={() => setLocalRevealed(true)}
              className="btn-neon min-h-[54px] w-full rounded-2xl text-sm font-extrabold text-white"
            >
              {lang === 'sk' ? 'Len ja sa pozerám — Odhaliť misiu' : 'Only I’m looking — Reveal Mission'}
            </button>
          ) : (
            <>
              <p className="font-display text-2xl font-bold leading-snug text-white">
                {lang === 'sk' ? localMission.textSk : localMission.textEn}
              </p>
              {localMission.status === 'active' ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => onResolveMission('completed')}
                    className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-500"
                  >
                    <CheckCircle2 className="h-5 w-5" />
                    <span>{t.secretComplete}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onResolveMission('cancelled')}
                    className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-semibold text-slate-300 hover:bg-white/10"
                  >
                    <XCircle className="h-5 w-5" />
                    <span>{t.secretCancel}</span>
                  </button>
                </div>
              ) : (
                <p className="text-sm font-bold text-emerald-300">
                  {localMission.status === 'completed'
                    ? lang === 'sk' ? 'Misia splnená (+25)!' : 'Mission completed (+25)!'
                    : lang === 'sk' ? 'Zrušené' : 'Cancelled'}
                </p>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="glass-panel rounded-3xl p-8 text-center text-sm text-slate-400">
          {t.noSecretYet}
        </div>
      )}
    </div>
  );
};
