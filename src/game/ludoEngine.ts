export type PlayerColor = 'red' | 'green' | 'yellow' | 'blue';
export type SeatType = 'human' | 'bot' | 'off';

export interface SeatConfig {
  color: PlayerColor;
  name: string;
  type: SeatType;
}

export interface TokenState {
  id: number; // 0..3
  color: PlayerColor;
  /**
   * -1 = inside yard (base)
   * 0..50 = outer track progress relative to player's start square
   * 51..55 = colored home stretch squares
   * 56 = reached center home triangle
   */
  progress: number;
}

export interface PlayerStats {
  rolls: number;
  sixes: number;
  captures: number;
  capturedCount: number;
  finishedOrder: number | null; // 1 for 1st place, 2 for 2nd, etc.
}

export interface LegalMove {
  tokenId: number;
  fromProgress: number;
  toProgress: number;
  exitsYard: boolean;
  reachesHome: boolean;
  captures: { color: PlayerColor; tokenId: number }[];
  landsOnSafe: boolean;
}

export interface GridCoord {
  row: number; // 0..14
  col: number; // 0..14
}

export const PLAYER_ORDER: PlayerColor[] = ['red', 'green', 'yellow', 'blue'];

export const PLAYER_META: Record<
  PlayerColor,
  {
    label: string;
    defaultName: string;
    hex: string;
    darkHex: string;
    lightHex: string;
    softBg: string;
    ringHex: string;
    startTrackIndex: number;
  }
> = {
  red: {
    label: 'Crimson',
    defaultName: 'Crimson',
    hex: '#C83232',
    darkHex: '#8E1D1D',
    lightHex: '#FCE8E8',
    softBg: '#F4CECE',
    ringHex: '#F06A6A',
    startTrackIndex: 0,
  },
  green: {
    label: 'Emerald',
    defaultName: 'Emerald',
    hex: '#1F8A4C',
    darkHex: '#135D32',
    lightHex: '#E6F5EC',
    softBg: '#C6E7D3',
    ringHex: '#4EC27B',
    startTrackIndex: 13,
  },
  yellow: {
    label: 'Marigold',
    defaultName: 'Marigold',
    hex: '#D99B16',
    darkHex: '#966809',
    lightHex: '#FDF5DF',
    softBg: '#F6E2AE',
    ringHex: '#F4C14E',
    startTrackIndex: 26,
  },
  blue: {
    label: 'Sapphire',
    defaultName: 'Sapphire',
    hex: '#2463B8',
    darkHex: '#17427D',
    lightHex: '#E8F0FC',
    softBg: '#C8DBF7',
    ringHex: '#5B96E8',
    startTrackIndex: 39,
  },
};

/**
 * 52-square outer track coordinates in clockwise order starting at Red's start (6,1).
 */
export const OUTER_TRACK_COORDS: GridCoord[] = [
  // 0..4: Red arm top row moving right
  { row: 6, col: 1 }, // 0 - Red Start (Safe)
  { row: 6, col: 2 },
  { row: 6, col: 3 },
  { row: 6, col: 4 },
  { row: 6, col: 5 },
  // 5..10: Top arm left col moving up
  { row: 5, col: 6 },
  { row: 4, col: 6 },
  { row: 3, col: 6 },
  { row: 2, col: 6 }, // 8 - Safe Star
  { row: 1, col: 6 },
  { row: 0, col: 6 },
  // 11..12: Top edge moving right
  { row: 0, col: 7 }, // 11 - Green home turn entry
  { row: 0, col: 8 },
  // 13..17: Top arm right col moving down
  { row: 1, col: 8 }, // 13 - Green Start (Safe)
  { row: 2, col: 8 },
  { row: 3, col: 8 },
  { row: 4, col: 8 },
  { row: 5, col: 8 },
  // 18..23: Right arm top row moving right
  { row: 6, col: 9 },
  { row: 6, col: 10 },
  { row: 6, col: 11 },
  { row: 6, col: 12 }, // 21 - Safe Star
  { row: 6, col: 13 },
  { row: 6, col: 14 },
  // 24..25: Right edge moving down
  { row: 7, col: 14 }, // 24 - Yellow home turn entry
  { row: 8, col: 14 },
  // 26..30: Right arm bottom row moving left
  { row: 8, col: 13 }, // 26 - Yellow Start (Safe)
  { row: 8, col: 12 },
  { row: 8, col: 11 },
  { row: 8, col: 10 },
  { row: 8, col: 9 },
  // 31..36: Bottom arm right col moving down
  { row: 9, col: 8 },
  { row: 10, col: 8 },
  { row: 11, col: 8 },
  { row: 12, col: 8 }, // 34 - Safe Star
  { row: 13, col: 8 },
  { row: 14, col: 8 },
  // 37..38: Bottom edge moving left
  { row: 14, col: 7 }, // 37 - Blue home turn entry
  { row: 14, col: 6 },
  // 39..43: Bottom arm left col moving up
  { row: 13, col: 6 }, // 39 - Blue Start (Safe)
  { row: 12, col: 6 },
  { row: 11, col: 6 },
  { row: 10, col: 6 },
  { row: 9, col: 6 },
  // 44..49: Left arm bottom row moving left
  { row: 8, col: 5 },
  { row: 8, col: 4 },
  { row: 8, col: 3 },
  { row: 8, col: 2 }, // 47 - Safe Star
  { row: 8, col: 1 },
  { row: 8, col: 0 },
  // 50..51: Left edge moving up
  { row: 7, col: 0 }, // 50 - Red home turn entry
  { row: 6, col: 0 },
];

export const SAFE_TRACK_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);
export const STAR_TRACK_INDICES = new Set<number>([8, 21, 34, 47]);
export const START_TRACK_COLOR: Record<number, PlayerColor> = {
  0: 'red',
  13: 'green',
  26: 'yellow',
  39: 'blue',
};

export const HOME_STRETCH_COORDS: Record<PlayerColor, GridCoord[]> = {
  red: [
    { row: 7, col: 1 },
    { row: 7, col: 2 },
    { row: 7, col: 3 },
    { row: 7, col: 4 },
    { row: 7, col: 5 },
  ],
  green: [
    { row: 1, col: 7 },
    { row: 2, col: 7 },
    { row: 3, col: 7 },
    { row: 4, col: 7 },
    { row: 5, col: 7 },
  ],
  yellow: [
    { row: 7, col: 13 },
    { row: 7, col: 12 },
    { row: 7, col: 11 },
    { row: 7, col: 10 },
    { row: 7, col: 9 },
  ],
  blue: [
    { row: 13, col: 7 },
    { row: 12, col: 7 },
    { row: 11, col: 7 },
    { row: 10, col: 7 },
    { row: 9, col: 7 },
  ],
};

/**
 * Fractional board coordinates (in 0..15 space) for tokens resting in Yard bases.
 */
export const YARD_SPOT_COORDS: Record<PlayerColor, { x: number; y: number }[]> = {
  red: [
    { x: 2.0, y: 2.0 },
    { x: 4.0, y: 2.0 },
    { x: 2.0, y: 4.0 },
    { x: 4.0, y: 4.0 },
  ],
  green: [
    { x: 11.0, y: 2.0 },
    { x: 13.0, y: 2.0 },
    { x: 11.0, y: 4.0 },
    { x: 13.0, y: 4.0 },
  ],
  yellow: [
    { x: 11.0, y: 11.0 },
    { x: 13.0, y: 11.0 },
    { x: 11.0, y: 13.0 },
    { x: 13.0, y: 13.0 },
  ],
  blue: [
    { x: 2.0, y: 11.0 },
    { x: 4.0, y: 11.0 },
    { x: 2.0, y: 13.0 },
    { x: 4.0, y: 13.0 },
  ],
};

/**
 * Fractional board coordinates (in 0..15 space) for tokens finished inside each Home triangle.
 */
export const FINISHED_TRIANGLE_COORDS: Record<PlayerColor, { x: number; y: number }[]> = {
  red: [
    { x: 6.42, y: 7.15 },
    { x: 6.42, y: 7.85 },
    { x: 6.82, y: 7.5 },
    { x: 6.22, y: 7.5 },
  ],
  green: [
    { x: 7.15, y: 6.42 },
    { x: 7.85, y: 6.42 },
    { x: 7.5, y: 6.82 },
    { x: 7.5, y: 6.22 },
  ],
  yellow: [
    { x: 8.58, y: 7.15 },
    { x: 8.58, y: 7.85 },
    { x: 8.18, y: 7.5 },
    { x: 8.78, y: 7.5 },
  ],
  blue: [
    { x: 7.15, y: 8.58 },
    { x: 7.85, y: 8.58 },
    { x: 7.5, y: 8.18 },
    { x: 7.5, y: 8.78 },
  ],
};

export function getGlobalTrackIndex(color: PlayerColor, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  return (PLAYER_META[color].startTrackIndex + progress) % 52;
}

export function getTokenBoardXY(token: TokenState): { x: number; y: number } {
  if (token.progress === -1) {
    return YARD_SPOT_COORDS[token.color][token.id];
  }
  if (token.progress === 56) {
    return FINISHED_TRIANGLE_COORDS[token.color][token.id];
  }
  if (token.progress >= 51 && token.progress <= 55) {
    const coord = HOME_STRETCH_COORDS[token.color][token.progress - 51];
    return { x: coord.col + 0.5, y: coord.row + 0.5 };
  }
  const trackIdx = getGlobalTrackIndex(token.color, token.progress)!;
  const coord = OUTER_TRACK_COORDS[trackIdx];
  return { x: coord.col + 0.5, y: coord.row + 0.5 };
}

export function getLegalMoves(
  allTokens: Record<PlayerColor, TokenState[]>,
  activeColors: PlayerColor[],
  currentPlayer: PlayerColor,
  diceValue: number
): LegalMove[] {
  const playerTokens = allTokens[currentPlayer];
  const moves: LegalMove[] = [];

  for (const token of playerTokens) {
    if (token.progress === 56) continue;

    if (token.progress === -1) {
      if (diceValue !== 6) continue;
      const startIdx = PLAYER_META[currentPlayer].startTrackIndex;
      moves.push({
        tokenId: token.id,
        fromProgress: -1,
        toProgress: 0,
        exitsYard: true,
        reachesHome: false,
        captures: [], // Start squares are always safe
        landsOnSafe: SAFE_TRACK_INDICES.has(startIdx),
      });
      continue;
    }

    const nextProgress = token.progress + diceValue;
    if (nextProgress > 56) continue;

    const globalIdx = getGlobalTrackIndex(currentPlayer, nextProgress);
    const isSafe = globalIdx === null ? true : SAFE_TRACK_INDICES.has(globalIdx);
    const captures: { color: PlayerColor; tokenId: number }[] = [];

    if (globalIdx !== null && !isSafe) {
      for (const otherColor of activeColors) {
        if (otherColor === currentPlayer) continue;
        for (const oppToken of allTokens[otherColor]) {
          const oppGlobal = getGlobalTrackIndex(otherColor, oppToken.progress);
          if (oppGlobal === globalIdx) {
            captures.push({ color: otherColor, tokenId: oppToken.id });
          }
        }
      }
    }

    moves.push({
      tokenId: token.id,
      fromProgress: token.progress,
      toProgress: nextProgress,
      exitsYard: false,
      reachesHome: nextProgress === 56,
      captures,
      landsOnSafe: isSafe,
    });
  }

  return moves;
}

/**
 * Tactical AI move selection. Evaluates captures, home finishes, safe squares,
 * escaping incoming threats, and advancing lead tokens.
 */
export function chooseBotMove(
  legalMoves: LegalMove[],
  allTokens: Record<PlayerColor, TokenState[]>,
  activeColors: PlayerColor[],
  botColor: PlayerColor
): LegalMove {
  if (legalMoves.length === 1) return legalMoves[0];

  const isThreatenedAt = (globalIdx: number | null): boolean => {
    if (globalIdx === null || SAFE_TRACK_INDICES.has(globalIdx)) return false;
    for (const opp of activeColors) {
      if (opp === botColor) continue;
      for (const t of allTokens[opp]) {
        const oppIdx = getGlobalTrackIndex(opp, t.progress);
        if (oppIdx === null) continue;
        const dist = (globalIdx - oppIdx + 52) % 52;
        if (dist >= 1 && dist <= 6) {
          return true;
        }
      }
    }
    return false;
  };

  let bestMove = legalMoves[0];
  let bestScore = -Infinity;

  for (const move of legalMoves) {
    let score = 0;

    if (move.reachesHome) score += 160;
    if (move.captures.length > 0) score += 140 + move.captures.length * 30;
    if (move.exitsYard) score += 95;

    const currentGlobal = getGlobalTrackIndex(botColor, move.fromProgress);
    const nextGlobal = getGlobalTrackIndex(botColor, move.toProgress);

    // Entering home stretch safely
    if (move.fromProgress <= 50 && move.toProgress >= 51) {
      score += 85;
    }

    // Landing on safe star/start
    if (move.landsOnSafe && move.toProgress <= 50) {
      score += 48;
    }

    // Leaving a safe square when another move exists has slight risk
    if (currentGlobal !== null && SAFE_TRACK_INDICES.has(currentGlobal) && !move.landsOnSafe) {
      score -= 18;
    }

    // Escaping danger vs walking into danger
    if (isThreatenedAt(currentGlobal)) {
      score += 55;
    }
    if (isThreatenedAt(nextGlobal)) {
      score -= 42;
    }

    // Slight preference to advance tokens further along the board
    score += move.toProgress * 0.7;

    // Slight random jitter so ties feel organic
    score += Math.random() * 2;

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return bestMove;
}

export function createInitialTokens(activeColors: PlayerColor[]): Record<PlayerColor, TokenState[]> {
  const result: Record<PlayerColor, TokenState[]> = {
    red: [],
    green: [],
    yellow: [],
    blue: [],
  };

  for (const color of PLAYER_ORDER) {
    if (activeColors.includes(color)) {
      result[color] = [0, 1, 2, 3].map((id) => ({
        id,
        color,
        progress: -1,
      }));
    }
  }

  return result;
}

export function createInitialStats(): Record<PlayerColor, PlayerStats> {
  return {
    red: { rolls: 0, sixes: 0, captures: 0, capturedCount: 0, finishedOrder: null },
    green: { rolls: 0, sixes: 0, captures: 0, capturedCount: 0, finishedOrder: null },
    yellow: { rolls: 0, sixes: 0, captures: 0, capturedCount: 0, finishedOrder: null },
    blue: { rolls: 0, sixes: 0, captures: 0, capturedCount: 0, finishedOrder: null },
  };
}
