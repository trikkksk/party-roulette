import { PLAYABLE_CATEGORIES } from '../data/categories';
import { GameCard, GameSettings, Language, LocalGameSession } from '../types/game';

const KEYS = {
  LANG: 'pr_lang',
  SETTINGS: 'pr_settings',
  CUSTOM_CARDS: 'pr_custom_cards',
  LOCAL_SESSION: 'pr_local_session',
  PROFILE: 'pr_profile',
  LAST_ROOM: 'pr_last_room',
  SPLASH_SEEN: 'pr_splash_seen',
};

export interface SavedProfile {
  name: string;
  avatar: string;
  color: string;
  emoji: string;
}

export const DEFAULT_SETTINGS: GameSettings = {
  categories: [...PLAYABLE_CATEGORIES],
  intensity: 'party',
  drinkMode: 'mixed',
  votingDuration: 25,
  autoAdvance: false,
  maxRounds: 30,
  scoringEnabled: true,
  anonymousVoting: false,
  soundEnabled: true,
  vibrationEnabled: true,
  animationsEnabled: true,
  ageConfirmed: false,
};

function safeGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSet(key: string, val: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage quota errors
  }
}

export function loadLanguage(): Language | null {
  try {
    const val = localStorage.getItem(KEYS.LANG);
    return val === 'sk' || val === 'en' ? val : null;
  } catch {
    return null;
  }
}

export function saveLanguage(lang: Language): void {
  try {
    localStorage.setItem(KEYS.LANG, lang);
  } catch {
    // ignore
  }
}

export function loadSettings(): GameSettings {
  const saved = safeGet<Partial<GameSettings>>(KEYS.SETTINGS, {});
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    categories: Array.isArray(saved.categories) && saved.categories.length > 0
      ? saved.categories
      : DEFAULT_SETTINGS.categories,
  };
}

export function saveSettings(settings: GameSettings): void {
  safeSet(KEYS.SETTINGS, settings);
}

export function loadCustomCards(): GameCard[] {
  const saved = safeGet<GameCard[]>(KEYS.CUSTOM_CARDS, []);
  return Array.isArray(saved) ? saved : [];
}

export function saveCustomCards(cards: GameCard[]): void {
  safeSet(KEYS.CUSTOM_CARDS, cards);
}

export function loadLocalSession(): LocalGameSession | null {
  return safeGet<LocalGameSession | null>(KEYS.LOCAL_SESSION, null);
}

export function saveLocalSession(session: LocalGameSession | null): void {
  if (!session) {
    try {
      localStorage.removeItem(KEYS.LOCAL_SESSION);
    } catch {
      // ignore
    }
    return;
  }
  safeSet(KEYS.LOCAL_SESSION, session);
}

export function loadProfile(): SavedProfile {
  return safeGet<SavedProfile>(KEYS.PROFILE, {
    name: '',
    avatar: '🦊',
    color: '#a855f7',
    emoji: '🔥',
  });
}

export function saveProfile(profile: SavedProfile): void {
  safeSet(KEYS.PROFILE, profile);
}

export function loadLastRoom(): string | null {
  try {
    const code = localStorage.getItem(KEYS.LAST_ROOM);
    return code && /^[0-9]{6}$/.test(code) ? code : null;
  } catch {
    return null;
  }
}

export function saveLastRoom(code: string | null): void {
  try {
    if (!code) localStorage.removeItem(KEYS.LAST_ROOM);
    else localStorage.setItem(KEYS.LAST_ROOM, code);
  } catch {
    // ignore
  }
}

export function clearAllLocalData(): void {
  try {
    Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}
