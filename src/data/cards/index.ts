import { DrinkMode, GameCard, IntensityLevel, Language, PlayableCategoryId, Player } from '../../types/game';
import { INTENSITY_META } from '../categories';
import { CLASSIC_CARDS, LIKELY_CARDS, NEVER_CARDS, TRUTH_OR_DARE_CARDS } from './part1';
import { CRAZY_CARDS, RATHER_CARDS, SPICY_CARDS } from './part2';
import { KNOWS_ME_CARDS, QUICK_FIRE_CARDS, SECRET_CARDS } from './part3';
import { MINIGAME_CARDS, NYE_CARDS, RULES_CARDS } from './part4';

export const BUILT_IN_CARDS: GameCard[] = [
  ...CLASSIC_CARDS,
  ...NEVER_CARDS,
  ...LIKELY_CARDS,
  ...TRUTH_OR_DARE_CARDS,
  ...SPICY_CARDS,
  ...CRAZY_CARDS,
  ...RATHER_CARDS,
  ...KNOWS_ME_CARDS,
  ...QUICK_FIRE_CARDS,
  ...SECRET_CARDS,
  ...RULES_CARDS,
  ...MINIGAME_CARDS,
  ...NYE_CARDS,
];

export const CARD_MAP: Record<string, GameCard> = Object.fromEntries(
  BUILT_IN_CARDS.map((c) => [c.id, c])
);

export function getCategoryCardCount(categoryId: PlayableCategoryId, customCards: GameCard[] = []): number {
  const builtIn = BUILT_IN_CARDS.filter((c) => c.category === categoryId).length;
  const custom = customCards.filter((c) => c.enabled !== false && c.category === categoryId).length;
  return builtIn + custom;
}

export function filterPlayableCards(params: {
  categories: PlayableCategoryId[];
  intensity: IntensityLevel;
  drinkMode: DrinkMode;
  playerCount: number;
  ageConfirmed: boolean;
  customCards?: GameCard[];
  excludeIds?: string[];
}): GameCard[] {
  const {
    categories,
    intensity,
    drinkMode,
    playerCount,
    ageConfirmed,
    customCards = [],
    excludeIds = [],
  } = params;

  const excluded = new Set(excludeIds);
  const maxRank = INTENSITY_META[intensity].rank;
  const enabledCustom = customCards.filter((c) => c.enabled !== false);
  const pool = [...BUILT_IN_CARDS, ...enabledCustom];

  const allowCard = (c: GameCard) => {
    if (excluded.has(c.id)) return false;
    if (!categories.includes(c.category)) return false;
    if (c.minPlayers > Math.max(2, playerCount)) return false;
    if (!ageConfirmed && (c.category === 'spicy' || c.intensity === 'spicy')) return false;
    if (drinkMode === 'alcohol_free' && c.isDrinking && !c.altSk && !c.altEn && c.type === 'toast') {
      // keep safe toasts — substitute text smoothly
    }
    if (intensity === 'chaos') return true;
    const rank = INTENSITY_META[c.intensity].rank;
    return rank <= maxRank || c.waterBreak;
  };

  let filtered = pool.filter(allowCard);
  if (filtered.length === 0) {
    // Fallback if player exhausted all cards or selected narrow filters
    filtered = pool.filter(
      (c) => categories.includes(c.category) && (ageConfirmed || (c.category !== 'spicy' && c.intensity !== 'spicy'))
    );
  }
  if (filtered.length === 0) {
    filtered = BUILT_IN_CARDS.filter((c) => c.category === 'classic');
  }
  return filtered;
}

export function shuffleCards<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function formatCardText(
  card: GameCard,
  lang: Language,
  players: Player[],
  activePlayerId?: string,
  secondaryPlayerId?: string,
  drinkMode: DrinkMode = 'mixed'
): string {
  let raw = lang === 'sk' ? card.sk : card.en;

  // Alcohol-free respectful adaptation
  if (drinkMode === 'alcohol_free' && card.isDrinking) {
    if (lang === 'sk' && card.altSk) {
      raw = card.altSk;
    } else if (lang === 'en' && card.altEn) {
      raw = card.altEn;
    } else {
      raw = raw
        .replace(/poháre/gi, 'poháre s vodou alebo nealkom')
        .replace(/pripite/gi, 'pripite nealkom alebo si zatlieskajte')
        .replace(/dúšok/gi, 'dúšok vody alebo high-five')
        .replace(/glasses/gi, 'glasses of water or soda')
        .replace(/toast/gi, 'toast with water or cheer')
        .replace(/sip/gi, 'sip of water or high-five');
    }
  }

  const p1 =
    players.find((p) => p.id === activePlayerId) ??
    players[0] ?? { name: lang === 'sk' ? 'Hráč 1' : 'Player 1', id: 'p1' };
  const others = players.filter((p) => p.id !== p1.id);
  const p2 =
    others.find((p) => p.id === secondaryPlayerId) ??
    others[0] ?? { name: lang === 'sk' ? 'Hráč 2' : 'Player 2', id: 'p2' };
  const randomPool = others.length > 0 ? others : players;
  const randomIdx =
    Math.abs(
      (card.id + (activePlayerId || '')).split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
    ) % Math.max(1, randomPool.length);
  const randPlayer = randomPool[randomIdx] ?? p2;
  const allLabel = lang === 'sk' ? 'Všetci hráči' : 'Everyone';

  return raw
    .replaceAll('PLAYER_1', p1.name)
    .replaceAll('PLAYER_2', p2.name)
    .replaceAll('RANDOM_PLAYER', randPlayer.name)
    .replaceAll('ALL_PLAYERS', allLabel);
}

export function getCardById(id: string, customCards: GameCard[] = []): GameCard | undefined {
  return CARD_MAP[id] ?? customCards.find((c) => c.id === id);
}
