import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Plus,
  Shield,
  Trash2,
  Volume2,
  Vibrate,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import {
  DrinkMode,
  GameCard,
  GameSettings,
  IntensityLevel,
  Language,
  PlayableCategoryId,
  Player,
} from '../types/game';
import { getT } from '../i18n/translations';
import { CATEGORIES, INTENSITY_META, PLAYABLE_CATEGORIES } from '../data/categories';
import { AVATARS, createAvatar, createColor } from '../data/avatars';
import { BUILT_IN_CARDS, getCategoryCardCount } from '../data/cards';
import { CategoryIcon } from './CategoryIcon';
import { PWAInstallButton } from './PWAInstallButton';

// --- Player Setup (Single Device 2–30 players) ---
export const PlayerSetupView: React.FC<{
  lang: Language;
  players: Player[];
  onChange: (players: Player[]) => void;
  onContinue: () => void;
  onBack: () => void;
}> = ({ lang, players, onChange, onContinue, onBack }) => {
  const t = getT(lang);
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[players.length % AVATARS.length]);
  const [error, setError] = useState('');

  const add = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = name.trim().slice(0, 24);
    if (!cleaned) return;
    if (players.length >= 30) {
      setError(t.maxPlayersError);
      return;
    }
    if (players.some((p) => p.name.toLowerCase() === cleaned.toLowerCase())) {
      setError(t.duplicateNameError);
      return;
    }
    const now = Date.now();
    const next: Player = {
      id: `local_${now}_${Math.floor(Math.random() * 9999)}`,
      name: cleaned,
      avatar,
      color: createColor(players.length),
      emoji: '🔥',
      preferredLang: lang,
      isHost: players.length === 0,
      isReady: true,
      isOnline: true,
      score: 0,
      completedChallenges: 0,
      miniGameWins: 0,
      secretsCompleted: 0,
      predictionsCorrect: 0,
      joinedAt: now,
      lastSeenAt: now,
    };
    onChange([...players, next]);
    setName('');
    setAvatar(createAvatar(players.length + 1));
    setError('');
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pb-16 pt-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.back}</span>
        </button>
        <h2 className="font-display text-xl font-bold text-white">
          {t.players} ({players.length}/30)
        </h2>
        <div className="w-16" />
      </div>

      <form onSubmit={add} className="glass-panel-strong rounded-3xl p-5 space-y-4">
        <div className="flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={24}
            placeholder={t.playerNamePlaceholder}
            className="min-h-[48px] flex-1 rounded-xl border border-white/15 bg-black/30 px-4 text-sm text-white placeholder-slate-400"
          />
          <button
            type="submit"
            className="btn-neon inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-5 text-sm font-bold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>{lang === 'sk' ? 'Pridať' : 'Add'}</span>
          </button>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {AVATARS.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAvatar(a)}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl transition ${
                avatar === a
                  ? 'border border-fuchsia-400 bg-fuchsia-500/25 scale-105'
                  : 'border border-white/10 bg-white/5'
              }`}
            >
              {a}
            </button>
          ))}
        </div>
        {error && <p className="text-xs font-medium text-rose-300">{error}</p>}
      </form>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {players.map((p, idx) => (
          <div key={p.id} className="glass-panel flex items-center justify-between gap-2 rounded-2xl p-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl"
                style={{ backgroundColor: `${p.color}28`, border: `1px solid ${p.color}66` }}
              >
                {p.avatar}
              </span>
              <input
                value={p.name}
                onChange={(e) => {
                  const updated = [...players];
                  updated[idx] = { ...p, name: e.target.value.slice(0, 24) };
                  onChange(updated);
                }}
                className="min-w-0 flex-1 bg-transparent text-sm font-bold text-white focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => onChange(players.filter((x) => x.id !== p.id))}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
              aria-label={t.delete}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        disabled={players.length < 2}
        onClick={onContinue}
        className="btn-neon min-h-[54px] w-full rounded-2xl text-base font-extrabold text-white disabled:opacity-45"
      >
        {players.length < 2 ? t.minPlayersError : t.next}
      </button>
    </div>
  );
};

// --- Category Selection (All 14 categories) ---
export const CategoriesView: React.FC<{
  lang: Language;
  selected: PlayableCategoryId[];
  ageConfirmed: boolean;
  customCards: GameCard[];
  onChange: (next: PlayableCategoryId[]) => void;
  onContinue: () => void;
  onBack: () => void;
  continueLabel?: string;
}> = ({ lang, selected, ageConfirmed, customCards, onChange, onContinue, onBack, continueLabel }) => {
  const t = getT(lang);

  const toggle = (id: PlayableCategoryId) => {
    if (selected.includes(id)) {
      onChange(selected.filter((x) => x !== id));
    } else {
      onChange([...selected, id]);
    }
  };

  const toggleMixed = () => {
    const allowed = PLAYABLE_CATEGORIES.filter((c) => ageConfirmed || c !== 'spicy');
    onChange(allowed);
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 pb-16 pt-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.back}</span>
        </button>
        <h2 className="font-display text-xl font-bold text-white">{t.categories}</h2>
        <button
          type="button"
          onClick={toggleMixed}
          className="min-h-[40px] rounded-xl border border-fuchsia-400/35 bg-fuchsia-500/15 px-3 text-xs font-bold text-fuchsia-200 whitespace-nowrap"
        >
          {t.selectAll}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CATEGORIES.map((cat) => {
          const isMixed = cat.id === 'mixed';
          const locked = !ageConfirmed && cat.adultOnly;
          const active = isMixed
            ? selected.length >= PLAYABLE_CATEGORIES.filter((c) => ageConfirmed || c !== 'spicy').length
            : selected.includes(cat.id as PlayableCategoryId);
          const count = isMixed
            ? BUILT_IN_CARDS.length + customCards.filter((c) => c.enabled !== false).length
            : getCategoryCardCount(cat.id as PlayableCategoryId, customCards);

          return (
            <button
              key={cat.id}
              type="button"
              disabled={locked}
              onClick={() => (isMixed ? toggleMixed() : toggle(cat.id as PlayableCategoryId))}
              className={`flex min-h-[96px] items-start gap-3.5 rounded-2xl border p-4 text-left transition active:scale-[0.98] ${
                active
                  ? `bg-gradient-to-br ${cat.gradient} ${cat.border}`
                  : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
              } disabled:opacity-45`}
            >
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: `${cat.accent}24`, color: cat.accent }}
              >
                <CategoryIcon name={cat.icon} className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-bold text-white">
                    {lang === 'sk' ? cat.nameSk : cat.nameEn}
                  </span>
                  {active && <Check className="h-4 w-4 shrink-0 text-emerald-300" />}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {lang === 'sk' ? cat.descSk : cat.descEn}
                </p>
                <p className="mt-1.5 font-mono text-[11px] tabular-nums text-slate-400">
                  {count} {lang === 'sk' ? 'kariet' : 'cards'}
                  {locked ? ` · 18+` : ''}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        disabled={selected.length === 0}
        onClick={onContinue}
        className="btn-neon min-h-[54px] w-full rounded-2xl text-base font-extrabold text-white disabled:opacity-45"
      >
        {selected.length === 0 ? t.atLeastOneCategory : continueLabel || t.next}
      </button>
    </div>
  );
};

// --- Intensity & Drink Mode ---
export const IntensityView: React.FC<{
  lang: Language;
  intensity: IntensityLevel;
  drinkMode: DrinkMode;
  ageConfirmed: boolean;
  onIntensity: (i: IntensityLevel) => void;
  onDrinkMode: (m: DrinkMode) => void;
  onContinue: () => void;
  onBack: () => void;
  continueLabel?: string;
}> = ({ lang, intensity, drinkMode, ageConfirmed, onIntensity, onDrinkMode, onContinue, onBack, continueLabel }) => {
  const t = getT(lang);
  const levels: IntensityLevel[] = ['chill', 'party', 'wild', 'spicy', 'chaos'];
  const drinkModes: { id: DrinkMode; label: string }[] = [
    { id: 'mixed', label: t.mixedDrinkMode },
    { id: 'alcohol_free', label: t.alcoholFreeMode },
    { id: 'alcohol', label: t.alcoholMode },
  ];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pb-16 pt-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.back}</span>
        </button>
        <h2 className="font-display text-xl font-bold text-white">{t.intensity}</h2>
        <div className="w-16" />
      </div>

      <div className="space-y-2.5">
        {levels.map((lvl) => {
          const meta = INTENSITY_META[lvl];
          const locked = lvl === 'spicy' && !ageConfirmed;
          const active = intensity === lvl;
          return (
            <button
              key={lvl}
              type="button"
              disabled={locked}
              onClick={() => onIntensity(lvl)}
              className={`flex w-full items-center justify-between rounded-2xl border p-4 text-left transition ${
                active
                  ? 'bg-white/10'
                  : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
              } disabled:opacity-40`}
              style={active ? { borderColor: meta.color } : undefined}
            >
              <div>
                <p className="font-display text-base font-bold" style={{ color: active ? meta.color : '#ffffff' }}>
                  {lang === 'sk' ? meta.nameSk : meta.nameEn}
                  {locked ? ' (18+)' : ''}
                </p>
                <p className="mt-0.5 text-xs text-slate-300">
                  {lang === 'sk' ? meta.descSk : meta.descEn}
                </p>
              </div>
              {active && <Check className="h-5 w-5 shrink-0" style={{ color: meta.color }} />}
            </button>
          );
        })}
      </div>

      <div className="glass-panel rounded-3xl p-5 space-y-3">
        <p className="text-sm font-bold text-white">{t.drinkMode}</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {drinkModes.map((dm) => (
            <button
              key={dm.id}
              type="button"
              disabled={dm.id === 'alcohol' && !ageConfirmed}
              onClick={() => onDrinkMode(dm.id)}
              className={`min-h-[46px] rounded-xl border px-3 text-xs font-bold transition disabled:opacity-40 ${
                drinkMode === dm.id
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                  : 'border-white/10 bg-white/5 text-slate-300'
              }`}
            >
              {dm.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-400">{t.alcoholFreeNote}</p>
      </div>

      <button
        type="button"
        onClick={onContinue}
        className="btn-neon min-h-[54px] w-full rounded-2xl text-base font-extrabold text-white"
      >
        {continueLabel || t.startGame}
      </button>
    </div>
  );
};

// --- Settings View ---
export const SettingsView: React.FC<{
  lang: Language;
  settings: GameSettings;
  onLang: (l: Language) => void;
  onChange: (s: GameSettings) => void;
  onOpenCategories: () => void;
  onOpenHowToPlay: () => void;
  onOpenPrivacy: () => void;
  onResetAll: () => void;
  onBack: () => void;
}> = ({
  lang,
  settings,
  onLang,
  onChange,
  onOpenCategories,
  onOpenHowToPlay,
  onOpenPrivacy,
  onResetAll,
  onBack,
}) => {
  const t = getT(lang);

  const toggle = (key: keyof GameSettings) => {
    onChange({ ...settings, [key]: !settings[key] });
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pb-16 pt-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.back}</span>
        </button>
        <h2 className="font-display text-xl font-bold text-white">{t.settings}</h2>
        <div className="w-16" />
      </div>

      <div className="glass-panel rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-white">{t.language}</span>
          <div className="flex gap-1.5 rounded-xl bg-white/5 p-1">
            {(['sk', 'en'] as Language[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => onLang(l)}
                className={`min-h-[36px] rounded-lg px-3.5 text-xs font-bold uppercase ${
                  lang === l ? 'bg-purple-600 text-white' : 'text-slate-300'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        <ToggleRow
          label={t.soundEffects}
          icon={<Volume2 className="h-4 w-4 text-sky-400" />}
          checked={settings.soundEnabled}
          onToggle={() => toggle('soundEnabled')}
        />
        <ToggleRow
          label={t.vibration}
          icon={<Vibrate className="h-4 w-4 text-fuchsia-400" />}
          checked={settings.vibrationEnabled}
          onToggle={() => toggle('vibrationEnabled')}
        />
        <ToggleRow
          label={t.animations}
          icon={<Sparkles className="h-4 w-4 text-purple-400" />}
          checked={settings.animationsEnabled}
          onToggle={() => toggle('animationsEnabled')}
        />
        <ToggleRow
          label={t.scoringEnabled}
          checked={settings.scoringEnabled}
          onToggle={() => toggle('scoringEnabled')}
        />
        <ToggleRow
          label={t.anonymousVoting}
          checked={settings.anonymousVoting}
          onToggle={() => toggle('anonymousVoting')}
        />
        <ToggleRow
          label={t.autoAdvance}
          checked={settings.autoAdvance}
          onToggle={() => toggle('autoAdvance')}
        />
        <ToggleRow
          label={t.ageConfirmed}
          checked={settings.ageConfirmed}
          onToggle={() => toggle('ageConfirmed')}
        />

        <div className="flex items-center justify-between border-t border-white/10 pt-3">
          <span className="text-sm font-medium text-slate-200">{t.votingDuration}</span>
          <input
            type="number"
            min={10}
            max={120}
            value={settings.votingDuration}
            onChange={(e) => onChange({ ...settings, votingDuration: Math.min(120, Math.max(10, Number(e.target.value) || 25)) })}
            className="w-20 rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-center font-mono text-sm tabular-nums text-white"
          />
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-slate-200">{t.maxRounds}</span>
          <input
            type="number"
            min={5}
            max={100}
            value={settings.maxRounds}
            onChange={(e) => onChange({ ...settings, maxRounds: Math.min(100, Math.max(5, Number(e.target.value) || 30)) })}
            className="w-20 rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-center font-mono text-sm tabular-nums text-white"
          />
        </div>
      </div>

      <PWAInstallButton lang={lang} />

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <button
          type="button"
          onClick={onOpenCategories}
          className="min-h-[46px] rounded-xl border border-white/12 bg-white/5 px-3 text-xs font-bold text-slate-200 hover:bg-white/10"
        >
          {t.categories}
        </button>
        <button
          type="button"
          onClick={onOpenHowToPlay}
          className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 text-xs font-bold text-slate-200 hover:bg-white/10"
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>{t.howToPlay}</span>
        </button>
        <button
          type="button"
          onClick={onOpenPrivacy}
          className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 text-xs font-bold text-slate-200 hover:bg-white/10"
        >
          <Shield className="h-3.5 w-3.5" />
          <span>{t.privacy}</span>
        </button>
      </div>

      <button
        type="button"
        onClick={onResetAll}
        className="min-h-[48px] w-full rounded-xl border border-rose-500/30 bg-rose-500/10 text-sm font-bold text-rose-200 hover:bg-rose-500/20"
      >
        {t.resetGame}
      </button>
    </div>
  );
};

const ToggleRow: React.FC<{
  label: string;
  icon?: React.ReactNode;
  checked: boolean;
  onToggle: () => void;
}> = ({ label, icon, checked, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left"
  >
    <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-200">
      {icon}
      {label}
    </span>
    <span
      className={`flex h-7 w-12 items-center rounded-full p-1 transition ${
        checked ? 'bg-purple-600 justify-end' : 'bg-white/15 justify-start'
      }`}
    >
      <span className="h-5 w-5 rounded-full bg-white shadow" />
    </span>
  </button>
);

// --- How to Play View ---
export const HowToPlayView: React.FC<{ lang: Language; onBack: () => void }> = ({ lang, onBack }) => {
  const t = getT(lang);
  const steps = lang === 'sk'
    ? [
        { title: '1. Vyber si režim', desc: 'Hraj na jednom mobile (2–30 hráčov, aj offline) alebo vytvor súkromnú online miestnosť s 6-miestnym kódom a QR kódom.' },
        { title: '2. Vlastný jazyk pre každého', desc: 'Jeden kamarát môže čítať karty po slovensky a druhý po anglicky v tej istej miestnosti v reálnom čase.' },
        { title: '3. Koleso, hlasovanie a tajné misie', desc: 'Roztočte synchronizované Koleso šťastia, hlasujte tajne cez telefóny alebo plňte súkromné tajné misie.' },
        { title: '4. Bezpečná a dobrovoľná zábava', desc: 'Karty s nápojmi majú nealko alternatívy a pauzy na vodu. Všetko môžete preskočiť bez penalizácie.' },
      ]
    : [
        { title: '1. Pick Your Mode', desc: 'Play on a single phone (2–30 players, works offline) or host a private online room with a 6-digit code & scannable QR.' },
        { title: '2. Independent Languages', desc: 'One player can read Slovak while another reads English inside the exact same live multiplayer room.' },
        { title: '3. Wheel, Live Votes & Secret Missions', desc: 'Spin the synchronized Wheel of Fortune, vote privately on your phones, or complete backend-protected secret missions.' },
        { title: '4. Safe, Consensual Fun', desc: 'Every toast includes an alcohol-free option plus water breaks. Skip any card anytime with zero penalties.' },
      ];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pb-16 pt-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.back}</span>
        </button>
        <h2 className="font-display text-xl font-bold text-white">{t.howToPlay}</h2>
        <div className="w-16" />
      </div>
      <div className="space-y-3">
        {steps.map((s) => (
          <div key={s.title} className="glass-panel rounded-2xl p-5">
            <h3 className="font-display text-base font-bold text-purple-200">{s.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{s.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

// --- Privacy View ---
export const PrivacyView: React.FC<{ lang: Language; onBack: () => void }> = ({ lang, onBack }) => {
  const t = getT(lang);
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pb-16 pt-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.back}</span>
        </button>
        <h2 className="font-display text-xl font-bold text-white">{t.privacy}</h2>
        <div className="w-16" />
      </div>
      <div className="glass-panel rounded-3xl p-6 space-y-3 text-sm leading-relaxed text-slate-300">
        {lang === 'sk' ? (
          <>
            <p>PARTY ROULETTE zbiera len nevyhnutné údaje potrebné na priebeh hry (prezývka, avatar, skóre a jazyková voľba).</p>
            <p>Pre hru na jednom mobile sa všetko ukladá iba lokálne v tvojom prehliadači (localStorage) a funguje aj offline.</p>
            <p>V online miestnostiach sú tajné misie chránené pravidlami Firestore tak, aby ich videl výhradne príjemca a autor.</p>
            <p>Kedykoľvek môžeš v Nastaveniach vymazať lokálne dáta alebo opustiť miestnosť.</p>
          </>
        ) : (
          <>
            <p>PARTY ROULETTE collects only minimal gameplay data (display nickname, avatar, scores, and preferred language).</p>
            <p>Single Device mode stores progress locally on your device and runs completely offline.</p>
            <p>In online rooms, private secret missions are protected by Firestore security rules so only the recipient and creator can read them.</p>
            <p>You can clear local preferences and saved sessions anytime from Settings.</p>
          </>
        )}
      </div>
    </div>
  );
};
