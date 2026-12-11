import {
  Timestamp,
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
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import { pickAiPersonas } from './aiPersonas';
import {
  PLAYER_META,
  PLAYER_ORDER,
  PlayerColor,
  SeatConfig,
  TokenState,
} from './ludoEngine';

export interface OnlineSeatEntry {
  uid: string;
  name: string;
  isBot: boolean;
  active: boolean;
}

export type OnlineMatchStatus = 'waiting' | 'playing' | 'finished';
export type OnlineTurnPhase = 'AWAIT_ROLL' | 'AWAIT_MOVE';

export interface OnlineMatchData {
  matchId: string;
  isPublic: boolean;
  hostUid: string;
  maxPlayers: 2 | 4;
  status: OnlineMatchStatus;
  seatOrder: PlayerColor[];
  playerUids: string[];
  seats: Record<PlayerColor, OnlineSeatEntry>;
  tokens: Record<PlayerColor, number[]>;
  currentPlayer: PlayerColor;
  turnPhase: OnlineTurnPhase;
  diceValue: number;
  consecutiveSixes: number;
  winnerColor: PlayerColor | 'none';
  lastActionText: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{3,32}$/;
const STALE_WAITING_MS = 45 * 60 * 1000;

function generateMatchCode(prefix: 'LUDO' | 'QM'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const len = prefix === 'LUDO' ? 4 : 6;
  let suffix = '';
  for (let i = 0; i < len; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${suffix}`;
}

function safePlayerName(raw: string): string {
  return raw.trim().slice(0, 40) || 'Player';
}

function isFreshWaitingMatch(match: OnlineMatchData): boolean {
  if (match.status !== 'waiting') return false;
  if (!match.updatedAt || typeof match.updatedAt.toMillis !== 'function') return true;
  return Date.now() - match.updatedAt.toMillis() < STALE_WAITING_MS;
}

async function ensureChatRoomForMatch(options: {
  matchId: string;
  uid: string;
  displayName: string;
  isPublic: boolean;
}): Promise<void> {
  const { matchId, uid, displayName, isPublic } = options;
  const hostName = safePlayerName(displayName);
  try {
    const roomRef = doc(db, 'rooms', matchId);
    const roomSnap = await getDoc(roomRef);
    if (!roomSnap.exists()) {
      await setDoc(roomRef, {
        roomId: matchId,
        title: isPublic ? `मैच ${matchId}` : `रूम ${matchId}`,
        isPublic,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
    await setDoc(doc(db, 'rooms', matchId, 'members', uid), {
      uid,
      roomId: matchId,
      displayName: hostName,
      joinedAt: serverTimestamp(),
    });
  } catch {
    // Chat/voice room setup is non-blocking for starting the Ludo match
  }
}

export function tokensRecordToArrays(
  tokens: Record<PlayerColor, TokenState[]>
): Record<PlayerColor, number[]> {
  return {
    red:
      tokens.red.length === 4
        ? tokens.red.map((t) => t.progress)
        : [-1, -1, -1, -1],
    green:
      tokens.green.length === 4
        ? tokens.green.map((t) => t.progress)
        : [-1, -1, -1, -1],
    yellow:
      tokens.yellow.length === 4
        ? tokens.yellow.map((t) => t.progress)
        : [-1, -1, -1, -1],
    blue:
      tokens.blue.length === 4
        ? tokens.blue.map((t) => t.progress)
        : [-1, -1, -1, -1],
  };
}

export function arraysToTokensRecord(
  arrays: Record<PlayerColor, number[]>,
  seatOrder: PlayerColor[]
): Record<PlayerColor, TokenState[]> {
  const result: Record<PlayerColor, TokenState[]> = {
    red: [],
    green: [],
    yellow: [],
    blue: [],
  };
  for (const color of PLAYER_ORDER) {
    if (seatOrder.includes(color)) {
      const list = arrays[color] ?? [-1, -1, -1, -1];
      result[color] = [0, 1, 2, 3].map((id) => ({
        id,
        color,
        progress: typeof list[id] === 'number' ? list[id] : -1,
      }));
    }
  }
  return result;
}

export function onlineSeatsToConfigs(
  seats: Record<PlayerColor, OnlineSeatEntry>,
  seatOrder: PlayerColor[]
): SeatConfig[] {
  return PLAYER_ORDER.map((color) => {
    const entry = seats[color];
    const inGame = seatOrder.includes(color) && entry?.active;
    return {
      color,
      name: entry?.name || PLAYER_META[color].defaultName,
      type: !inGame ? 'off' : entry.isBot ? 'bot' : 'human',
    };
  });
}

function buildInitialSeats(
  hostUid: string,
  hostName: string,
  seatOrder: PlayerColor[]
): Record<PlayerColor, OnlineSeatEntry> {
  const makeEntry = (color: PlayerColor): OnlineSeatEntry => {
    if (color === seatOrder[0]) {
      return { uid: hostUid, name: hostName, isBot: false, active: true };
    }
    if (seatOrder.includes(color)) {
      return { uid: '', name: 'प्रतीक्षा में...', isBot: false, active: false };
    }
    return { uid: '', name: 'बंद', isBot: false, active: false };
  };

  return {
    red: makeEntry('red'),
    green: makeEntry('green'),
    yellow: makeEntry('yellow'),
    blue: makeEntry('blue'),
  };
}

export async function createOnlineMatch(options: {
  uid: string;
  displayName: string;
  maxPlayers: 2 | 4;
  isPublic: boolean;
}): Promise<string> {
  const { uid, displayName, maxPlayers, isPublic } = options;
  const matchId = generateMatchCode(isPublic ? 'QM' : 'LUDO');
  const hostName = safePlayerName(displayName);
  const seatOrder: PlayerColor[] =
    maxPlayers === 2 ? ['red', 'yellow'] : ['red', 'green', 'yellow', 'blue'];

  const matchPayload = {
    matchId,
    isPublic,
    hostUid: uid,
    maxPlayers,
    status: 'waiting' as const,
    seatOrder,
    playerUids: [uid],
    seats: buildInitialSeats(uid, hostName, seatOrder),
    tokens: {
      red: [-1, -1, -1, -1],
      green: [-1, -1, -1, -1],
      yellow: [-1, -1, -1, -1],
      blue: [-1, -1, -1, -1],
    },
    currentPlayer: seatOrder[0],
    turnPhase: 'AWAIT_ROLL' as const,
    diceValue: 6,
    consecutiveSixes: 0,
    winnerColor: 'none' as const,
    lastActionText: `${hostName} ने रूम बनाया`.slice(0, 140),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'matches', matchId), matchPayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `matches/${matchId}`);
  }

  void ensureChatRoomForMatch({
    matchId,
    uid,
    displayName: hostName,
    isPublic,
  });

  return matchId;
}

export async function joinMatchByCode(options: {
  matchId: string;
  uid: string;
  displayName: string;
}): Promise<{ ok: true; matchId: string } | { ok: false; reason: string }> {
  const code = options.matchId.trim().toUpperCase().replace(/\s+/g, '');
  if (!VALID_ID_REGEX.test(code)) {
    return { ok: false, reason: 'सही रूम कोड डालें (जैसे LUDO-4A2B)।' };
  }

  const playerName = safePlayerName(options.displayName);
  const matchRef = doc(db, 'matches', code);

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(matchRef);
      if (!snap.exists()) {
        return { ok: false as const, reason: 'यह रूम कोड नहीं मिला।' };
      }

      const data = snap.data() as OnlineMatchData;
      if (data.playerUids.includes(options.uid)) {
        if (data.status === 'finished') {
          return { ok: false as const, reason: 'यह मैच समाप्त हो चुका है, नया रूम बनाएं।' };
        }
        return { ok: true as const, matchId: code };
      }

      if (data.status !== 'waiting') {
        return { ok: false as const, reason: 'यह गेम पहले ही शुरू या समाप्त हो चुका है।' };
      }

      if (data.playerUids.length >= data.maxPlayers) {
        return { ok: false as const, reason: 'यह रूम पहले ही भर चुका है।' };
      }

      const openColor = data.seatOrder.find(
        (c) => !data.seats[c]?.active || !data.seats[c]?.uid
      );
      if (!openColor) {
        return { ok: false as const, reason: 'कोई खाली सीट उपलब्ध नहीं है।' };
      }

      const nextSeats: Record<PlayerColor, OnlineSeatEntry> = {
        ...data.seats,
        [openColor]: {
          uid: options.uid,
          name: playerName,
          isBot: false,
          active: true,
        },
      };
      const nextUids = [...data.playerUids, options.uid];
      const shouldStart = nextUids.length >= data.maxPlayers;

      tx.update(matchRef, {
        playerUids: nextUids,
        seats: nextSeats,
        status: shouldStart ? 'playing' : 'waiting',
        lastActionText: shouldStart
          ? `${playerName} जुड़ गए — गेम शुरू!`.slice(0, 140)
          : `${playerName} रूम में जुड़े`.slice(0, 140),
        updatedAt: serverTimestamp(),
      });

      return { ok: true as const, matchId: code, isPublic: data.isPublic };
    });

    if (!result.ok) {
      return result;
    }

    // Ensure chat & voice membership exists for the joined match room
    void ensureChatRoomForMatch({
      matchId: code,
      uid: options.uid,
      displayName: playerName,
      isPublic: Boolean(result.isPublic),
    });

    return { ok: true, matchId: code };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `matches/${code}`);
  }
}

export async function findOrCreateQuickMatch(options: {
  uid: string;
  displayName: string;
  maxPlayers: 2 | 4;
}): Promise<string> {
  try {
    const q = query(
      collection(db, 'matches'),
      where('isPublic', '==', true),
      limit(100)
    );
    const snap = await getDocs(q);
    const allWaiting = snap.docs
      .map((d) => d.data() as OnlineMatchData)
      .filter(
        (m) =>
          isFreshWaitingMatch(m) &&
          m.maxPlayers === options.maxPlayers &&
          m.playerUids.length < m.maxPlayers
      );

    // 1. Prioritize joining ANOTHER player's waiting room first so 2 searching players pair up!
    const othersRooms = allWaiting
      .filter((m) => !m.playerUids.includes(options.uid))
      .sort((a, b) => b.playerUids.length - a.playerUids.length);

    for (const candidate of othersRooms) {
      const joined = await joinMatchByCode({
        matchId: candidate.matchId,
        uid: options.uid,
        displayName: options.displayName,
      });
      if (joined.ok) {
        // Clean up any stale 1-player waiting rooms previously hosted by this user
        const myOldEmpty = allWaiting.filter(
          (m) =>
            m.hostUid === options.uid &&
            m.playerUids.length === 1 &&
            m.matchId !== joined.matchId
        );
        for (const oldMatch of myOldEmpty) {
          void deleteDoc(doc(db, 'matches', oldMatch.matchId)).catch(() => {});
        }
        return joined.matchId;
      }
    }

    // 2. If no other player's waiting room is available, reuse our own existing open room if any
    const alreadyMine = allWaiting.find((m) => m.playerUids.includes(options.uid));
    if (alreadyMine) {
      return alreadyMine.matchId;
    }

    // 3. Otherwise create a new public waiting match
    return await createOnlineMatch({
      uid: options.uid,
      displayName: options.displayName,
      maxPlayers: options.maxPlayers,
      isPublic: true,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'matches');
  }
}

export async function hostStartMatchWithBots(options: {
  match: OnlineMatchData;
  formatJoinedActionText?: (names: string) => string;
}): Promise<void> {
  const { match, formatJoinedActionText } = options;
  const nextSeats: Record<PlayerColor, OnlineSeatEntry> = { ...match.seats };
  const existingNames = match.seatOrder
    .map((color) => nextSeats[color])
    .filter((entry) => Boolean(entry && entry.active && entry.uid))
    .map((entry) => entry.name);

  const openColors = match.seatOrder.filter((color) => {
    const current = nextSeats[color];
    return !current || !current.active || !current.uid;
  });

  const aiPersonas = pickAiPersonas(openColors.length, existingNames);
  const addedNames: string[] = [];

  openColors.forEach((color, idx) => {
    const persona = aiPersonas[idx];
    nextSeats[color] = {
      uid: persona.uid,
      name: persona.displayName,
      isBot: true,
      active: true,
    };
    addedNames.push(persona.displayName);
  });

  const actionSummary =
    addedNames.length > 0 && formatJoinedActionText
      ? formatJoinedActionText(addedNames.join(', '))
      : addedNames.length > 0
      ? `${addedNames.join(', ')} जुड़ गए — मैच शुरू!`
      : 'मैच शुरू हुआ!';

  try {
    await updateDoc(doc(db, 'matches', match.matchId), {
      seats: nextSeats,
      status: 'playing',
      currentPlayer: match.seatOrder[0],
      turnPhase: 'AWAIT_ROLL',
      lastActionText: actionSummary.slice(0, 140),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `matches/${match.matchId}`);
  }
}

export async function leaveWaitingMatch(options: {
  match: OnlineMatchData;
  uid: string;
  displayName: string;
}): Promise<void> {
  const { match, uid, displayName } = options;
  if (match.status !== 'waiting') return;

  try {
    if (match.playerUids.length <= 1 && match.hostUid === uid) {
      await deleteDoc(doc(db, 'matches', match.matchId));
      return;
    }

    const nextUids = match.playerUids.filter((id) => id !== uid);
    const nextSeats: Record<PlayerColor, OnlineSeatEntry> = { ...match.seats };
    for (const color of match.seatOrder) {
      if (nextSeats[color]?.uid === uid) {
        nextSeats[color] = {
          uid: '',
          name: 'प्रतीक्षा में...',
          isBot: false,
          active: false,
        };
      }
    }

    await updateDoc(doc(db, 'matches', match.matchId), {
      playerUids: nextUids,
      seats: nextSeats,
      lastActionText: `${safePlayerName(displayName)} रूम से बाहर गए`.slice(0, 140),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `matches/${match.matchId}`);
  }
}

export async function commitOnlineTurnState(options: {
  matchId: string;
  tokens: Record<PlayerColor, number[]>;
  currentPlayer: PlayerColor;
  turnPhase: OnlineTurnPhase;
  diceValue: number;
  consecutiveSixes: number;
  status: OnlineMatchStatus;
  winnerColor: PlayerColor | 'none';
  lastActionText: string;
}): Promise<void> {
  const { matchId, ...fields } = options;
  try {
    await updateDoc(doc(db, 'matches', matchId), {
      ...fields,
      lastActionText: fields.lastActionText.trim().slice(0, 140) || 'Turn updated',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `matches/${matchId}`);
  }
}

export function subscribeToOnlineMatch(
  matchId: string,
  onData: (match: OnlineMatchData) => void,
  onMissing: () => void
): () => void {
  const path = `matches/${matchId}`;
  return onSnapshot(
    doc(db, 'matches', matchId),
    (snap) => {
      if (!snap.exists()) {
        onMissing();
        return;
      }
      onData(snap.data() as OnlineMatchData);
    },
    (err) => {
      console.error('Online match subscription error:', path, err);
      onMissing();
    }
  );
}

export function subscribePublicWaitingMatches(
  onData: (matches: OnlineMatchData[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'matches'),
    where('isPublic', '==', true),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as OnlineMatchData)
        .filter((m) => isFreshWaitingMatch(m) && m.playerUids.length < m.maxPlayers)
        .sort((a, b) => {
          const aTime = a.updatedAt?.toMillis?.() ?? 0;
          const bTime = b.updatedAt?.toMillis?.() ?? 0;
          return bTime - aTime;
        });
      onData(list);
    },
    (err) => {
      console.error('Public matches list error:', err);
      onError?.(err);
    }
  );
}
