export type Language = 'sk' | 'en';

export type CategoryId =
  | 'classic'
  | 'never'
  | 'likely'
  | 'truth_or_dare'
  | 'spicy'
  | 'crazy'
  | 'rather'
  | 'knows_me'
  | 'quick_fire'
  | 'secret'
  | 'rules'
  | 'minigames'
  | 'nye'
  | 'mixed';

export type PlayableCategoryId = Exclude<CategoryId, 'mixed'>;

export type IntensityLevel = 'chill' | 'party' | 'wild' | 'spicy' | 'chaos';

export type DrinkMode = 'alcohol' | 'alcohol_free' | 'mixed';

export type CardType =
  | 'prompt'
  | 'question'
  | 'dare'
  | 'vote'
  | 'choice'
  | 'rule'
  | 'secret'
  | 'toast'
  | 'water_break'
  | 'minigame'
  | 'quick_fire';

export type InteractionType =
  | 'flip'
  | 'vote_player'
  | 'vote_options'
  | 'timer'
  | 'secret_mission'
  | 'truth_or_dare'
  | 'minigame';

export type VisibilityRule = 'all' | 'active_player' | 'target_only';

export type MiniGameId =
  | 'reaction'
  | 'rps'
  | 'dice'
  | 'coin'
  | 'emoji'
  | 'memory'
  | 'quiz'
  | 'association'
  | 'countdown'
  | 'guess_player'
  | 'roulette'
  | 'two_truths';

export interface GameCard {
  id: string;
  category: PlayableCategoryId;
  type: CardType;
  sk: string;
  en: string;
  altSk?: string; // Alcohol-free or dare alternative
  altEn?: string;
  optionASk?: string;
  optionAEn?: string;
  optionBSk?: string;
  optionBEn?: string;
  intensity: IntensityLevel;
  minPlayers: number;
  timerSeconds?: number;
  interactionType: InteractionType;
  visibility: VisibilityRule;
  isDrinking?: boolean;
  waterBreak?: boolean;
  miniGameId?: MiniGameId;
  isCustom?: boolean;
  enabled?: boolean;
  createdBy?: string;
}

export interface CategoryMeta {
  id: CategoryId;
  nameSk: string;
  nameEn: string;
  descSk: string;
  descEn: string;
  accent: string;
  gradient: string;
  border: string;
  icon: string;
  adultOnly?: boolean;
}

export interface Player {
  id: string;
  name: string;
  avatar: string;
  color: string;
  emoji: string;
  preferredLang: Language;
  isHost: boolean;
  isReady: boolean;
  isOnline: boolean;
  score: number;
  completedChallenges: number;
  miniGameWins: number;
  secretsCompleted: number;
  predictionsCorrect: number;
  optOutCategories?: PlayableCategoryId[];
  joinedAt: number;
  lastSeenAt: number;
}

export interface GameSettings {
  categories: PlayableCategoryId[];
  intensity: IntensityLevel;
  drinkMode: DrinkMode;
  votingDuration: number; // seconds
  autoAdvance: boolean;
  maxRounds: number;
  scoringEnabled: boolean;
  anonymousVoting: boolean;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  animationsEnabled: boolean;
  ageConfirmed: boolean;
}

export interface ActiveVoteState {
  sessionId: string;
  status: 'idle' | 'open' | 'revealed';
  mode: 'player' | 'options';
  questionSk: string;
  questionEn: string;
  options?: { id: string; labelSk: string; labelEn: string }[];
  endsAt: number;
  anonymous: boolean;
}

export interface WheelOutcome {
  id: string;
  type:
    | 'random_player'
    | 'random_category'
    | 'truth'
    | 'dare'
    | 'group_challenge'
    | 'secret_mission'
    | 'optional_toast'
    | 'bonus_points'
    | 'water_break'
    | 'mystery_card';
  labelSk: string;
  labelEn: string;
  color: string;
  resultDetailSk?: string;
  resultDetailEn?: string;
  targetPlayerId?: string;
  targetPlayerName?: string;
  angle: number;
  spunAt: number;
}

export interface ActiveMissionMeta {
  missionId: string;
  targetPlayerId: string;
  targetPlayerName: string;
  status: 'active' | 'completed' | 'cancelled';
  createdAt: number;
}

export interface SecretMissionDoc {
  missionId: string;
  roomId: string;
  targetPlayerId: string;
  targetPlayerName: string;
  textSk: string;
  textEn: string;
  points: number;
  status: 'active' | 'completed' | 'cancelled';
  createdBy: string;
  createdAt: unknown;
}

export interface EmojiReaction {
  playerId: string;
  playerName: string;
  emoji: string;
  sentAt: number;
}

export type ActiveGameView = 'card' | 'vote' | 'wheel' | 'secret' | 'minigame';

export interface MultiplayerRoom {
  roomCode: string;
  hostId: string;
  status: 'lobby' | 'playing' | 'paused' | 'finished';
  locked: boolean;
  categories: PlayableCategoryId[];
  intensity: IntensityLevel;
  drinkMode: DrinkMode;
  votingDuration: number;
  autoAdvance: boolean;
  maxRounds: number;
  scoringEnabled: boolean;
  anonymousVoting: boolean;
  round: number;
  activePlayerId: string;
  secondaryPlayerId: string;
  currentCardId: string;
  currentCardCustom?: {
    id: string;
    category: PlayableCategoryId;
    sk: string;
    en: string;
    intensity: IntensityLevel;
    timerSeconds?: number;
    type: CardType;
  } | null;
  cardFlipped: boolean;
  cardStartedAt: number;
  cardTimerSeconds: number;
  usedCardIds: string[];
  activeRuleSk: string;
  activeRuleEn: string;
  activeRuleRoundsLeft: number;
  activeView: ActiveGameView;
  activeMiniGame: MiniGameId | '';
  miniGameSeed: number;
  wheelOutcome?: WheelOutcome | null;
  activeMission?: ActiveMissionMeta | null;
  vote?: ActiveVoteState | null;
  skipRequests: string[];
  startedAt: number;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface LocalGameSession {
  players: Player[];
  settings: GameSettings;
  round: number;
  activePlayerIndex: number;
  secondaryPlayerIndex: number;
  deckIds: string[];
  usedCardIds: string[];
  currentCard: GameCard | null;
  cardFlipped: boolean;
  activeRule: { sk: string; en: string; roundsLeft: number } | null;
  startedAt: number;
  status: 'playing' | 'paused' | 'finished';
  completedCount: number;
  skippedCount: number;
  lastUpdatedAt: number;
}

export type ScreenId =
  | 'splash'
  | 'language'
  | 'home'
  | 'mode_select'
  | 'player_setup'
  | 'categories'
  | 'intensity'
  | 'create_room'
  | 'join_room'
  | 'lobby'
  | 'game'
  | 'voting'
  | 'wheel'
  | 'secret_mission'
  | 'minigames'
  | 'custom_cards'
  | 'leaderboard'
  | 'summary'
  | 'settings'
  | 'how_to_play'
  | 'reconnecting'
  | 'privacy';
