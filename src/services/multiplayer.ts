import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  increment,
} from 'firebase/firestore';
import {
  ActiveMissionMeta,
  ActiveVoteState,
  EmojiReaction,
  GameCard,
  GameSettings,
  Language,
  MiniGameId,
  MultiplayerRoom,
  PlayableCategoryId,
  Player,
  SecretMissionDoc,
  WheelOutcome,
} from '../types/game';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface VoteRecord {
  sessionId: string;
  voterId: string;
  targetId: string;
}

export function generateRoomCode(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return String(num);
}

function sanitizeName(raw: string): string {
  return raw.replace(/[<>]/g, '').trim().slice(0, 28) || 'Player';
}

export async function createMultiplayerRoom(params: {
  uid: string;
  hostName: string;
  avatar: string;
  color: string;
  emoji: string;
  lang: Language;
  settings: GameSettings;
}): Promise<string> {
  const { uid, hostName, avatar, color, emoji, lang, settings } = params;

  // Find a fresh 6-digit room code
  let roomCode = generateRoomCode();
  for (let i = 0; i < 6; i++) {
    const existing = await getDoc(doc(db, 'rooms', roomCode));
    if (!existing.exists()) break;
    roomCode = generateRoomCode();
  }

  const now = Date.now();
  const roomRef = doc(db, 'rooms', roomCode);
  const playerRef = doc(db, 'rooms', roomCode, 'players', uid);

  const safeCategories = settings.categories.length > 0 ? settings.categories.slice(0, 14) : ['classic'];

  const roomData = {
    roomCode,
    hostId: uid,
    status: 'lobby',
    locked: false,
    categories: safeCategories,
    intensity: settings.intensity,
    drinkMode: settings.drinkMode,
    votingDuration: Math.min(180, Math.max(5, settings.votingDuration || 25)),
    autoAdvance: !!settings.autoAdvance,
    maxRounds: Math.min(200, Math.max(5, settings.maxRounds || 30)),
    scoringEnabled: !!settings.scoringEnabled,
    anonymousVoting: !!settings.anonymousVoting,
    round: 0,
    activePlayerId: uid,
    secondaryPlayerId: uid,
    currentCardId: '',
    cardFlipped: false,
    cardStartedAt: now,
    cardTimerSeconds: 0,
    usedCardIds: [],
    activeRuleSk: '',
    activeRuleEn: '',
    activeRuleRoundsLeft: 0,
    activeView: 'card',
    activeMiniGame: '',
    miniGameSeed: Math.floor(Math.random() * 1_000_000),
    skipRequests: [],
    startedAt: now,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const playerData = {
    id: uid,
    name: sanitizeName(hostName),
    avatar: avatar.slice(0, 16) || '🦊',
    color: color.slice(0, 20) || '#a855f7',
    emoji: emoji.slice(0, 16) || '🔥',
    preferredLang: lang,
    isHost: true,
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

  try {
    const batch = writeBatch(db);
    batch.set(roomRef, roomData);
    batch.set(playerRef, playerData);
    await batch.commit();
    return roomCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomCode}`);
  }
}

export async function joinMultiplayerRoom(params: {
  roomCode: string;
  uid: string;
  name: string;
  avatar: string;
  color: string;
  emoji: string;
  lang: Language;
}): Promise<{ ok: boolean; errorKey?: 'invalidCode' | 'notFound' | 'roomFull' | 'roomLocked' }> {
  const code = params.roomCode.trim();
  if (!/^[0-9]{6}$/.test(code)) {
    return { ok: false, errorKey: 'invalidCode' };
  }

  const roomRef = doc(db, 'rooms', code);
  const playerRef = doc(db, 'rooms', code, 'players', params.uid);

  try {
    const roomSnap = await getDoc(roomRef);
    if (!roomSnap.exists()) {
      return { ok: false, errorKey: 'notFound' };
    }
    const room = roomSnap.data() as MultiplayerRoom;

    const existingPlayer = await getDoc(playerRef);
    const now = Date.now();
    if (existingPlayer.exists()) {
      // Rejoin seamlessly preserving score and identity!
      await updateDoc(playerRef, {
        isOnline: true,
        lastSeenAt: now,
        preferredLang: params.lang,
      });
      return { ok: true };
    }

    if (room.locked && room.hostId !== params.uid) {
      return { ok: false, errorKey: 'roomLocked' };
    }

    // Check player cap (<=30) using bounded read if already member; for new member proceed atomically via create
    // Note: firestore.rules enforces list only for members, so we create and let host manage if full.
    // Check unique name lightly without breaking rule constraints
    const cleanName = sanitizeName(params.name);

    await setDoc(playerRef, {
      id: params.uid,
      name: cleanName,
      avatar: params.avatar.slice(0, 16) || '🐼',
      color: params.color.slice(0, 20) || '#38bdf8',
      emoji: params.emoji.slice(0, 16) || '⚡',
      preferredLang: params.lang,
      isHost: room.hostId === params.uid,
      isReady: false,
      isOnline: true,
      score: 0,
      completedChallenges: 0,
      miniGameWins: 0,
      secretsCompleted: 0,
      predictionsCorrect: 0,
      joinedAt: now,
      lastSeenAt: now,
    });

    // Double check count now that player is a member
    const allPlayersSnap = await getDocs(query(collection(db, 'rooms', code, 'players'), limit(35)));
    if (allPlayersSnap.size > 30) {
      await deleteDoc(playerRef);
      return { ok: false, errorKey: 'roomFull' };
    }

    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${code}/players/${params.uid}`);
  }
}

export function subscribeRoom(
  roomCode: string,
  onData: (room: MultiplayerRoom | null) => void,
  onError?: (err: Error) => void
) {
  return onSnapshot(
    doc(db, 'rooms', roomCode),
    (snap) => {
      onData(snap.exists() ? (snap.data() as MultiplayerRoom) : null);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.GET, `rooms/${roomCode}`);
    }
  );
}

export function subscribePlayers(
  roomCode: string,
  onData: (players: Player[]) => void,
  onError?: (err: Error) => void
) {
  const q = query(collection(db, 'rooms', roomCode, 'players'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as Player);
      list.sort((a, b) => a.joinedAt - b.joinedAt);
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, `rooms/${roomCode}/players`);
    }
  );
}

export function subscribeVotes(
  roomCode: string,
  sessionId: string,
  onData: (votes: VoteRecord[]) => void
) {
  const q = query(
    collection(db, 'rooms', roomCode, 'votes'),
    where('sessionId', '==', sessionId),
    limit(35)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as VoteRecord));
    },
    (error) => {
      console.error('Votes listener error:', error);
    }
  );
}

export function subscribeReactions(roomCode: string, onData: (reactions: EmojiReaction[]) => void) {
  const q = query(collection(db, 'rooms', roomCode, 'reactions'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as EmojiReaction));
    },
    (error) => {
      console.error('Reactions listener error:', error);
    }
  );
}

export function subscribeMySecretMissions(
  roomCode: string,
  uid: string,
  onData: (missions: SecretMissionDoc[]) => void
) {
  const q = query(
    collection(db, 'rooms', roomCode, 'missions'),
    where('targetPlayerId', '==', uid),
    limit(10)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as SecretMissionDoc);
      onData(items);
    },
    (error) => {
      console.error('Secret missions listener error:', error);
    }
  );
}

export async function updateRoomState(roomCode: string, patch: Record<string, unknown>): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomCode), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomCode}`);
  }
}

export async function updatePlayerSelf(
  roomCode: string,
  uid: string,
  patch: Partial<Pick<Player, 'name' | 'avatar' | 'color' | 'emoji' | 'preferredLang' | 'isReady' | 'isOnline' | 'lastSeenAt'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomCode, 'players', uid), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomCode}/players/${uid}`);
  }
}

export async function awardPlayerPoints(
  roomCode: string,
  playerId: string,
  points: number,
  field: 'completedChallenges' | 'miniGameWins' | 'secretsCompleted' | 'predictionsCorrect'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', roomCode, 'players', playerId), {
      score: increment(points),
      [field]: increment(1),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomCode}/players/${playerId}`);
  }
}

export async function kickPlayer(roomCode: string, playerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'rooms', roomCode, 'players', playerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `rooms/${roomCode}/players/${playerId}`);
  }
}

export async function leaveRoom(roomCode: string, uid: string, players: Player[], isHost: boolean): Promise<void> {
  try {
    const remaining = players.filter((p) => p.id !== uid);
    if (isHost && remaining.length > 0) {
      const nextHost = [...remaining].sort((a, b) => a.joinedAt - b.joinedAt)[0];
      const batch = writeBatch(db);
      batch.update(doc(db, 'rooms', roomCode), {
        hostId: nextHost.id,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'rooms', roomCode, 'players', nextHost.id), { isHost: true });
      batch.delete(doc(db, 'rooms', roomCode, 'players', uid));
      await batch.commit();
    } else if (isHost && remaining.length === 0) {
      await deleteDoc(doc(db, 'rooms', roomCode, 'players', uid));
      await deleteDoc(doc(db, 'rooms', roomCode));
    } else {
      await deleteDoc(doc(db, 'rooms', roomCode, 'players', uid));
    }
  } catch (error) {
    console.error('Error leaving room:', error);
  }
}

export async function transferHost(roomCode: string, currentHostId: string, newHostId: string): Promise<void> {
  try {
    await runTransaction(db, async (tx) => {
      const roomRef = doc(db, 'rooms', roomCode);
      tx.update(roomRef, { hostId: newHostId, updatedAt: serverTimestamp() });
      tx.update(doc(db, 'rooms', roomCode, 'players', newHostId), { isHost: true });
      tx.update(doc(db, 'rooms', roomCode, 'players', currentHostId), { isHost: false });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomCode}`);
  }
}

export async function claimHostIfDisconnected(roomCode: string, newHostId: string): Promise<void> {
  try {
    await runTransaction(db, async (tx) => {
      const roomRef = doc(db, 'rooms', roomCode);
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) return;
      const hostId = roomSnap.data().hostId as string;
      const hostDoc = await tx.get(doc(db, 'rooms', roomCode, 'players', hostId));
      if (!hostDoc.exists()) {
        tx.update(roomRef, { hostId: newHostId, updatedAt: serverTimestamp() });
        tx.update(doc(db, 'rooms', roomCode, 'players', newHostId), { isHost: true });
      }
    });
  } catch (error) {
    console.error('Host migration check:', error);
  }
}

export async function sendEmojiReaction(roomCode: string, uid: string, playerName: string, emoji: string): Promise<void> {
  try {
    await setDoc(doc(db, 'rooms', roomCode, 'reactions', uid), {
      playerId: uid,
      playerName: sanitizeName(playerName),
      emoji: emoji.slice(0, 16),
      sentAt: Date.now(),
    });
  } catch (error) {
    console.error('Reaction error:', error);
  }
}

export async function submitSkipRequest(roomCode: string, uid: string, current: string[]): Promise<void> {
  if (current.includes(uid)) return;
  await updateRoomState(roomCode, {
    skipRequests: [...current, uid].slice(0, 30),
  });
}

export async function submitVote(
  roomCode: string,
  sessionId: string,
  voterId: string,
  targetId: string
): Promise<void> {
  const voteDocId = `${sessionId}_${voterId}`;
  try {
    await setDoc(doc(db, 'rooms', roomCode, 'votes', voteDocId), {
      sessionId,
      voterId,
      targetId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomCode}/votes/${voteDocId}`);
  }
}

export async function startMultiplayerVote(
  roomCode: string,
  vote: ActiveVoteState
): Promise<void> {
  await updateRoomState(roomCode, {
    activeView: 'vote',
    vote,
  });
}

export async function sendSecretMission(params: {
  roomCode: string;
  hostUid: string;
  target: Player;
  textSk: string;
  textEn: string;
  points?: number;
}): Promise<string> {
  const missionId = `m_${Date.now()}_${Math.floor(Math.random() * 999)}`;
  const meta: ActiveMissionMeta = {
    missionId,
    targetPlayerId: params.target.id,
    targetPlayerName: sanitizeName(params.target.name),
    status: 'active',
    createdAt: Date.now(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'rooms', params.roomCode, 'missions', missionId), {
      missionId,
      roomId: params.roomCode,
      targetPlayerId: params.target.id,
      targetPlayerName: meta.targetPlayerName,
      textSk: params.textSk.slice(0, 400),
      textEn: params.textEn.slice(0, 400),
      points: params.points ?? 25,
      status: 'active',
      createdBy: params.hostUid,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'rooms', params.roomCode), {
      activeView: 'secret',
      activeMission: meta,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return missionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${params.roomCode}/missions/${missionId}`);
  }
}

export async function resolveSecretMission(params: {
  roomCode: string;
  missionId: string;
  targetPlayerId: string;
  targetPlayerName: string;
  status: 'completed' | 'cancelled';
  points: number;
  awardScore: boolean;
  createdAt: number;
}): Promise<void> {
  const meta: ActiveMissionMeta = {
    missionId: params.missionId,
    targetPlayerId: params.targetPlayerId,
    targetPlayerName: params.targetPlayerName,
    status: params.status,
    createdAt: params.createdAt,
  };
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'rooms', params.roomCode, 'missions', params.missionId), {
      status: params.status,
    });
    batch.update(doc(db, 'rooms', params.roomCode), {
      activeMission: meta,
      updatedAt: serverTimestamp(),
    });
    if (params.status === 'completed' && params.awardScore) {
      batch.update(doc(db, 'rooms', params.roomCode, 'players', params.targetPlayerId), {
        score: increment(params.points),
        secretsCompleted: increment(1),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${params.roomCode}/missions/${params.missionId}`);
  }
}

export async function syncWheelSpin(roomCode: string, outcome: WheelOutcome): Promise<void> {
  await updateRoomState(roomCode, {
    activeView: 'wheel',
    wheelOutcome: outcome,
  });
}

export async function launchMiniGame(roomCode: string, miniGameId: MiniGameId): Promise<void> {
  await updateRoomState(roomCode, {
    activeView: 'minigame',
    activeMiniGame: miniGameId,
    miniGameSeed: Math.floor(Math.random() * 1_000_000),
  });
}

export async function updateRoomCategories(
  roomCode: string,
  categories: PlayableCategoryId[]
): Promise<void> {
  if (categories.length === 0) return;
  await updateRoomState(roomCode, { categories: categories.slice(0, 14) });
}

export function buildCardPayloadForRoom(card: GameCard) {
  if (card.isCustom) {
    return {
      currentCardId: card.id,
      currentCardCustom: {
        id: card.id,
        category: card.category,
        sk: card.sk.slice(0, 360),
        en: card.en.slice(0, 360),
        intensity: card.intensity,
        timerSeconds: card.timerSeconds ?? 0,
        type: card.type,
      },
    };
  }
  return {
    currentCardId: card.id,
    currentCardCustom: null,
  };
}

// Custom cards cloud sync for signed-in users
export async function saveCustomCardToCloud(uid: string, card: GameCard): Promise<void> {
  try {
    await setDoc(doc(db, 'users', uid, 'customCards', card.id), {
      id: card.id,
      category: card.category,
      type: card.type,
      sk: card.sk.slice(0, 360),
      en: card.en.slice(0, 360),
      intensity: card.intensity,
      enabled: card.enabled !== false,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('Failed to sync custom card:', error);
  }
}

export async function deleteCustomCardFromCloud(uid: string, cardId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'customCards', cardId));
  } catch (error) {
    console.error('Failed to delete custom card:', error);
  }
}
