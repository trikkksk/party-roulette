import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  Lock,
  Play,
  Share2,
  Unlock,
  UserMinus,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Language, MultiplayerRoom, Player } from '../types/game';
import { getT } from '../i18n/translations';
import { CATEGORIES } from '../data/categories';

interface LobbyViewProps {
  lang: Language;
  room: MultiplayerRoom;
  players: Player[];
  myUid: string;
  isHost: boolean;
  onToggleReady: () => void;
  onToggleLock: () => void;
  onKick: (uid: string) => void;
  onTransferHost: (uid: string) => void;
  onStartGame: () => void;
  onOpenCategories: () => void;
  onLeave: () => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  lang,
  room,
  players,
  myUid,
  isHost,
  onToggleReady,
  onToggleLock,
  onKick,
  onTransferHost,
  onStartGame,
  onOpenCategories,
  onLeave,
}) => {
  const t = getT(lang);
  const [copied, setCopied] = useState(false);

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?room=${room.roomCode}`
      : `https://party-roulette.app/?room=${room.roomCode}`;

  const me = players.find((p) => p.id === myUid);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const shareInvite = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'PARTY ROULETTE',
          text:
            lang === 'sk'
              ? `Pridaj sa do mojej párty miestnosti! Kód: ${room.roomCode}`
              : `Join my PARTY ROULETTE room! Code: ${room.roomCode}`,
          url: inviteUrl,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    copyLink();
  };

  const isOnlineRecently = (p: Player) => p.isOnline && Date.now() - p.lastSeenAt < 120_000;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 pb-16 pt-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onLeave}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-slate-200 hover:bg-white/10"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.leaveRoom}</span>
        </button>
        <h2 className="font-display text-xl font-bold text-white">{t.lobbyTitle}</h2>
        {isHost ? (
          <button
            type="button"
            onClick={onToggleLock}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold ${
              room.locked
                ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                : 'border-white/15 bg-white/5 text-slate-200'
            }`}
          >
            {room.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
            <span>{room.locked ? t.unlockRoom : t.lockRoom}</span>
          </button>
        ) : (
          <div className="w-16" />
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Room Code & QR Code */}
        <div className="glass-panel-strong flex flex-col items-center gap-4 rounded-3xl p-6 text-center lg:col-span-5">
          <p className="text-xs font-semibold text-purple-300">{t.roomCode}</p>
          <div className="font-mono text-4xl font-extrabold tracking-[0.2em] text-white tabular-nums sm:text-5xl">
            {room.roomCode}
          </div>

          <div className="rounded-2xl bg-white p-3.5 shadow-[0_0_40px_-10px_rgba(168,85,247,0.55)]">
            <QRCodeSVG value={inviteUrl} size={168} level="M" includeMargin={false} />
          </div>

          <div className="grid w-full grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-slate-100 hover:bg-white/10"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? t.linkCopied : t.copyLink}</span>
            </button>
            <button
              type="button"
              onClick={shareInvite}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 text-xs font-bold text-sky-100 hover:bg-sky-500/25"
            >
              <Share2 className="h-4 w-4" />
              <span>{t.shareInvite}</span>
            </button>
          </div>

          <div className="w-full border-t border-white/10 pt-3 text-left">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">
                {t.categories} ({room.categories.length})
              </span>
              {isHost && (
                <button
                  type="button"
                  onClick={onOpenCategories}
                  className="text-xs font-bold text-fuchsia-300 hover:underline"
                >
                  {t.edit}
                </button>
              )}
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              {room.categories
                .slice(0, 6)
                .map((id) => {
                  const cat = CATEGORIES.find((c) => c.id === id);
                  return cat ? (lang === 'sk' ? cat.nameSk : cat.nameEn) : id;
                })
                .join(' · ')}
              {room.categories.length > 6 ? ` · +${room.categories.length - 6}` : ''}
            </p>
          </div>
        </div>

        {/* Players List */}
        <div className="glass-panel flex flex-col gap-4 rounded-3xl p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-white">
              {t.players}{' '}
              <span className="font-mono text-sm tabular-nums text-slate-400">
                ({players.length}/30)
              </span>
            </h3>
            {room.locked && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300">
                <Lock className="h-3.5 w-3.5" />
                {t.roomLocked}
              </span>
            )}
          </div>

          <div className="grid max-h-[380px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
            {players.map((p) => {
              const online = isOnlineRecently(p);
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl"
                      style={{ backgroundColor: `${p.color}28`, border: `1px solid ${p.color}66` }}
                    >
                      {p.avatar}
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate text-sm font-bold text-white">
                        <span className="truncate">{p.name}</span>
                        {p.isHost && <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" />}
                      </p>
                      <p className="flex items-center gap-1.5 text-xs text-slate-400">
                        {online ? (
                          <Wifi className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <WifiOff className="h-3 w-3 text-slate-500" />
                        )}
                        <span>{online ? t.online : t.offline}</span>
                        <span aria-hidden="true">·</span>
                        <span className={p.isReady || p.isHost ? 'text-emerald-300' : 'text-amber-300'}>
                          {p.isReady || p.isHost ? t.ready : t.notReady}
                        </span>
                      </p>
                    </div>
                  </div>

                  {isHost && p.id !== myUid && (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onTransferHost(p.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-amber-300 hover:bg-amber-500/20"
                        title={t.makeHost}
                        aria-label={t.makeHost}
                      >
                        <Crown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onKick(p.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-rose-300 hover:bg-rose-500/20"
                        title={t.kick}
                        aria-label={t.kick}
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-auto flex flex-col gap-2.5 pt-2 sm:flex-row">
            {!isHost && me && (
              <button
                type="button"
                onClick={onToggleReady}
                className={`min-h-[52px] flex-1 rounded-2xl text-sm font-extrabold transition ${
                  me.isReady
                    ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-100'
                    : 'btn-neon text-white'
                }`}
              >
                {me.isReady ? `${t.ready} ✓` : t.ready}
              </button>
            )}
            {isHost ? (
              <button
                type="button"
                onClick={onStartGame}
                disabled={players.length < 2}
                className="btn-neon inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl text-base font-extrabold text-white disabled:opacity-50"
              >
                <Play className="h-5 w-5" />
                <span>
                  {players.length < 2
                    ? lang === 'sk' ? 'Čaká sa na ďalšieho hráča…' : 'Need 2+ players to start'
                    : t.startGame}
                </span>
              </button>
            ) : (
              <p className="flex flex-1 items-center justify-center text-center text-xs font-medium text-slate-300">
                {t.waitingForHost}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
