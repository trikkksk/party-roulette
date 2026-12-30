import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Dices,
  HelpCircle,
  MessageSquare,
  RotateCcw,
  ShieldQuestion,
  Shuffle,
  Smile,
  Timer,
  Users,
  Zap,
  Brain,
  Swords,
} from 'lucide-react';
import { Language, MiniGameId, Player } from '../types/game';
import { getT } from '../i18n/translations';
import { soundFX, triggerHaptic } from '../services/audio';

interface MiniGameDef {
  id: MiniGameId;
  sk: string;
  en: string;
  color: string;
  icon: React.ReactNode;
}

const MINI_GAMES: MiniGameDef[] = [
  { id: 'reaction', sk: 'Reakčná rýchlosť', en: 'Reaction Speed', color: '#22c55e', icon: <Zap className="h-5 w-5" /> },
  { id: 'rps', sk: 'Kameň Papier Nožnice', en: 'Rock Paper Scissors', color: '#ec4899', icon: <Swords className="h-5 w-5" /> },
  { id: 'dice', sk: 'Hod kockami', en: 'Random Dice', color: '#38bdf8', icon: <Dices className="h-5 w-5" /> },
  { id: 'coin', sk: 'Hod mincou', en: 'Coin Flip', color: '#f59e0b', icon: <Coins className="h-5 w-5" /> },
  { id: 'emoji', sk: 'Hádaj z emodži', en: 'Emoji Guessing', color: '#a855f7', icon: <Smile className="h-5 w-5" /> },
  { id: 'memory', sk: 'Pamäťová výzva', en: 'Memory Challenge', color: '#06b6d4', icon: <Brain className="h-5 w-5" /> },
  { id: 'quiz', sk: 'Rýchly kvíz', en: 'Quick Quiz', color: '#3b82f6', icon: <HelpCircle className="h-5 w-5" /> },
  { id: 'association', sk: 'Slovné asociácie', en: 'Word Association', color: '#14b8a6', icon: <MessageSquare className="h-5 w-5" /> },
  { id: 'countdown', sk: 'Odpočet kategórie', en: 'Category Countdown', color: '#f43f5e', icon: <Timer className="h-5 w-5" /> },
  { id: 'guess_player', sk: 'Uhádni hráča', en: 'Guess the Player', color: '#8b5cf6', icon: <Users className="h-5 w-5" /> },
  { id: 'roulette', sk: 'Ruleta hráčov', en: 'Player Roulette', color: '#d946ef', icon: <Shuffle className="h-5 w-5" /> },
  { id: 'two_truths', sk: 'Dve pravdy a lož', en: 'Two Truths & a Lie', color: '#eab308', icon: <ShieldQuestion className="h-5 w-5" /> },
];

const EMOJI_PUZZLES = [
  { emoji: '🚢❄️💔', ansSk: 'Titanic', ansEn: 'Titanic' },
  { emoji: '🦁👑🌍', ansSk: 'Leví kráľ', ansEn: 'The Lion King' },
  { emoji: '⚡👓🧙', ansSk: 'Harry Potter', ansEn: 'Harry Potter' },
  { emoji: '🦇🃏🌃', ansSk: 'Temný rytier (Batman)', ansEn: 'The Dark Knight' },
  { emoji: '🕷️🧑🗽', ansSk: 'Spider-Man', ansEn: 'Spider-Man' },
  { emoji: '🦖🌋🏝️', ansSk: 'Jurský park', ansEn: 'Jurassic Park' },
  { emoji: '🎈🏠👴', ansSk: 'Hore (Up)', ansEn: 'Up' },
  { emoji: '🦈🏖️😱', ansSk: 'Čeľuste', ansEn: 'Jaws' },
  { emoji: '❄️👭⛄', ansSk: 'Ľadové kráľovstvo', ansEn: 'Frozen' },
  { emoji: '🐀👨‍🍳🇫🇷', ansSk: 'Ratatouille', ansEn: 'Ratatouille' },
];

const QUIZ_QUESTIONS = [
  { qSk: 'Ktorá planéta je najbližšie k Slnku?', qEn: 'Which planet is closest to the Sun?', opts: ['Merkúr / Mercury', 'Venuša / Venus', 'Mars'], correct: 0 },
  { qSk: 'Koľko minút má jedna hodina a pol?', qEn: 'How many minutes are in 1.5 hours?', opts: ['80', '90', '100'], correct: 1 },
  { qSk: 'Aký je najväčší oceán na Zemi?', qEn: 'What is the largest ocean on Earth?', opts: ['Atlantický', 'Tichý / Pacific', 'Indický'], correct: 1 },
  { qSk: 'Koľko strún má klasická gitara?', qEn: 'How many strings does a standard guitar have?', opts: ['5', '6', '7'], correct: 1 },
  { qSk: 'Ktoré mesto je hlavné mesto Portugalska?', qEn: 'What is the capital of Portugal?', opts: ['Porto', 'Lisabon / Lisbon', 'Madrid'], correct: 1 },
  { qSk: 'Ktoré zviera je najrýchlejšie na súši?', qEn: 'What is the fastest land animal?', opts: ['Gepard / Cheetah', 'Lev / Lion', 'Puma'], correct: 0 },
  { qSk: 'Koľko kruhov má olympijská vlajka?', qEn: 'How many rings are on the Olympic flag?', opts: ['4', '5', '6'], correct: 1 },
];

const ASSOC_SEEDS = [
  { sk: 'Párty', en: 'Party' },
  { sk: 'Leto', en: 'Summer' },
  { sk: 'Pizza', en: 'Pizza' },
  { sk: 'Káva', en: 'Coffee' },
  { sk: 'More', en: 'Ocean' },
  { sk: 'Vesmír', en: 'Space' },
  { sk: 'Silvester', en: 'Midnight' },
  { sk: 'Dovolenka', en: 'Vacation' },
];

const COUNTDOWN_TOPICS = [
  { sk: 'Ovocie', en: 'Fruits' },
  { sk: 'Hlavné mestá', en: 'World Capitals' },
  { sk: 'Značky áut', en: 'Car Brands' },
  { sk: 'Veci v chladničke', en: 'Things in a Fridge' },
  { sk: 'Filmové komédie', en: 'Comedy Movies' },
  { sk: 'Druhy športov', en: 'Sports' },
  { sk: 'Veci na pláži', en: 'Beach Essentials' },
];

const GUESS_CLUES = [
  { sk: 'Kto z tejto partie sa najčastejšie pozerá do mobilu s vážnym výrazom?', en: 'Who checks their phone with the most dramatic expression?' },
  { sk: 'Kto by najskôr vedel prehovoriť cudzieho človeka na spoločný tanec?', en: 'Who could convince a stranger to join a dance floor fastest?' },
  { sk: 'Kto by vedel vymyslieť najlepšiu výhovorku na meškanie?', en: 'Who could pitch the most believable last-minute excuse?' },
  { sk: 'Kto si vždy pamätá najmenšie detaily zo starých príbehov?', en: 'Who remembers the tiniest hilarious details from old stories?' },
];

interface MiniGamesHubProps {
  lang: Language;
  players: Player[];
  initialGame?: MiniGameId | '';
  seed: number;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  onSelectGame?: (id: MiniGameId) => void;
  onWinPoints?: (playerId: string, points: number) => void;
  onBack: () => void;
}

export const MiniGamesHub: React.FC<MiniGamesHubProps> = ({
  lang,
  players,
  initialGame,
  seed,
  soundEnabled,
  vibrationEnabled,
  onSelectGame,
  onWinPoints,
  onBack,
}) => {
  const t = getT(lang);
  const [active, setActive] = useState<MiniGameId | ''>(initialGame || '');

  useEffect(() => {
    if (initialGame) setActive(initialGame);
  }, [initialGame, seed]);

  const select = (id: MiniGameId) => {
    setActive(id);
    if (onSelectGame) onSelectGame(id);
  };

  const renderGame = () => {
    const winFn = (playerId?: string, pts = 15) => {
      soundFX.victory(soundEnabled);
      triggerHaptic(vibrationEnabled, [20, 30, 50]);
      if (onWinPoints && (playerId || players[0]?.id)) {
        onWinPoints(playerId || players[0].id, pts);
      }
    };

    switch (active) {
      case 'reaction':
        return <ReactionGame lang={lang} soundEnabled={soundEnabled} onScore={() => winFn(undefined, 15)} />;
      case 'rps':
        return <RPSGame lang={lang} players={players} soundEnabled={soundEnabled} onScore={winFn} />;
      case 'dice':
        return <DiceGame lang={lang} seed={seed} soundEnabled={soundEnabled} />;
      case 'coin':
        return <CoinGame lang={lang} seed={seed} soundEnabled={soundEnabled} />;
      case 'emoji':
        return <EmojiGame lang={lang} seed={seed} soundEnabled={soundEnabled} onScore={() => winFn(undefined, 10)} />;
      case 'memory':
        return <MemoryGame lang={lang} soundEnabled={soundEnabled} onScore={() => winFn(undefined, 20)} />;
      case 'quiz':
        return <QuizGame lang={lang} seed={seed} soundEnabled={soundEnabled} onScore={() => winFn(undefined, 15)} />;
      case 'association':
        return <AssociationGame lang={lang} seed={seed} soundEnabled={soundEnabled} />;
      case 'countdown':
        return <CountdownGame lang={lang} seed={seed} soundEnabled={soundEnabled} />;
      case 'guess_player':
        return <GuessPlayerGame lang={lang} players={players} seed={seed} soundEnabled={soundEnabled} />;
      case 'roulette':
        return <RoulettePlayerGame lang={lang} players={players} soundEnabled={soundEnabled} />;
      case 'two_truths':
        return <TwoTruthsGame lang={lang} players={players} />;
      default:
        return null;
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 pb-14 pt-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => (active ? setActive('') : onBack())}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-slate-200 hover:bg-white/10"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.back}</span>
        </button>
        <h2 className="font-display text-xl font-bold text-white">
          {active ? MINI_GAMES.find((m) => m.id === active)?.[lang] : t.miniGamesTitle}
        </h2>
        <div className="w-16" />
      </div>

      {!active ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {MINI_GAMES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => select(g.id)}
              className="glass-panel flex min-h-[116px] flex-col items-center justify-center gap-2.5 rounded-2xl p-4 text-center transition hover:scale-[1.02] active:scale-[0.98]"
              style={{ borderColor: `${g.color}44` }}
            >
              <div
                className="flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{ backgroundColor: `${g.color}22`, color: g.color }}
              >
                {g.icon}
              </div>
              <span className="text-sm font-bold text-white leading-tight">
                {lang === 'sk' ? g.sk : g.en}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="glass-panel-strong rounded-3xl p-5 sm:p-8">{renderGame()}</div>
      )}
    </div>
  );
};

// 1. Reaction Speed Test
const ReactionGame: React.FC<{ lang: Language; soundEnabled: boolean; onScore: () => void }> = ({
  lang,
  soundEnabled,
  onScore,
}) => {
  const [phase, setPhase] = useState<'idle' | 'waiting' | 'go' | 'done' | 'early'>('idle');
  const [ms, setMs] = useState<number | null>(null);
  const startRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  const begin = () => {
    setPhase('waiting');
    setMs(null);
    const delay = 1400 + Math.random() * 2400;
    timerRef.current = setTimeout(() => {
      startRef.current = performance.now();
      setPhase('go');
      soundFX.countdown(soundEnabled, true);
    }, delay);
  };

  const tap = () => {
    if (phase === 'idle' || phase === 'done' || phase === 'early') {
      begin();
    } else if (phase === 'waiting') {
      if (timerRef.current) clearTimeout(timerRef.current);
      setPhase('early');
    } else if (phase === 'go') {
      const elapsed = Math.round(performance.now() - startRef.current);
      setMs(elapsed);
      setPhase('done');
      if (elapsed < 450) onScore();
    }
  };

  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <button
        type="button"
        onClick={tap}
        className={`flex h-56 w-full max-w-md flex-col items-center justify-center rounded-3xl font-display text-2xl font-extrabold text-white transition active:scale-[0.98] ${
          phase === 'go'
            ? 'bg-emerald-500 shadow-[0_0_50px_rgba(34,197,94,0.6)]'
            : phase === 'waiting'
              ? 'bg-rose-600/80'
              : phase === 'early'
                ? 'bg-amber-600'
                : 'bg-purple-600/40 border border-purple-400/40'
        }`}
      >
        {phase === 'idle' && (lang === 'sk' ? 'Ťukni pre štart' : 'Tap to Start')}
        {phase === 'waiting' && (lang === 'sk' ? 'Čakaj na zelenú…' : 'Wait for green…')}
        {phase === 'go' && (lang === 'sk' ? 'TERAZ!' : 'TAP NOW!')}
        {phase === 'early' && (lang === 'sk' ? 'Príliš skoro! Skús znova.' : 'Too early! Tap to retry.')}
        {phase === 'done' && ms !== null && (
          <span className="tabular-nums">
            {ms} ms
          </span>
        )}
      </button>
      {phase === 'done' && ms !== null && (
        <p className="text-sm text-slate-300">
          {ms < 280
            ? lang === 'sk' ? 'Bleskové reflexy!' : 'Lightning reflexes!'
            : lang === 'sk' ? 'Super čas! Ťukni pre ďalšie kolo.' : 'Nice speed! Tap to play again.'}
        </p>
      )}
    </div>
  );
};

// 2. Rock Paper Scissors
const RPSGame: React.FC<{
  lang: Language;
  players: Player[];
  soundEnabled: boolean;
  onScore: (id?: string, pts?: number) => void;
}> = ({ lang, players, soundEnabled, onScore }) => {
  const choices = [
    { id: 'rock', icon: '✊', sk: 'Kameň', en: 'Rock' },
    { id: 'paper', icon: '✋', sk: 'Papier', en: 'Paper' },
    { id: 'scissors', icon: '✌️', sk: 'Nožnice', en: 'Scissors' },
  ];
  const [mine, setMine] = useState<string>('');
  const [opp, setOpp] = useState<string>('');
  const [result, setResult] = useState<string>('');

  const play = (choiceId: string) => {
    const bot = choices[Math.floor(Math.random() * 3)].id;
    setMine(choiceId);
    setOpp(bot);
    soundFX.pop(soundEnabled);
    if (choiceId === bot) {
      setResult(lang === 'sk' ? 'Remíza!' : 'Draw!');
    } else if (
      (choiceId === 'rock' && bot === 'scissors') ||
      (choiceId === 'paper' && bot === 'rock') ||
      (choiceId === 'scissors' && bot === 'paper')
    ) {
      setResult(lang === 'sk' ? 'Výhra! (+15)' : 'You Win! (+15)');
      onScore(players[0]?.id, 15);
    } else {
      setResult(lang === 'sk' ? 'Prehra – skús odvetu!' : 'So close — rematch!');
    }
  };

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <div className="flex items-center gap-8 text-5xl">
        <span>{choices.find((c) => c.id === mine)?.icon ?? '❔'}</span>
        <span className="font-display text-lg text-slate-400">VS</span>
        <span>{choices.find((c) => c.id === opp)?.icon ?? '❔'}</span>
      </div>
      {result && <p className="font-display text-2xl font-bold text-emerald-300">{result}</p>}
      <div className="grid w-full max-w-md grid-cols-3 gap-3">
        {choices.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => play(c.id)}
            className="flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/5 hover:border-pink-400/60 hover:bg-pink-500/15 active:scale-95"
          >
            <span className="text-3xl">{c.icon}</span>
            <span className="text-xs font-semibold text-slate-200">{lang === 'sk' ? c.sk : c.en}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

// 3. Random Dice
const DiceGame: React.FC<{ lang: Language; seed: number; soundEnabled: boolean }> = ({ lang, seed, soundEnabled }) => {
  const [d1, setD1] = useState((seed % 6) + 1);
  const [d2, setD2] = useState(((seed >> 2) % 6) + 1);
  const [rolling, setRolling] = useState(false);
  const faces = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

  const roll = () => {
    setRolling(true);
    soundFX.tick(soundEnabled);
    let ticks = 0;
    const id = setInterval(() => {
      setD1(Math.ceil(Math.random() * 6));
      setD2(Math.ceil(Math.random() * 6));
      ticks += 1;
      if (ticks > 8) {
        clearInterval(id);
        setRolling(false);
        soundFX.pop(soundEnabled);
      }
    }, 65);
  };

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <div className="flex items-center gap-6 text-8xl leading-none text-white">
        <span className={rolling ? 'animate-bounce' : ''}>{faces[d1 - 1]}</span>
        <span className={rolling ? 'animate-bounce' : ''}>{faces[d2 - 1]}</span>
      </div>
      <p className="font-mono text-2xl tabular-nums font-bold text-sky-300">
        {d1} + {d2} = {d1 + d2}
      </p>
      <button type="button" onClick={roll} disabled={rolling} className="btn-neon min-h-[50px] rounded-2xl px-8 text-sm font-extrabold text-white">
        {lang === 'sk' ? 'Hodiť kockami' : 'Roll Dice'}
      </button>
    </div>
  );
};

// 4. Coin Flip
const CoinGame: React.FC<{ lang: Language; seed: number; soundEnabled: boolean }> = ({ lang, seed, soundEnabled }) => {
  const [side, setSide] = useState<'heads' | 'tails'>(seed % 2 === 0 ? 'heads' : 'tails');
  const [flipping, setFlipping] = useState(false);

  const flip = () => {
    setFlipping(true);
    soundFX.flip(soundEnabled);
    setTimeout(() => {
      setSide(Math.random() > 0.5 ? 'heads' : 'tails');
      setFlipping(false);
      soundFX.pop(soundEnabled);
    }, 650);
  };

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <div
        className={`flex h-36 w-36 items-center justify-center rounded-full border-4 border-amber-300/70 bg-gradient-to-br from-amber-500/40 to-yellow-700/40 font-display text-xl font-extrabold text-amber-100 shadow-[0_0_45px_rgba(245,158,11,0.35)] transition-transform duration-500 ${
          flipping ? 'scale-110 rotate-[540deg]' : ''
        }`}
      >
        {side === 'heads'
          ? lang === 'sk' ? 'OROL' : 'HEADS'
          : lang === 'sk' ? 'PANNA' : 'TAILS'}
      </div>
      <button type="button" onClick={flip} disabled={flipping} className="btn-neon min-h-[50px] rounded-2xl px-8 text-sm font-extrabold text-white">
        {lang === 'sk' ? 'Hodiť mincou' : 'Flip Coin'}
      </button>
    </div>
  );
};

// 5. Emoji Guessing
const EmojiGame: React.FC<{ lang: Language; seed: number; soundEnabled: boolean; onScore: () => void }> = ({
  lang,
  seed,
  soundEnabled,
  onScore,
}) => {
  const [idx, setIdx] = useState(seed % EMOJI_PUZZLES.length);
  const [show, setShow] = useState(false);
  const puzzle = EMOJI_PUZZLES[idx];

  const next = () => {
    setIdx((i) => (i + 1) % EMOJI_PUZZLES.length);
    setShow(false);
    soundFX.pop(soundEnabled);
  };

  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <div className="text-6xl tracking-widest">{puzzle.emoji}</div>
      {show ? (
        <p className="font-display text-2xl font-bold text-purple-300">
          {lang === 'sk' ? puzzle.ansSk : puzzle.ansEn}
        </p>
      ) : (
        <button
          type="button"
          onClick={() => { setShow(true); onScore(); }}
          className="min-h-[48px] rounded-xl border border-purple-400/40 bg-purple-500/20 px-6 text-sm font-bold text-purple-100"
        >
          {lang === 'sk' ? 'Odhaliť odpoveď' : 'Reveal Answer'}
        </button>
      )}
      <button type="button" onClick={next} className="btn-neon min-h-[48px] rounded-xl px-6 text-sm font-bold text-white">
        {lang === 'sk' ? 'Ďalšia hádanka' : 'Next Puzzle'}
      </button>
    </div>
  );
};

// 6. Memory Challenge (Simon Neon)
const MemoryGame: React.FC<{ lang: Language; soundEnabled: boolean; onScore: () => void }> = ({
  lang,
  soundEnabled,
  onScore,
}) => {
  const pads = ['#a855f7', '#ec4899', '#38bdf8', '#22c55e'];
  const [seq, setSeq] = useState<number[]>([]);
  const [input, setInput] = useState<number[]>([]);
  const [lit, setLit] = useState<number | null>(null);
  const [playingSeq, setPlayingSeq] = useState(false);
  const [status, setStatus] = useState<'idle' | 'playing' | 'won' | 'fail'>('idle');

  const playPattern = (nextSeq: number[]) => {
    setPlayingSeq(true);
    nextSeq.forEach((pad, idx) => {
      setTimeout(() => {
        setLit(pad);
        soundFX.tick(soundEnabled);
        setTimeout(() => setLit(null), 320);
        if (idx === nextSeq.length - 1) {
          setTimeout(() => setPlayingSeq(false), 380);
        }
      }, 520 * (idx + 1));
    });
  };

  const start = () => {
    const first = [Math.floor(Math.random() * 4)];
    setSeq(first);
    setInput([]);
    setStatus('playing');
    playPattern(first);
  };

  const press = (pad: number) => {
    if (playingSeq || status !== 'playing') return;
    setLit(pad);
    soundFX.pop(soundEnabled);
    setTimeout(() => setLit(null), 180);

    const nextIn = [...input, pad];
    const pos = nextIn.length - 1;
    if (seq[pos] !== pad) {
      setStatus('fail');
      return;
    }
    if (nextIn.length === seq.length) {
      if (seq.length >= 4) {
        setStatus('won');
        onScore();
        return;
      }
      const nextSeq = [...seq, Math.floor(Math.random() * 4)];
      setSeq(nextSeq);
      setInput([]);
      playPattern(nextSeq);
    } else {
      setInput(nextIn);
    }
  };

  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <p className="text-sm text-slate-300">
        {status === 'idle' && (lang === 'sk' ? 'Zopakuj 4 neónové kroky!' : 'Repeat 4 glowing steps to win!')}
        {status === 'playing' && `${lang === 'sk' ? 'Úroveň' : 'Level'} ${seq.length} / 4`}
        {status === 'won' && (lang === 'sk' ? 'Perfektná pamäť! (+20)' : 'Memory Master! (+20)')}
        {status === 'fail' && (lang === 'sk' ? 'Nevadí, skús znova!' : 'Missed one — try again!')}
      </p>
      <div className="grid w-full max-w-xs grid-cols-2 gap-3">
        {pads.map((color, idx) => (
          <button
            key={color}
            type="button"
            onClick={() => press(idx)}
            className="h-24 rounded-2xl border border-white/15 transition active:scale-95"
            style={{
              backgroundColor: lit === idx ? color : `${color}30`,
              boxShadow: lit === idx ? `0 0 32px ${color}` : 'none',
            }}
            aria-label={`Pad ${idx + 1}`}
          />
        ))}
      </div>
      <button type="button" onClick={start} className="btn-neon min-h-[48px] rounded-xl px-7 text-sm font-bold text-white">
        {status === 'idle' ? (lang === 'sk' ? 'Štart' : 'Start') : (lang === 'sk' ? 'Znova' : 'Restart')}
      </button>
    </div>
  );
};

// 7. Quick Quiz
const QuizGame: React.FC<{ lang: Language; seed: number; soundEnabled: boolean; onScore: () => void }> = ({
  lang,
  seed,
  soundEnabled,
  onScore,
}) => {
  const [qIdx, setQIdx] = useState(seed % QUIZ_QUESTIONS.length);
  const [picked, setPicked] = useState<number | null>(null);
  const q = QUIZ_QUESTIONS[qIdx];

  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === q.correct) onScore();
    else soundFX.pop(soundEnabled);
  };

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <h3 className="font-display text-xl font-bold text-white">{lang === 'sk' ? q.qSk : q.qEn}</h3>
      <div className="grid w-full max-w-md gap-2.5">
        {q.opts.map((opt, i) => {
          const isRight = picked !== null && i === q.correct;
          const isWrong = picked === i && i !== q.correct;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => pick(i)}
              className={`min-h-[48px] rounded-xl border px-4 text-sm font-semibold transition ${
                isRight
                  ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                  : isWrong
                    ? 'border-rose-400 bg-rose-500/25 text-rose-100'
                    : 'border-white/15 bg-white/5 text-slate-100 hover:bg-white/10'
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => { setPicked(null); setQIdx((x) => (x + 1) % QUIZ_QUESTIONS.length); }}
        className="btn-neon mt-2 min-h-[46px] rounded-xl px-6 text-sm font-bold text-white"
      >
        {lang === 'sk' ? 'Ďalšia otázka' : 'Next Question'}
      </button>
    </div>
  );
};

// 8. Word Association
const AssociationGame: React.FC<{ lang: Language; seed: number; soundEnabled: boolean }> = ({
  lang,
  seed,
  soundEnabled,
}) => {
  const [idx, setIdx] = useState(seed % ASSOC_SEEDS.length);
  const [chain, setChain] = useState<string[]>([]);
  const [word, setWord] = useState('');

  const starter = ASSOC_SEEDS[idx];

  const addWord = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = word.trim();
    if (!cleaned) return;
    setChain((c) => [...c, cleaned].slice(-12));
    setWord('');
    soundFX.pop(soundEnabled);
  };

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <p className="text-xs font-semibold text-teal-300">{lang === 'sk' ? 'Štartovacie slovo' : 'Starter Word'}</p>
      <p className="font-display text-3xl font-extrabold text-white">{lang === 'sk' ? starter.sk : starter.en}</p>
      {chain.length > 0 && (
        <p className="text-sm text-slate-200">{chain.join(' → ')}</p>
      )}
      <form onSubmit={addWord} className="flex w-full max-w-sm gap-2">
        <input
          value={word}
          onChange={(e) => setWord(e.target.value)}
          placeholder={lang === 'sk' ? 'Ďalšie slovo…' : 'Next word…'}
          className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-black/30 px-3 text-sm text-white"
        />
        <button type="submit" className="btn-neon min-h-[44px] rounded-xl px-4 text-sm font-bold text-white">
          +
        </button>
      </form>
      <button
        type="button"
        onClick={() => { setIdx((i) => (i + 1) % ASSOC_SEEDS.length); setChain([]); }}
        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-semibold text-slate-200"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        {lang === 'sk' ? 'Nová reťaz' : 'New Chain'}
      </button>
    </div>
  );
};

// 9. Category Countdown
const CountdownGame: React.FC<{ lang: Language; seed: number; soundEnabled: boolean }> = ({
  lang,
  seed,
  soundEnabled,
}) => {
  const [topicIdx, setTopicIdx] = useState(seed % COUNTDOWN_TOPICS.length);
  const [sec, setSec] = useState(15);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    if (sec <= 0) {
      setRunning(false);
      soundFX.countdown(soundEnabled, true);
      return;
    }
    const id = setTimeout(() => {
      setSec((s) => s - 1);
      if (sec <= 4) soundFX.countdown(soundEnabled, false);
    }, 1000);
    return () => clearTimeout(id);
  }, [running, sec, soundEnabled]);

  const topic = COUNTDOWN_TOPICS[topicIdx];

  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <p className="font-display text-2xl font-extrabold text-white">{lang === 'sk' ? topic.sk : topic.en}</p>
      <div className="font-mono text-6xl tabular-nums font-extrabold text-rose-400">{sec}s</div>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => { setSec(15); setRunning(true); }}
          className="btn-neon min-h-[48px] rounded-xl px-6 text-sm font-bold text-white"
        >
          {running ? (lang === 'sk' ? 'Reset 15s' : 'Reset 15s') : (lang === 'sk' ? 'Spustiť 15s' : 'Start 15s')}
        </button>
        <button
          type="button"
          onClick={() => { setRunning(false); setSec(15); setTopicIdx((i) => (i + 1) % COUNTDOWN_TOPICS.length); }}
          className="min-h-[48px] rounded-xl border border-white/15 bg-white/5 px-5 text-sm font-semibold text-slate-200"
        >
          {lang === 'sk' ? 'Ďalšia téma' : 'Next Topic'}
        </button>
      </div>
    </div>
  );
};

// 10. Guess the Player
const GuessPlayerGame: React.FC<{ lang: Language; players: Player[]; seed: number; soundEnabled: boolean }> = ({
  lang,
  players,
  seed,
  soundEnabled,
}) => {
  const [clueIdx, setClueIdx] = useState(seed % GUESS_CLUES.length);
  const [chosen, setChosen] = useState<string>('');
  const clue = GUESS_CLUES[clueIdx];
  const list = useMemo(() => players.slice(0, 12), [players]);

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <p className="font-display text-xl font-bold text-white">{lang === 'sk' ? clue.sk : clue.en}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {list.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => { setChosen(p.name); soundFX.pop(soundEnabled); }}
            className={`min-h-[44px] rounded-xl border px-3.5 text-sm font-semibold ${
              chosen === p.name
                ? 'border-purple-400 bg-purple-500/25 text-white'
                : 'border-white/15 bg-white/5 text-slate-200'
            }`}
          >
            {p.avatar} {p.name}
          </button>
        ))}
      </div>
      {chosen && (
        <p className="text-sm font-semibold text-purple-200">
          {lang === 'sk' ? `Tvoj tip: ${chosen}` : `Your pick: ${chosen}`}
        </p>
      )}
      <button
        type="button"
        onClick={() => { setChosen(''); setClueIdx((i) => (i + 1) % GUESS_CLUES.length); }}
        className="btn-neon min-h-[46px] rounded-xl px-6 text-sm font-bold text-white"
      >
        {lang === 'sk' ? 'Ďalší opis' : 'Next Clue'}
      </button>
    </div>
  );
};

// 11. Random Player Roulette
const RoulettePlayerGame: React.FC<{ lang: Language; players: Player[]; soundEnabled: boolean }> = ({
  lang,
  players,
  soundEnabled,
}) => {
  const [winner, setWinner] = useState<Player | null>(null);
  const [spinning, setSpinning] = useState(false);

  const spin = () => {
    if (players.length === 0) return;
    setSpinning(true);
    let ticks = 0;
    const id = setInterval(() => {
      setWinner(players[Math.floor(Math.random() * players.length)]);
      soundFX.tick(soundEnabled);
      ticks += 1;
      if (ticks > 14) {
        clearInterval(id);
        setSpinning(false);
        soundFX.wheelStop(soundEnabled);
      }
    }, 90);
  };

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <div className="flex h-36 w-full max-w-sm flex-col items-center justify-center rounded-3xl border border-fuchsia-400/40 bg-fuchsia-500/10">
        <span className="text-5xl">{winner?.avatar ?? '🎲'}</span>
        <span className="font-display mt-2 text-2xl font-extrabold text-white">
          {winner?.name ?? (lang === 'sk' ? 'Kto ide?' : 'Who’s up?')}
        </span>
      </div>
      <button type="button" onClick={spin} disabled={spinning} className="btn-neon min-h-[50px] rounded-2xl px-8 text-sm font-extrabold text-white">
        {spinning ? (lang === 'sk' ? 'Vyberám…' : 'Picking…') : (lang === 'sk' ? 'Vybrať hráča' : 'Pick Random Player')}
      </button>
    </div>
  );
};

// 12. Two Truths and a Lie
const TwoTruthsGame: React.FC<{ lang: Language; players: Player[] }> = ({ lang, players }) => {
  const [idx, setIdx] = useState(0);
  const p = players[idx % Math.max(1, players.length)];
  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <span className="text-5xl">{p?.avatar ?? '🎭'}</span>
      <h3 className="font-display text-2xl font-bold text-white">{p?.name ?? 'Player'}</h3>
      <p className="max-w-md text-sm leading-relaxed text-slate-300">
        {lang === 'sk'
          ? 'Povedz 3 tvrdenia o sebe – dve pravdy a jednu lož. Ostatní hádajú, čo je lož! Kto trafí, dostáva pochvalu a bod.'
          : 'Share 3 statements about yourself — two truths and one lie. Everyone guesses the lie!'}
      </p>
      <button
        type="button"
        onClick={() => setIdx((i) => i + 1)}
        className="btn-neon min-h-[48px] rounded-xl px-7 text-sm font-bold text-white"
      >
        {lang === 'sk' ? 'Ďalší hráč' : 'Next Player'}
      </button>
    </div>
  );
};
