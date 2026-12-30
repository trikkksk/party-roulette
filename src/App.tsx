import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Gamepad2,
  Globe,
  Layers,
  LogIn,
  Play,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  WifiOff,
} from 'lucide-react';
import {
  ActiveVoteState,
  EmojiReaction,
  GameCard,
  GameSettings,
  Language,
  LocalGameSession,
  MiniGameId,
  MultiplayerRoom,
  Player,
  ScreenId,
  SecretMissionDoc,
  WheelOutcome,
} from './types/game';
import { getT } from './i18n/translations';
import { AVATARS, createColor, PROFILE_COLORS } from './data/avatars';
import {
  BUILT_IN_CARDS,
  filterPlayableCards,
  getCardById,
  shuffleCards,
} from './data/cards';
import {
  auth,
  ensureGuestOrUserAuth,
  onAuthStateChanged,
  signInWithGoogle,
  testConnection,
  User,
} from './services/firebase';
import {
  awardPlayerPoints,
  buildCardPayloadForRoom,
  claimHostIfDisconnected,
  createMultiplayerRoom,
  deleteCustomCardFromCloud,
  joinMultiplayerRoom,
  kickPlayer,
  launchMiniGame,
  leaveRoom,
  resolveSecretMission,
  saveCustomCardToCloud,
  sendEmojiReaction,
  sendSecretMission,
  startMultiplayerVote,
  submitSkipRequest,
  submitVote,
  subscribeMySecretMissions,
  subscribePlayers,
  subscribeReactions,
  subscribeRoom,
  subscribeVotes,
  syncWheelSpin,
  transferHost,
  updatePlayerSelf,
  updateRoomCategories,
  updateRoomState,
  VoteRecord,
} from './services/multiplayer';
import {
  clearAllLocalData,
  loadCustomCards,
  loadLanguage,
  loadLastRoom,
  loadLocalSession,
  loadProfile,
  loadSettings,
  saveCustomCards,
  saveLanguage,
  saveLastRoom,
  saveLocalSession,
  saveProfile,
  saveSettings,
} from './services/storage';
import { soundFX, triggerHaptic } from './services/audio';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { AmbientBackground } from './components/AmbientBackground';
import { PWAInstallButton } from './components/PWAInstallButton';
import { AuthBanner } from './components/AuthBanner';
import { LobbyView } from './components/LobbyView';
import { GameStage } from './components/GameStage';
import { WheelOfFortune } from './components/WheelOfFortune';
import { VotingPanel } from './components/VotingPanel';
import { SecretMissionPanel } from './components/SecretMissionPanel';
import { MiniGamesHub } from './components/MiniGamesHub';
import { CustomCardsEditor } from './components/CustomCardsEditor';
import { LeaderboardSummary } from './components/LeaderboardSummary';
import {
  CategoriesView,
  HowToPlayView,
  IntensityView,
  PlayerSetupView,
  PrivacyView,
  SettingsView,
} from './components/SetupScreens';
import { SECRET_CARDS } from './data/cards/part3';

const APP_ICON = '/src/assets/images/party_roulette_icon_1798669313113.jpg';

export default function App() {
  const isOnline = useOnlineStatus();

  const initialLang = loadLanguage();
  const [lang, setLangState] = useState<Language>(initialLang ?? 'en');
  const [screen, setScreen] = useState<ScreenId>('splash');
  const [prevScreen, setPrevScreen] = useState<ScreenId>('home');
  const [settings, setSettingsState] = useState<GameSettings>(() => loadSettings());
  const [customCards, setCustomCardsState] = useState<GameCard[]>(() => loadCustomCards());
  const [profile, setProfileState] = useState(() => loadProfile());

  // Auth state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [needsGoogleFallback, setNeedsGoogleFallback] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Single Device state
  const [savedLocal, setSavedLocal] = useState<LocalGameSession | null>(() => loadLocalSession());
  const [localPlayers, setLocalPlayers] = useState<Player[]>(() => {
    const saved = loadLocalSession();
    if (saved && saved.players.length >= 2) return saved.players;
    const now = Date.now();
    return [
      { id: 'local_1', name: 'Player 1', avatar: '🦊', color: createColor(0), emoji: '🔥', preferredLang: initialLang ?? 'en', isHost: true, isReady: true, isOnline: true, score: 0, completedChallenges: 0, miniGameWins: 0, secretsCompleted: 0, predictionsCorrect: 0, joinedAt: now, lastSeenAt: now },
      { id: 'local_2', name: 'Player 2', avatar: '🐼', color: createColor(1), emoji: '⚡', preferredLang: initialLang ?? 'en', isHost: false, isReady: true, isOnline: true, score: 0, completedChallenges: 0, miniGameWins: 0, secretsCompleted: 0, predictionsCorrect: 0, joinedAt: now + 1, lastSeenAt: now },
    ];
  });
  const [localSession, setLocalSession] = useState<LocalGameSession | null>(null);
  const [localMission, setLocalMission] = useState<{ target: Player; textSk: string; textEn: string; status: 'active' | 'completed' | 'cancelled' } | null>(null);
  const [localReactions, setLocalReactions] = useState<EmojiReaction[]>([]);
  const [localVoteState, setLocalVoteState] = useState<ActiveVoteState | null>(null);
  const [localMiniGame, setLocalMiniGame] = useState<MiniGameId | ''>('');
  const [setupFlow, setSetupFlow] = useState<'single' | 'multi' | 'settings'>('single');

  // Multiplayer state
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<MultiplayerRoom | null>(null);
  const [roomPlayers, setRoomPlayers] = useState<Player[]>([]);
  const [roomVotes, setRoomVotes] = useState<VoteRecord[]>([]);
  const [roomReactions, setRoomReactions] = useState<EmojiReaction[]>([]);
  const [myMissions, setMyMissions] = useState<SecretMissionDoc[]>([]);
  const [roomBusy, setRoomBusy] = useState(false);
  const [roomError, setRoomError] = useState('');
  const [toast, setToast] = useState('');

  const lastViewRef = useRef<string>('');
  const isMultiplayer = !!activeRoomCode && !!room;
  const myUid = user?.uid ?? '';
  const isHost = isMultiplayer ? room?.hostId === myUid : true;
  const t = getT(lang);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 2800);
  }, []);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    saveLanguage(next);
    if (activeRoomCode && auth.currentUser?.uid) {
      updatePlayerSelf(activeRoomCode, auth.currentUser.uid, { preferredLang: next }).catch(() => {});
    }
  }, [activeRoomCode]);

  const updateSettings = useCallback((next: GameSettings) => {
    setSettingsState(next);
    saveSettings(next);
  }, []);

  const updateProfile = useCallback((next: typeof profile) => {
    setProfileState(next);
    saveProfile(next);
  }, []);

  const navigate = useCallback((next: ScreenId) => {
    setPrevScreen(screen);
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [screen]);

  // Apply reduced motion preference toggle
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', !settings.animationsEnabled);
  }, [settings.animationsEnabled]);

  // Initial Firebase connection test + auth listener + URL room param
  useEffect(() => {
    testConnection().catch(() => {});
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });

    // Check URL invite param (?room=123456)
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get('room');
    const storedRoom = loadLastRoom();

    const splashTimer = setTimeout(() => {
      if (inviteCode && /^[0-9]{6}$/.test(inviteCode)) {
        setRoomCodeInput(inviteCode);
        setScreen('join_room');
      } else if (!initialLang) {
        setScreen('language');
      } else {
        setScreen('home');
        if (storedRoom) {
          setRoomCodeInput(storedRoom);
        }
      }
    }, 1150);

    return () => {
      unsub();
      clearTimeout(splashTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Firestore real-time subscriptions for active multiplayer room
  useEffect(() => {
    if (!authReady || !user || !activeRoomCode) return;

    const unsubRoom = subscribeRoom(
      activeRoomCode,
      (r) => {
        if (!r) {
          showToast(t.errors.notFound);
          setActiveRoomCode(null);
          setRoom(null);
          saveLastRoom(null);
          setScreen('home');
          return;
        }
        setRoom(r);
        // Sync screen automatically with room lifecycle
        if (r.status === 'lobby') {
          setScreen((cur) => (cur === 'categories' ? cur : 'lobby'));
        } else if (r.status === 'finished') {
          setScreen('summary');
        } else if (r.status === 'playing' || r.status === 'paused') {
          const viewKey = `${r.activeView}_${r.round}_${r.activeMiniGame}_${r.vote?.sessionId ?? ''}`;
          if (viewKey !== lastViewRef.current) {
            lastViewRef.current = viewKey;
            setScreen((cur) => {
              if (cur === 'leaderboard' || cur === 'settings' || cur === 'privacy') return cur;
              if (r.activeView === 'wheel') return 'wheel';
              if (r.activeView === 'vote') return 'voting';
              if (r.activeView === 'secret') return 'secret_mission';
              if (r.activeView === 'minigame') return 'minigames';
              return 'game';
            });
          }
        }
      },
      () => {
        setScreen('reconnecting');
      }
    );

    const unsubPlayers = subscribePlayers(activeRoomCode, (list) => {
      setRoomPlayers(list);
      // Host migration check if host document vanished
      if (list.length > 0 && room && !list.some((p) => p.id === room.hostId)) {
        const earliest = [...list].sort((a, b) => a.joinedAt - b.joinedAt)[0];
        if (earliest.id === user.uid) {
          claimHostIfDisconnected(activeRoomCode, user.uid).catch(() => {});
        }
      }
    });

    const unsubReactions = subscribeReactions(activeRoomCode, setRoomReactions);
    const unsubMissions = subscribeMySecretMissions(activeRoomCode, user.uid, setMyMissions);

    return () => {
      unsubRoom();
      unsubPlayers();
      unsubReactions();
      unsubMissions();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid, activeRoomCode]);

  // Votes real-time subscription tied to active vote session
  useEffect(() => {
    if (!authReady || !user || !activeRoomCode || !room?.vote?.sessionId) {
      setRoomVotes([]);
      return;
    }
    return subscribeVotes(activeRoomCode, room.vote.sessionId, setRoomVotes);
  }, [authReady, user, activeRoomCode, room?.vote?.sessionId]);

  // Presence heartbeat (every 45s while inside room, quota-friendly)
  useEffect(() => {
    if (!activeRoomCode || !user) return;
    const ping = () => {
      updatePlayerSelf(activeRoomCode, user.uid, { isOnline: true, lastSeenAt: Date.now() }).catch(() => {});
    };
    const id = setInterval(ping, 45_000);
    return () => clearInterval(id);
  }, [activeRoomCode, user]);

  // Persist local Single Device game automatically
  useEffect(() => {
    if (localSession && localSession.status !== 'finished') {
      saveLocalSession(localSession);
      setSavedLocal(localSession);
    }
  }, [localSession]);

  // Ensure auth helper for multiplayer flows
  const ensureAuth = async (): Promise<User | null> => {
    setAuthBusy(true);
    setAuthError('');
    try {
      const res = await ensureGuestOrUserAuth();
      if (res.user) {
        setNeedsGoogleFallback(false);
        return res.user;
      }
      if (res.needsGoogleFallback) {
        setNeedsGoogleFallback(true);
      }
      return null;
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : t.errors.authRequired);
      return null;
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      const u = await signInWithGoogle();
      setUser(u);
      setNeedsGoogleFallback(false);
      showToast(`${t.signedInAs} ${u.displayName || u.email || 'Player'}`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : t.errors.authRequired);
    } finally {
      setAuthBusy(false);
    }
  };

  // --- SINGLE DEVICE GAME ACTIONS ---
  const startLocalGame = () => {
    const pool = filterPlayableCards({
      categories: settings.categories,
      intensity: settings.intensity,
      drinkMode: settings.drinkMode,
      playerCount: localPlayers.length,
      ageConfirmed: settings.ageConfirmed,
      customCards,
    });
    const shuffled = shuffleCards(pool);
    const first = shuffled[0] ?? BUILT_IN_CARDS[0];
    const freshPlayers = localPlayers.map((p) => ({
      ...p,
      score: 0,
      completedChallenges: 0,
      miniGameWins: 0,
      secretsCompleted: 0,
      predictionsCorrect: 0,
    }));
    setLocalPlayers(freshPlayers);
    const session: LocalGameSession = {
      players: freshPlayers,
      settings,
      round: 1,
      activePlayerIndex: 0,
      secondaryPlayerIndex: freshPlayers.length > 1 ? 1 : 0,
      deckIds: shuffled.map((c) => c.id),
      usedCardIds: [first.id],
      currentCard: first,
      cardFlipped: false,
      activeRule: null,
      startedAt: Date.now(),
      status: 'playing',
      completedCount: 0,
      skippedCount: 0,
      lastUpdatedAt: Date.now(),
    };
    setLocalSession(session);
    saveLocalSession(session);
    setSavedLocal(session);
    setScreen('game');
  };

  const advanceLocalCard = (didComplete: boolean, didSkip: boolean) => {
    if (!localSession) return;
    soundFX.flip(settings.soundEnabled);
    triggerHaptic(settings.vibrationEnabled, didComplete ? [20, 30] : 15);

    const updatedPlayers = localSession.players.map((p, idx) => {
      if (didComplete && idx === localSession.activePlayerIndex) {
        return {
          ...p,
          score: settings.scoringEnabled ? p.score + 10 : p.score,
          completedChallenges: p.completedChallenges + 1,
        };
      }
      return p;
    });

    if (localSession.round >= settings.maxRounds) {
      const finished: LocalGameSession = {
        ...localSession,
        players: updatedPlayers,
        status: 'finished',
        completedCount: localSession.completedCount + (didComplete ? 1 : 0),
        skippedCount: localSession.skippedCount + (didSkip ? 1 : 0),
      };
      setLocalSession(finished);
      saveLocalSession(null);
      setSavedLocal(null);
      setScreen('summary');
      return;
    }

    const used = new Set(localSession.usedCardIds);
    const remainingIds = localSession.deckIds.filter((id) => !used.has(id));
    let nextDeckIds = localSession.deckIds;
    let nextId = remainingIds[0];

    if (!nextId) {
      const pool = shuffleCards(
        filterPlayableCards({
          categories: settings.categories,
          intensity: settings.intensity,
          drinkMode: settings.drinkMode,
          playerCount: updatedPlayers.length,
          ageConfirmed: settings.ageConfirmed,
          customCards,
        })
      );
      nextDeckIds = pool.map((c) => c.id);
      nextId = nextDeckIds[0];
      used.clear();
    }

    const nextCard = getCardById(nextId, customCards) ?? BUILT_IN_CARDS[0];
    const nextIdx = (localSession.activePlayerIndex + 1) % updatedPlayers.length;
    const secIdx = updatedPlayers.length > 1 ? (nextIdx + 1) % updatedPlayers.length : 0;

    let nextRule = localSession.activeRule
      ? { ...localSession.activeRule, roundsLeft: localSession.activeRule.roundsLeft - 1 }
      : null;
    if (nextRule && nextRule.roundsLeft <= 0) nextRule = null;
    if (nextCard.type === 'rule') {
      nextRule = { sk: nextCard.sk, en: nextCard.en, roundsLeft: 4 };
    } else if (nextCard.id === 'rl35') {
      nextRule = null;
    }

    setLocalSession({
      ...localSession,
      players: updatedPlayers,
      round: localSession.round + 1,
      activePlayerIndex: nextIdx,
      secondaryPlayerIndex: secIdx,
      deckIds: nextDeckIds,
      usedCardIds: [...Array.from(used), nextCard.id],
      currentCard: nextCard,
      cardFlipped: false,
      activeRule: nextRule,
      completedCount: localSession.completedCount + (didComplete ? 1 : 0),
      skippedCount: localSession.skippedCount + (didSkip ? 1 : 0),
      lastUpdatedAt: Date.now(),
    });
  };

  // --- MULTIPLAYER ROOM ACTIONS ---
  const handleCreateRoom = async () => {
    setRoomBusy(true);
    setRoomError('');
    try {
      const u = await ensureAuth();
      if (!u) return;
      const code = await createMultiplayerRoom({
        uid: u.uid,
        hostName: profile.name.trim() || u.displayName || (lang === 'sk' ? 'Hostiteľ' : 'Host'),
        avatar: profile.avatar,
        color: profile.color,
        emoji: profile.emoji,
        lang,
        settings,
      });
      setActiveRoomCode(code);
      saveLastRoom(code);
      setScreen('lobby');
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : t.errors.createFailed);
    } finally {
      setRoomBusy(false);
    }
  };

  const handleJoinRoom = async () => {
    const code = roomCodeInput.replace(/\D/g, '').slice(0, 6);
    if (code.length !== 6) {
      setRoomError(t.errors.invalidCode);
      return;
    }
    setRoomBusy(true);
    setRoomError('');
    try {
      const u = await ensureAuth();
      if (!u) return;
      const res = await joinMultiplayerRoom({
        roomCode: code,
        uid: u.uid,
        name: profile.name.trim() || u.displayName || (lang === 'sk' ? 'Hráč' : 'Player'),
        avatar: profile.avatar,
        color: profile.color,
        emoji: profile.emoji,
        lang,
      });
      if (!res.ok) {
        setRoomError(t.errors[res.errorKey || 'notFound']);
        return;
      }
      setActiveRoomCode(code);
      saveLastRoom(code);
      setScreen('lobby');
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : t.errors.networkError);
    } finally {
      setRoomBusy(false);
    }
  };

  const pickNextRemoteCard = useCallback((r: MultiplayerRoom, players: Player[]) => {
    const pool = filterPlayableCards({
      categories: r.categories,
      intensity: r.intensity,
      drinkMode: r.drinkMode,
      playerCount: players.length,
      ageConfirmed: settings.ageConfirmed || r.intensity === 'spicy' || r.categories.includes('spicy'),
      customCards,
      excludeIds: r.usedCardIds,
    });
    const nextCard = shuffleCards(pool)[0] ?? BUILT_IN_CARDS[0];
    return nextCard;
  }, [customCards, settings.ageConfirmed]);

  const startMultiplayerGame = async () => {
    if (!activeRoomCode || !room) return;
    const first = pickNextRemoteCard(room, roomPlayers);
    const p1 = roomPlayers[0]?.id || myUid;
    const p2 = roomPlayers[1]?.id || p1;
    await updateRoomState(activeRoomCode, {
      status: 'playing',
      round: 1,
      activePlayerId: p1,
      secondaryPlayerId: p2,
      ...buildCardPayloadForRoom(first),
      cardFlipped: false,
      cardStartedAt: Date.now(),
      cardTimerSeconds: first.timerSeconds ?? 0,
      usedCardIds: [first.id],
      activeView: 'card',
      skipRequests: [],
      startedAt: Date.now(),
    });
  };

  const advanceRemoteCard = async (didComplete: boolean) => {
    if (!activeRoomCode || !room || !isHost) return;
    soundFX.flip(settings.soundEnabled);
    triggerHaptic(settings.vibrationEnabled, didComplete ? [20, 30] : 15);

    if (didComplete && room.scoringEnabled && room.activePlayerId) {
      awardPlayerPoints(activeRoomCode, room.activePlayerId, 10, 'completedChallenges').catch(() => {});
    }

    if (room.round >= room.maxRounds) {
      await updateRoomState(activeRoomCode, { status: 'finished', activeView: 'card' });
      return;
    }

    const nextCard = pickNextRemoteCard(room, roomPlayers);
    const curIdx = roomPlayers.findIndex((p) => p.id === room.activePlayerId);
    const nextIdx = roomPlayers.length > 0 ? (curIdx + 1) % roomPlayers.length : 0;
    const secIdx = roomPlayers.length > 1 ? (nextIdx + 1) % roomPlayers.length : 0;

    let ruleSk = room.activeRuleSk;
    let ruleEn = room.activeRuleEn;
    let roundsLeft = Math.max(0, room.activeRuleRoundsLeft - 1);
    if (roundsLeft === 0) { ruleSk = ''; ruleEn = ''; }
    if (nextCard.type === 'rule') {
      ruleSk = nextCard.sk;
      ruleEn = nextCard.en;
      roundsLeft = 4;
    } else if (nextCard.id === 'rl35') {
      ruleSk = ''; ruleEn = ''; roundsLeft = 0;
    }

    const used = [...room.usedCardIds, nextCard.id].slice(-550);

    await updateRoomState(activeRoomCode, {
      round: room.round + 1,
      activePlayerId: roomPlayers[nextIdx]?.id || myUid,
      secondaryPlayerId: roomPlayers[secIdx]?.id || myUid,
      ...buildCardPayloadForRoom(nextCard),
      cardFlipped: false,
      cardStartedAt: Date.now(),
      cardTimerSeconds: nextCard.timerSeconds ?? 0,
      usedCardIds: used,
      activeRuleSk: ruleSk,
      activeRuleEn: ruleEn,
      activeRuleRoundsLeft: roundsLeft,
      activeView: 'card',
      skipRequests: [],
    });
  };

  // Current card resolution (Multiplayer OR Single Device)
  const currentCard: GameCard | null = useMemo(() => {
    if (isMultiplayer && room) {
      if (room.currentCardCustom) {
        return {
          ...room.currentCardCustom,
          minPlayers: 2,
          interactionType: 'flip',
          visibility: 'all',
          isCustom: true,
        };
      }
      return getCardById(room.currentCardId, customCards) ?? null;
    }
    return localSession?.currentCard ?? null;
  }, [isMultiplayer, room, localSession, customCards]);

  const activePlayersList = isMultiplayer ? roomPlayers : localSession?.players ?? localPlayers;
  const activePlayerObj = isMultiplayer
    ? roomPlayers.find((p) => p.id === room?.activePlayerId) ?? roomPlayers[0] ?? null
    : localSession?.players[localSession.activePlayerIndex] ?? null;

  const secondaryPlayerId = isMultiplayer
    ? room?.secondaryPlayerId
    : localSession?.players[localSession.secondaryPlayerIndex]?.id;

  // Custom cards persistence helper
  const saveCustomCard = (card: GameCard) => {
    setCustomCardsState((prev) => {
      const exists = prev.some((c) => c.id === card.id);
      const next = exists ? prev.map((c) => (c.id === card.id ? card : c)) : [card, ...prev];
      saveCustomCards(next);
      return next;
    });
    if (user && !user.isAnonymous) {
      saveCustomCardToCloud(user.uid, card).catch(() => {});
    }
  };

  const deleteCustomCard = (id: string) => {
    setCustomCardsState((prev) => {
      const next = prev.filter((c) => c.id !== id);
      saveCustomCards(next);
      return next;
    });
    if (user && !user.isAnonymous) {
      deleteCustomCardFromCloud(user.uid, id).catch(() => {});
    }
  };

  const importCustomCards = (cards: GameCard[]) => {
    setCustomCardsState((prev) => {
      const map = new Map(prev.map((c) => [c.id, c]));
      cards.forEach((c) => map.set(c.id, c));
      const next = Array.from(map.values());
      saveCustomCards(next);
      return next;
    });
  };

  const openContextualVoting = () => {
    if (isMultiplayer && room && activeRoomCode) {
      const mode = currentCard?.type === 'choice' ? 'options' : 'player';
      const voteObj: ActiveVoteState = {
        sessionId: `v_${Date.now()}`,
        status: 'open',
        mode,
        questionSk: currentCard?.sk || 'Kto by sa najskôr stratil na párty?',
        questionEn: currentCard?.en || 'Who is most likely to get lost at a party?',
        options:
          mode === 'options'
            ? [
                { id: 'A', labelSk: currentCard?.optionASk || 'Možnosť A', labelEn: currentCard?.optionAEn || 'Option A' },
                { id: 'B', labelSk: currentCard?.optionBSk || 'Možnosť B', labelEn: currentCard?.optionBEn || 'Option B' },
              ]
            : undefined,
        endsAt: Date.now() + (room.votingDuration || 25) * 1000,
        anonymous: room.anonymousVoting,
      };
      if (isHost) {
        startMultiplayerVote(activeRoomCode, voteObj).catch(() => {});
      }
      setScreen('voting');
    } else {
      const mode = currentCard?.type === 'choice' ? 'options' : 'player';
      setLocalVoteState({
        sessionId: `lv_${Date.now()}`,
        status: 'open',
        mode,
        questionSk: currentCard?.sk || 'Kto by najskôr zaspal pred polnocou?',
        questionEn: currentCard?.en || 'Who is most likely to fall asleep before midnight?',
        options:
          mode === 'options'
            ? [
                { id: 'A', labelSk: currentCard?.optionASk || 'Možnosť A', labelEn: currentCard?.optionAEn || 'Option A' },
                { id: 'B', labelSk: currentCard?.optionBSk || 'Možnosť B', labelEn: currentCard?.optionBEn || 'Option B' },
              ]
            : undefined,
        endsAt: Date.now() + settings.votingDuration * 1000,
        anonymous: settings.anonymousVoting,
      });
      setScreen('voting');
    }
  };

  // --- RENDER SCREENS ---
  const renderContent = () => {
    switch (screen) {
      case 'splash':
        return (
          <div className="flex min-h-[100dvh] flex-col items-center justify-center p-6 text-center">
            <img
              src={APP_ICON}
              alt="PARTY ROULETTE"
              className="h-28 w-28 rounded-3xl shadow-[0_0_60px_rgba(236,72,153,0.45)] ring-2 ring-purple-400/40"
            />
            <h1 className="font-display mt-6 bg-gradient-to-r from-purple-300 via-fuchsia-300 to-sky-300 bg-clip-text text-4xl font-extrabold tracking-tight text-transparent sm:text-5xl">
              {t.appName}
            </h1>
            <p className="mt-2 text-sm text-slate-300">SK · EN</p>
          </div>
        );

      case 'language':
        return (
          <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col items-center justify-center gap-6 px-6 text-center">
            <img src={APP_ICON} alt="PARTY ROULETTE" className="h-20 w-20 rounded-2xl ring-1 ring-white/20" />
            <div>
              <h1 className="font-display text-3xl font-extrabold text-white">{t.selectLanguage}</h1>
              <p className="mt-2 text-sm text-slate-300">{t.languageSubtitle}</p>
            </div>
            <div className="grid w-full grid-cols-1 gap-3">
              <button
                type="button"
                onClick={() => { setLang('sk'); setScreen('home'); }}
                className="glass-panel-strong flex min-h-[68px] items-center justify-between rounded-2xl px-6 text-left transition hover:border-purple-400/60"
              >
                <span className="font-display text-xl font-bold text-white">Slovenčina</span>
                <span className="font-mono text-sm font-bold text-purple-300">SK</span>
              </button>
              <button
                type="button"
                onClick={() => { setLang('en'); setScreen('home'); }}
                className="glass-panel-strong flex min-h-[68px] items-center justify-between rounded-2xl px-6 text-left transition hover:border-sky-400/60"
              >
                <span className="font-display text-xl font-bold text-white">English</span>
                <span className="font-mono text-sm font-bold text-sky-300">EN</span>
              </button>
            </div>
          </div>
        );

      case 'home':
        return (
          <div className="mx-auto flex min-h-[100dvh] w-full max-w-6xl flex-col px-4 pb-safe pt-safe sm:px-8">
            {/* Clean 3-zone top bar */}
            <header className="flex items-center justify-between gap-4 py-3">
              <span className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
                {t.appName}
              </span>
              <nav className="hidden items-center gap-6 text-sm font-medium text-slate-300 md:flex">
                <button type="button" onClick={() => { setSetupFlow('settings'); navigate('categories'); }} className="hover:text-white whitespace-nowrap shrink-0">
                  {t.categories}
                </button>
                <button type="button" onClick={() => navigate('custom_cards')} className="hover:text-white whitespace-nowrap shrink-0">
                  {t.customCards}
                </button>
                <button type="button" onClick={() => navigate('how_to_play')} className="hover:text-white whitespace-nowrap shrink-0">
                  {t.howToPlay}
                </button>
                <button type="button" onClick={() => navigate('settings')} className="hover:text-white whitespace-nowrap shrink-0">
                  {t.settings}
                </button>
              </nav>
              <div className="flex items-center gap-2 shrink-0">
                <PWAInstallButton lang={lang} compact />
                <button
                  type="button"
                  onClick={() => setLang(lang === 'sk' ? 'en' : 'sk')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold uppercase text-white hover:bg-white/10 whitespace-nowrap"
                >
                  <Globe className="h-3.5 w-3.5 text-fuchsia-300" />
                  <span>{lang}</span>
                </button>
              </div>
            </header>

            {/* Hero Split (expands smoothly on desktop!) */}
            <main className="my-auto grid grid-cols-1 items-center gap-8 py-6 lg:grid-cols-12 lg:gap-12">
              <div className="space-y-6 lg:col-span-7">
                <div className="flex items-center gap-3">
                  <img
                    src={APP_ICON}
                    alt="PARTY ROULETTE"
                    className="h-14 w-14 rounded-2xl shadow-[0_0_32px_rgba(168,85,247,0.45)] ring-1 ring-purple-400/40"
                  />
                  <span className="text-xs font-semibold text-fuchsia-300">
                    {BUILT_IN_CARDS.length}+ {lang === 'sk' ? 'kariet · 12 minihier · SK & EN' : 'cards · 12 mini-games · SK & EN'}
                  </span>
                </div>

                <h1 className="font-display bg-gradient-to-br from-white via-purple-100 to-fuchsia-300 bg-clip-text text-5xl font-extrabold leading-[1.03] tracking-tight text-transparent sm:text-6xl">
                  {t.appName}
                </h1>
                <p className="max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
                  {t.tagline}
                </p>

                {savedLocal && (
                  <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/35 p-3.5">
                    <span className="text-sm font-semibold text-emerald-200">
                      {t.savedGameBanner} ({t.round} {savedLocal.round})
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setLocalSession(savedLocal);
                          setLocalPlayers(savedLocal.players);
                          setScreen('game');
                        }}
                        className="min-h-[38px] rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white"
                      >
                        {t.continueLocal}
                      </button>
                      <button
                        type="button"
                        onClick={() => { saveLocalSession(null); setSavedLocal(null); }}
                        className="min-h-[38px] rounded-xl bg-white/10 px-3 text-xs font-semibold text-slate-300"
                      >
                        {t.discardLocal}
                      </button>
                    </div>
                  </div>
                )}

                {/* Primary CTAs */}
                <div className="flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => navigate('mode_select')}
                    className="btn-neon inline-flex min-h-[58px] flex-1 items-center justify-center gap-2.5 rounded-2xl px-7 text-base font-extrabold text-white"
                  >
                    <Play className="h-5 w-5" />
                    <span>{t.playNow}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setRoomError(''); navigate('join_room'); }}
                    className="inline-flex min-h-[58px] items-center justify-center gap-2 rounded-2xl border border-sky-400/40 bg-sky-500/15 px-6 text-base font-bold text-sky-100 hover:bg-sky-500/25"
                  >
                    <LogIn className="h-5 w-5" />
                    <span>{t.joinRoom}</span>
                  </button>
                </div>

                {/* Age Confirmation Inline Switch */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => updateSettings({ ...settings, ageConfirmed: !settings.ageConfirmed })}
                    className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition ${
                      settings.ageConfirmed
                        ? 'border-rose-400/45 bg-rose-500/15 text-rose-200'
                        : 'border-white/12 bg-white/5 text-slate-300'
                    }`}
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>{settings.ageConfirmed ? t.ageConfirmed : t.ageUnder}</span>
                  </button>
                </div>
              </div>

              {/* Action Deck Grid */}
              <div className="grid grid-cols-2 gap-3 lg:col-span-5">
                <HomeTile
                  icon={<Smartphone className="h-6 w-6 text-purple-300" />}
                  title={t.singleDevice}
                  subtitle={lang === 'sk' ? '2–30 hráčov offline' : '2–30 players offline'}
                  onClick={() => { setSetupFlow('single'); navigate('player_setup'); }}
                />
                <HomeTile
                  icon={<Users className="h-6 w-6 text-fuchsia-300" />}
                  title={t.createRoom}
                  subtitle={lang === 'sk' ? 'Kód + QR pozvánka' : 'Code + QR invite'}
                  onClick={() => { setRoomError(''); navigate('create_room'); }}
                />
                <HomeTile
                  icon={<Layers className="h-6 w-6 text-sky-300" />}
                  title={t.categories}
                  subtitle={lang === 'sk' ? '14 herných balíčkov' : '14 curated decks'}
                  onClick={() => { setSetupFlow('settings'); navigate('categories'); }}
                />
                <HomeTile
                  icon={<Sparkles className="h-6 w-6 text-emerald-300" />}
                  title={t.customCards}
                  subtitle={`${customCards.length} ${lang === 'sk' ? 'vlastných' : 'saved'} · AI`}
                  onClick={() => navigate('custom_cards')}
                />
                <HomeTile
                  icon={<Gamepad2 className="h-6 w-6 text-amber-300" />}
                  title={t.miniGamesBtn}
                  subtitle={lang === 'sk' ? '12 interaktívnych hier' : '12 party arcade games'}
                  onClick={() => navigate('minigames')}
                />
                <HomeTile
                  icon={<BookOpen className="h-6 w-6 text-cyan-300" />}
                  title={t.howToPlay}
                  subtitle={lang === 'sk' ? 'Pravidlá a tipy' : 'Guide & safety'}
                  onClick={() => navigate('how_to_play')}
                />
              </div>
            </main>

            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 py-4 text-xs text-slate-400">
              <span>{t.alcoholFreeNote}</span>
              <div className="flex items-center gap-4">
                <button type="button" onClick={() => navigate('settings')} className="inline-flex items-center gap-1 hover:text-white">
                  <Settings className="h-3.5 w-3.5" />
                  {t.settings}
                </button>
                <button type="button" onClick={() => navigate('privacy')} className="hover:text-white">
                  {t.privacy}
                </button>
              </div>
            </footer>
          </div>
        );

      case 'mode_select':
        return (
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 pb-16 pt-6">
            <button
              type="button"
              onClick={() => setScreen('home')}
              className="inline-flex min-h-[44px] w-fit items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-slate-200"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{t.back}</span>
            </button>
            <h2 className="font-display text-3xl font-extrabold text-white">{t.playNow}</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => { setSetupFlow('single'); navigate('player_setup'); }}
                className="glass-panel-strong flex flex-col items-start gap-3 rounded-3xl p-6 text-left transition hover:border-purple-400/60"
              >
                <Smartphone className="h-8 w-8 text-purple-300" />
                <h3 className="font-display text-xl font-bold text-white">{t.singleDevice}</h3>
                <p className="text-xs leading-relaxed text-slate-300">{t.singleDeviceDesc}</p>
              </button>
              <button
                type="button"
                onClick={() => { setRoomError(''); navigate('create_room'); }}
                className="glass-panel-strong flex flex-col items-start gap-3 rounded-3xl p-6 text-left transition hover:border-fuchsia-400/60"
              >
                <Plus className="h-8 w-8 text-fuchsia-300" />
                <h3 className="font-display text-xl font-bold text-white">{t.createRoom}</h3>
                <p className="text-xs leading-relaxed text-slate-300">{t.createRoomDesc}</p>
              </button>
              <button
                type="button"
                onClick={() => { setRoomError(''); navigate('join_room'); }}
                className="glass-panel-strong flex flex-col items-start gap-3 rounded-3xl p-6 text-left transition hover:border-sky-400/60"
              >
                <LogIn className="h-8 w-8 text-sky-300" />
                <h3 className="font-display text-xl font-bold text-white">{t.joinRoom}</h3>
                <p className="text-xs leading-relaxed text-slate-300">{t.joinRoomDesc}</p>
              </button>
            </div>
          </div>
        );

      case 'player_setup':
        return (
          <PlayerSetupView
            lang={lang}
            players={localPlayers}
            onChange={setLocalPlayers}
            onContinue={() => setScreen('categories')}
            onBack={() => setScreen('home')}
          />
        );

      case 'categories':
        return (
          <CategoriesView
            lang={lang}
            selected={isMultiplayer && room ? room.categories : settings.categories}
            ageConfirmed={settings.ageConfirmed}
            customCards={customCards}
            onChange={(next) => {
              if (isMultiplayer && activeRoomCode && isHost) {
                updateRoomCategories(activeRoomCode, next).catch(() => {});
              } else {
                updateSettings({ ...settings, categories: next });
              }
            }}
            onContinue={() => {
              if (isMultiplayer) setScreen('lobby');
              else if (setupFlow === 'single') setScreen('intensity');
              else setScreen('home');
            }}
            onBack={() => {
              if (isMultiplayer) setScreen('lobby');
              else if (setupFlow === 'single') setScreen('player_setup');
              else setScreen('home');
            }}
            continueLabel={isMultiplayer ? t.save : setupFlow === 'single' ? t.next : t.done}
          />
        );

      case 'intensity':
        return (
          <IntensityView
            lang={lang}
            intensity={settings.intensity}
            drinkMode={settings.drinkMode}
            ageConfirmed={settings.ageConfirmed}
            onIntensity={(i) => updateSettings({ ...settings, intensity: i })}
            onDrinkMode={(m) => updateSettings({ ...settings, drinkMode: m })}
            onContinue={startLocalGame}
            onBack={() => setScreen('categories')}
          />
        );

      case 'create_room':
      case 'join_room': {
        const isCreate = screen === 'create_room';
        return (
          <div className="mx-auto flex w-full max-w-lg flex-col gap-5 px-4 pb-16 pt-6">
            <button
              type="button"
              onClick={() => setScreen('home')}
              className="inline-flex min-h-[44px] w-fit items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm font-semibold text-slate-200"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{t.back}</span>
            </button>

            <h2 className="font-display text-3xl font-extrabold text-white">
              {isCreate ? t.createRoom : t.joinRoom}
            </h2>

            {(needsGoogleFallback || authError) && (
              <AuthBanner
                lang={lang}
                needsGoogleFallback={needsGoogleFallback}
                busy={authBusy}
                onGoogleSignIn={handleGoogleLogin}
                onRetryGuest={ensureAuth}
                errorText={authError}
              />
            )}

            <div className="glass-panel-strong rounded-3xl p-6 space-y-5">
              {!isCreate && (
                <label className="block space-y-2">
                  <span className="text-xs font-semibold text-sky-300">{t.roomCode}</span>
                  <input
                    value={roomCodeInput}
                    onChange={(e) => setRoomCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    inputMode="numeric"
                    placeholder="123456"
                    className="min-h-[58px] w-full rounded-2xl border border-sky-400/40 bg-black/40 px-4 text-center font-mono text-3xl font-extrabold tracking-[0.25em] text-white placeholder-slate-600"
                  />
                </label>
              )}

              <label className="block space-y-2">
                <span className="text-xs font-semibold text-slate-300">
                  {lang === 'sk' ? 'Tvoja prezývka' : 'Your Display Name'}
                </span>
                <input
                  value={profile.name}
                  onChange={(e) => updateProfile({ ...profile, name: e.target.value.slice(0, 24) })}
                  placeholder={lang === 'sk' ? 'Napr. Samo' : 'e.g. Alex'}
                  className="min-h-[50px] w-full rounded-xl border border-white/15 bg-black/30 px-4 text-sm text-white placeholder-slate-500"
                />
              </label>

              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-300">Avatar</span>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {AVATARS.map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => updateProfile({ ...profile, avatar: a })}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl transition ${
                        profile.avatar === a
                          ? 'border border-fuchsia-400 bg-fuchsia-500/25 scale-105'
                          : 'border border-white/10 bg-white/5'
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {PROFILE_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => updateProfile({ ...profile, color: col })}
                    className={`h-8 w-8 rounded-full transition ${
                      profile.color === col ? 'ring-2 ring-white scale-110' : 'opacity-70'
                    }`}
                    style={{ backgroundColor: col }}
                    aria-label={col}
                  />
                ))}
              </div>

              {roomError && (
                <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
                  {roomError}
                </p>
              )}

              <button
                type="button"
                disabled={roomBusy || authBusy || !isOnline}
                onClick={isCreate ? handleCreateRoom : handleJoinRoom}
                className="btn-neon min-h-[54px] w-full rounded-2xl text-base font-extrabold text-white disabled:opacity-50"
              >
                {roomBusy
                  ? '…'
                  : isCreate
                    ? t.createRoomBtn
                    : t.joinRoomBtn}
              </button>
            </div>
          </div>
        );
      }

      case 'lobby':
        if (!room || !activeRoomCode) return null;
        return (
          <LobbyView
            lang={lang}
            room={room}
            players={roomPlayers}
            myUid={myUid}
            isHost={isHost}
            onToggleReady={() => {
              const me = roomPlayers.find((p) => p.id === myUid);
              if (me) updatePlayerSelf(activeRoomCode, myUid, { isReady: !me.isReady }).catch(() => {});
            }}
            onToggleLock={() => updateRoomState(activeRoomCode, { locked: !room.locked }).catch(() => {})}
            onKick={(uid) => kickPlayer(activeRoomCode, uid).catch(() => {})}
            onTransferHost={(uid) => transferHost(activeRoomCode, myUid, uid).catch(() => {})}
            onStartGame={startMultiplayerGame}
            onOpenCategories={() => setScreen('categories')}
            onLeave={async () => {
              await leaveRoom(activeRoomCode, myUid, roomPlayers, isHost);
              setActiveRoomCode(null);
              setRoom(null);
              saveLastRoom(null);
              setScreen('home');
            }}
          />
        );

      case 'game':
        return (
          <GameStage
            lang={lang}
            isMultiplayer={isMultiplayer}
            isHost={isHost}
            roomCode={room?.roomCode}
            round={isMultiplayer ? room?.round ?? 1 : localSession?.round ?? 1}
            maxRounds={isMultiplayer ? room?.maxRounds ?? 30 : settings.maxRounds}
            paused={isMultiplayer ? room?.status === 'paused' : localSession?.status === 'paused'}
            card={currentCard}
            cardFlipped={isMultiplayer ? !!room?.cardFlipped : !!localSession?.cardFlipped}
            cardTimerSeconds={isMultiplayer ? room?.cardTimerSeconds ?? 0 : currentCard?.timerSeconds ?? 0}
            activePlayer={activePlayerObj}
            secondaryPlayerId={secondaryPlayerId}
            players={activePlayersList}
            drinkMode={isMultiplayer && room ? room.drinkMode : settings.drinkMode}
            activeRule={
              isMultiplayer && room?.activeRuleSk && room.activeRuleRoundsLeft > 0
                ? { sk: room.activeRuleSk, en: room.activeRuleEn, roundsLeft: room.activeRuleRoundsLeft }
                : localSession?.activeRule ?? null
            }
            skipRequestsCount={isMultiplayer ? room?.skipRequests?.length ?? 0 : 0}
            alreadyRequestedSkip={isMultiplayer ? !!room?.skipRequests?.includes(myUid) : false}
            reactions={isMultiplayer ? roomReactions : localReactions}
            scoringEnabled={isMultiplayer ? !!room?.scoringEnabled : settings.scoringEnabled}
            onFlip={() => {
              soundFX.flip(settings.soundEnabled);
              triggerHaptic(settings.vibrationEnabled, 18);
              if (isMultiplayer && activeRoomCode) {
                updateRoomState(activeRoomCode, { cardFlipped: true }).catch(() => {});
              } else if (localSession) {
                setLocalSession({ ...localSession, cardFlipped: true });
              }
            }}
            onComplete={() => (isMultiplayer ? advanceRemoteCard(true) : advanceLocalCard(true, false))}
            onSkip={() => (isMultiplayer ? advanceRemoteCard(false) : advanceLocalCard(false, true))}
            onNext={() => (isMultiplayer ? advanceRemoteCard(false) : advanceLocalCard(false, false))}
            onRequestSkip={() => {
              if (isMultiplayer && activeRoomCode && room) {
                submitSkipRequest(activeRoomCode, myUid, room.skipRequests || []).catch(() => {});
              }
            }}
            onPauseToggle={() => {
              if (isMultiplayer && activeRoomCode && room) {
                updateRoomState(activeRoomCode, {
                  status: room.status === 'paused' ? 'playing' : 'paused',
                }).catch(() => {});
              } else if (localSession) {
                setLocalSession({
                  ...localSession,
                  status: localSession.status === 'paused' ? 'playing' : 'paused',
                });
              }
            }}
            onOpenWheel={() => {
              if (isMultiplayer && activeRoomCode && isHost) {
                updateRoomState(activeRoomCode, { activeView: 'wheel' }).catch(() => {});
              }
              navigate('wheel');
            }}
            onOpenVoting={openContextualVoting}
            onOpenSecret={() => {
              if (isMultiplayer && activeRoomCode && isHost) {
                updateRoomState(activeRoomCode, { activeView: 'secret' }).catch(() => {});
              }
              navigate('secret_mission');
            }}
            onOpenMiniGames={() => {
              if (isMultiplayer && activeRoomCode && isHost && currentCard?.miniGameId) {
                launchMiniGame(activeRoomCode, currentCard.miniGameId).catch(() => {});
              } else if (currentCard?.miniGameId) {
                setLocalMiniGame(currentCard.miniGameId);
              }
              navigate('minigames');
            }}
            onOpenLeaderboard={() => navigate('leaderboard')}
            onEndGame={() => {
              if (isMultiplayer && activeRoomCode && isHost) {
                updateRoomState(activeRoomCode, { status: 'finished' }).catch(() => {});
              } else if (isMultiplayer && activeRoomCode) {
                leaveRoom(activeRoomCode, myUid, roomPlayers, false).catch(() => {});
                setActiveRoomCode(null);
                setRoom(null);
                saveLastRoom(null);
                setScreen('home');
              } else {
                setScreen('summary');
              }
            }}
            onSendReaction={(emoji) => {
              soundFX.pop(settings.soundEnabled);
              if (isMultiplayer && activeRoomCode && user) {
                const me = roomPlayers.find((p) => p.id === user.uid);
                sendEmojiReaction(activeRoomCode, user.uid, me?.name || profile.name || 'Player', emoji).catch(() => {});
              } else {
                const item: EmojiReaction = {
                  playerId: `lr_${Date.now()}`,
                  playerName: activePlayerObj?.name || 'You',
                  emoji,
                  sentAt: Date.now(),
                };
                setLocalReactions((prev) => [...prev.slice(-6), item]);
              }
            }}
            onSwitchLang={() => setLang(lang === 'sk' ? 'en' : 'sk')}
          />
        );

      case 'wheel':
        return (
          <WheelOfFortune
            lang={lang}
            players={activePlayersList}
            isHost={isHost}
            isMultiplayer={isMultiplayer}
            syncedOutcome={isMultiplayer ? room?.wheelOutcome : null}
            soundEnabled={settings.soundEnabled}
            vibrationEnabled={settings.vibrationEnabled}
            animationsEnabled={settings.animationsEnabled}
            drinkMode={isMultiplayer && room ? room.drinkMode : settings.drinkMode}
            onSpinComplete={(outcome: WheelOutcome) => {
              if (isMultiplayer && activeRoomCode && isHost) {
                syncWheelSpin(activeRoomCode, outcome).catch(() => {});
              }
            }}
            onAwardBonus={(pid, pts) => {
              if (isMultiplayer && activeRoomCode && isHost) {
                awardPlayerPoints(activeRoomCode, pid, pts, 'completedChallenges').catch(() => {});
              } else if (localSession) {
                setLocalSession({
                  ...localSession,
                  players: localSession.players.map((p) =>
                    p.id === pid ? { ...p, score: p.score + pts } : p
                  ),
                });
              }
            }}
            onTriggerSecret={(target) => {
              const card = SECRET_CARDS[Math.floor(Math.random() * SECRET_CARDS.length)];
              if (isMultiplayer && activeRoomCode && isHost) {
                sendSecretMission({
                  roomCode: activeRoomCode,
                  hostUid: myUid,
                  target,
                  textSk: card.sk,
                  textEn: card.en,
                }).catch(() => {});
              } else {
                setLocalMission({ target, textSk: card.sk, textEn: card.en, status: 'active' });
              }
              setScreen('secret_mission');
            }}
            onBack={() => {
              if (isMultiplayer && activeRoomCode && isHost) {
                updateRoomState(activeRoomCode, { activeView: 'card' }).catch(() => {});
              }
              setScreen(isMultiplayer || localSession ? 'game' : 'home');
            }}
          />
        );

      case 'voting':
        return (
          <VotingPanel
            lang={lang}
            players={activePlayersList}
            currentPlayerId={myUid || 'local_1'}
            isHost={isHost}
            isMultiplayer={isMultiplayer}
            voteState={isMultiplayer ? room?.vote ?? null : localVoteState}
            votes={roomVotes}
            soundEnabled={settings.soundEnabled}
            vibrationEnabled={settings.vibrationEnabled}
            animationsEnabled={settings.animationsEnabled}
            onStartVote={(mode, qSk, qEn, anonymous) => {
              const voteObj: ActiveVoteState = {
                sessionId: `v_${Date.now()}`,
                status: 'open',
                mode,
                questionSk: qSk,
                questionEn: qEn,
                endsAt: Date.now() + (room?.votingDuration ?? settings.votingDuration) * 1000,
                anonymous,
              };
              if (isMultiplayer && activeRoomCode && isHost) {
                startMultiplayerVote(activeRoomCode, voteObj).catch(() => {});
              } else {
                setLocalVoteState(voteObj);
              }
            }}
            onCastVote={async (targetId) => {
              if (isMultiplayer && activeRoomCode && room?.vote?.sessionId && myUid) {
                await submitVote(activeRoomCode, room.vote.sessionId, myUid, targetId);
              }
            }}
            onRevealNow={() => {
              if (isMultiplayer && activeRoomCode && room?.vote && isHost) {
                updateRoomState(activeRoomCode, {
                  vote: { ...room.vote, status: 'revealed' },
                }).catch(() => {});
              }
            }}
            onBack={() => {
              if (isMultiplayer && activeRoomCode && isHost) {
                updateRoomState(activeRoomCode, { activeView: 'card' }).catch(() => {});
              }
              setScreen(isMultiplayer || localSession ? 'game' : 'home');
            }}
          />
        );

      case 'secret_mission':
        return (
          <SecretMissionPanel
            lang={lang}
            players={activePlayersList}
            currentPlayerId={myUid}
            isHost={isHost}
            isMultiplayer={isMultiplayer}
            activeMission={room?.activeMission ?? null}
            myMissions={myMissions}
            localMission={localMission}
            onSendMission={async (target, textSk, textEn) => {
              if (isMultiplayer && activeRoomCode && isHost) {
                await sendSecretMission({
                  roomCode: activeRoomCode,
                  hostUid: myUid,
                  target,
                  textSk,
                  textEn,
                });
              } else {
                setLocalMission({ target, textSk, textEn, status: 'active' });
              }
            }}
            onResolveMission={async (status) => {
              if (isMultiplayer && activeRoomCode && room?.activeMission) {
                await resolveSecretMission({
                  roomCode: activeRoomCode,
                  missionId: room.activeMission.missionId,
                  targetPlayerId: room.activeMission.targetPlayerId,
                  targetPlayerName: room.activeMission.targetPlayerName,
                  status,
                  points: 25,
                  awardScore: !!room.scoringEnabled,
                  createdAt: room.activeMission.createdAt,
                });
              } else if (localMission) {
                setLocalMission({ ...localMission, status });
                if (status === 'completed' && localSession) {
                  setLocalSession({
                    ...localSession,
                    players: localSession.players.map((p) =>
                      p.id === localMission.target.id
                        ? { ...p, score: p.score + 25, secretsCompleted: p.secretsCompleted + 1 }
                        : p
                    ),
                  });
                }
              }
            }}
            onBack={() => {
              if (isMultiplayer && activeRoomCode && isHost) {
                updateRoomState(activeRoomCode, { activeView: 'card' }).catch(() => {});
              }
              setScreen(isMultiplayer || localSession ? 'game' : 'home');
            }}
          />
        );

      case 'minigames':
        return (
          <MiniGamesHub
            lang={lang}
            players={activePlayersList}
            initialGame={isMultiplayer ? (room?.activeMiniGame as MiniGameId | '') : localMiniGame}
            seed={isMultiplayer ? room?.miniGameSeed ?? 1 : Date.now() % 1000}
            soundEnabled={settings.soundEnabled}
            vibrationEnabled={settings.vibrationEnabled}
            onSelectGame={(id) => {
              setLocalMiniGame(id);
              if (isMultiplayer && activeRoomCode && isHost) {
                launchMiniGame(activeRoomCode, id).catch(() => {});
              }
            }}
            onWinPoints={(pid, pts) => {
              if (isMultiplayer && activeRoomCode && room?.scoringEnabled) {
                awardPlayerPoints(activeRoomCode, pid, pts, 'miniGameWins').catch(() => {});
              } else if (localSession && settings.scoringEnabled) {
                setLocalSession({
                  ...localSession,
                  players: localSession.players.map((p) =>
                    p.id === pid ? { ...p, score: p.score + pts, miniGameWins: p.miniGameWins + 1 } : p
                  ),
                });
              }
            }}
            onBack={() => {
              if (isMultiplayer && activeRoomCode && isHost) {
                updateRoomState(activeRoomCode, { activeView: 'card' }).catch(() => {});
              }
              setScreen(isMultiplayer || localSession ? 'game' : 'home');
            }}
          />
        );

      case 'custom_cards':
        return (
          <CustomCardsEditor
            lang={lang}
            customCards={customCards}
            onSaveCard={saveCustomCard}
            onDeleteCard={deleteCustomCard}
            onImportCards={importCustomCards}
            onBack={() => setScreen('home')}
          />
        );

      case 'leaderboard':
        return (
          <LeaderboardSummary
            lang={lang}
            players={activePlayersList}
            onBack={() => setScreen(isMultiplayer || localSession ? 'game' : 'home')}
          />
        );

      case 'summary':
        return (
          <LeaderboardSummary
            lang={lang}
            players={activePlayersList}
            isSummary
            durationSec={Math.max(
              1,
              Math.round(
                (Date.now() - (isMultiplayer ? room?.startedAt ?? Date.now() : localSession?.startedAt ?? Date.now())) / 1000
              )
            )}
            cardsPlayed={isMultiplayer ? room?.usedCardIds?.length ?? 0 : localSession?.usedCardIds?.length ?? 0}
            onPlayAgain={() => {
              if (isMultiplayer && activeRoomCode && isHost) {
                updateRoomState(activeRoomCode, { status: 'lobby', round: 0, activeView: 'card' }).catch(() => {});
                setScreen('lobby');
              } else {
                startLocalGame();
              }
            }}
            onBack={() => {
              if (isMultiplayer && activeRoomCode) {
                leaveRoom(activeRoomCode, myUid, roomPlayers, isHost).catch(() => {});
                setActiveRoomCode(null);
                setRoom(null);
                saveLastRoom(null);
              }
              setLocalSession(null);
              setScreen('home');
            }}
          />
        );

      case 'settings':
        return (
          <SettingsView
            lang={lang}
            settings={settings}
            onLang={setLang}
            onChange={updateSettings}
            onOpenCategories={() => { setSetupFlow('settings'); navigate('categories'); }}
            onOpenHowToPlay={() => navigate('how_to_play')}
            onOpenPrivacy={() => navigate('privacy')}
            onResetAll={() => {
              clearAllLocalData();
              setSavedLocal(null);
              setLocalSession(null);
              setCustomCardsState([]);
              showToast(lang === 'sk' ? 'Lokálne dáta boli vymazané.' : 'Local data cleared.');
            }}
            onBack={() => setScreen(prevScreen === 'game' ? 'game' : 'home')}
          />
        );

      case 'how_to_play':
        return <HowToPlayView lang={lang} onBack={() => setScreen('home')} />;

      case 'privacy':
        return <PrivacyView lang={lang} onBack={() => setScreen('home')} />;

      case 'reconnecting':
        return (
          <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col items-center justify-center gap-5 px-6 text-center">
            <RefreshCw className="h-12 w-12 animate-spin text-purple-400" />
            <h2 className="font-display text-2xl font-extrabold text-white">{t.reconnectingTitle}</h2>
            <p className="text-sm text-slate-300">{t.reconnectingDesc}</p>
            <button
              type="button"
              onClick={() => {
                if (activeRoomCode) setScreen('lobby');
                else setScreen('home');
              }}
              className="btn-neon min-h-[50px] rounded-2xl px-7 text-sm font-extrabold text-white"
            >
              {t.reconnectBtn}
            </button>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="relative min-h-[100dvh] w-full text-slate-100">
      <AmbientBackground animationsEnabled={settings.animationsEnabled} />
      <div className="relative z-10 min-h-[100dvh]">{renderContent()}</div>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto flex max-w-md items-center justify-center gap-2 rounded-2xl border border-amber-400/40 bg-amber-950/90 px-4 py-2.5 text-xs font-semibold text-amber-100 shadow-lg backdrop-blur-md">
          <WifiOff className="h-4 w-4 shrink-0 text-amber-300" />
          <span>{t.offlineNotice}</span>
        </div>
      )}

      {/* Subtle Toast */}
      {toast && (
        <div className="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-purple-400/40 bg-[#150b29]/95 px-4 py-2.5 text-xs font-bold text-white shadow-xl backdrop-blur-md">
          {toast}
        </div>
      )}
    </div>
  );
}

const HomeTile: React.FC<{
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
}> = ({ icon, title, subtitle, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="glass-panel flex min-h-[118px] flex-col items-start justify-between rounded-2xl p-4 text-left transition hover:border-purple-400/45 hover:bg-white/[0.06] active:scale-[0.98]"
  >
    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.06]">
      {icon}
    </div>
    <div>
      <p className="font-display text-sm font-bold text-white sm:text-base">{title}</p>
      <p className="mt-0.5 text-[11px] text-slate-400">{subtitle}</p>
    </div>
  </button>
);
