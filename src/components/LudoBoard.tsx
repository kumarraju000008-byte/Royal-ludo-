import { useState } from 'react';
import {
  HOME_STRETCH_COORDS,
  LegalMove,
  OUTER_TRACK_COORDS,
  PLAYER_META,
  PLAYER_ORDER,
  PlayerColor,
  STAR_TRACK_INDICES,
  START_TRACK_COLOR,
  SeatConfig,
  TokenState,
  getTokenBoardXY,
} from '../game/ludoEngine';

interface CaptureBurst {
  id: number;
  x: number;
  y: number;
  color: PlayerColor;
}

interface LudoBoardProps {
  seats: SeatConfig[];
  tokens: Record<PlayerColor, TokenState[]>;
  currentPlayer: PlayerColor;
  legalMoves: LegalMove[];
  canSelectToken: boolean;
  onSelectToken: (tokenId: number) => void;
  captureBursts: CaptureBurst[];
}

function StarIcon({ cx, cy, fill }: { cx: number; cy: number; fill: string }) {
  const outer = 30;
  const inner = 13;
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    pts.push(`${cx + Math.cos(angle) * r},${cy + Math.sin(angle) * r}`);
  }
  return <polygon points={pts.join(' ')} fill={fill} />;
}

function StartArrow({
  cx,
  cy,
  rotation,
  fill,
}: {
  cx: number;
  cy: number;
  rotation: number;
  fill: string;
}) {
  return (
    <g transform={`translate(${cx}, ${cy}) rotate(${rotation})`}>
      <path
        d="M-20 -18 L6 0 L-20 18 L-10 0 Z"
        fill="none"
        stroke={fill}
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

const YARD_POSITIONS: Record<PlayerColor, { x: number; y: number }> = {
  red: { x: 0, y: 0 },
  green: { x: 900, y: 0 },
  yellow: { x: 900, y: 900 },
  blue: { x: 0, y: 900 },
};

const START_ARROW_ROTATION: Record<number, number> = {
  0: 0,
  13: 90,
  26: 180,
  39: 270,
};

const BOARD_COLORS: Record<PlayerColor, { fill: string; dark: string; light: string }> = {
  red: { fill: '#E11D48', dark: '#9F1239', light: '#FDA4AF' },
  green: { fill: '#16A34A', dark: '#14532D', light: '#86EFAC' },
  yellow: { fill: '#FACC15', dark: '#A16207', light: '#FEF08A' },
  blue: { fill: '#0284C7', dark: '#075985', light: '#7DD3FC' },
};

export function LudoBoard({
  seats,
  tokens,
  currentPlayer,
  legalMoves,
  canSelectToken,
  onSelectToken,
  captureBursts,
}: LudoBoardProps) {
  const [hoveredTokenId, setHoveredTokenId] = useState<number | null>(null);

  const activeSeatColors = seats.filter((s) => s.type !== 'off').map((s) => s.color);
  const legalMoveMap = new Map<number, LegalMove>();
  for (const m of legalMoves) {
    legalMoveMap.set(m.tokenId, m);
  }

  // Group tokens occupying the exact same square so stacked pieces spread cleanly
  const allActiveTokens: TokenState[] = [];
  for (const color of activeSeatColors) {
    for (const t of tokens[color]) {
      allActiveTokens.push(t);
    }
  }

  const positionBuckets = new Map<string, TokenState[]>();
  for (const t of allActiveTokens) {
    const xy = getTokenBoardXY(t);
    const key = `${xy.x.toFixed(2)},${xy.y.toFixed(2)}`;
    const list = positionBuckets.get(key) || [];
    list.push(t);
    positionBuckets.set(key, list);
  }

  const hoveredMove =
    canSelectToken && hoveredTokenId !== null ? legalMoveMap.get(hoveredTokenId) ?? null : null;
  const previewXY = hoveredMove
    ? getTokenBoardXY({
        id: hoveredMove.tokenId,
        color: currentPlayer,
        progress: hoveredMove.toProgress,
      })
    : null;

  return (
    <div className="relative aspect-square w-full max-w-[min(65dvh,98vw,780px)] sm:max-w-[min(78dvh,92vw,780px)] lg:max-w-[min(86dvh,calc(100vw-576px),780px)] select-none">
      {/* Crisp Classic White Ludo Board Frame */}
      <div className="h-full w-full rounded-[14px] border-[3px] border-[#0A1738] bg-[#FFFFFF] p-0.5 shadow-[0_18px_45px_rgba(0,0,0,0.52)] sm:rounded-[18px] sm:p-1">
        <div className="relative h-full w-full overflow-hidden rounded-[10px] border border-[#1E293B] bg-[#FFFFFF]">
          <svg
            viewBox="0 0 1500 1500"
            className="block h-full w-full"
            role="img"
            aria-label="Ludo Game Board"
          >
            {/* Base Crisp White Surface */}
            <rect x="0" y="0" width="1500" height="1500" fill="#FFFFFF" />

            {/* Outer Track 52 Squares */}
            {OUTER_TRACK_COORDS.map((coord, idx) => {
              const startColor = START_TRACK_COLOR[idx];
              const isStar = STAR_TRACK_INDICES.has(idx);
              const colorPalette = startColor ? BOARD_COLORS[startColor] : null;
              const x = coord.col * 100;
              const y = coord.row * 100;

              // Entry chevron squares (just before each player's home stretch)
              const entryArrowColor =
                idx === 50
                  ? BOARD_COLORS.red.fill
                  : idx === 11
                  ? BOARD_COLORS.green.fill
                  : idx === 24
                  ? BOARD_COLORS.yellow.fill
                  : idx === 37
                  ? BOARD_COLORS.blue.fill
                  : null;
              const entryArrowRot =
                idx === 50 ? 0 : idx === 11 ? 90 : idx === 24 ? 180 : idx === 37 ? 270 : 0;

              return (
                <g key={`track-${idx}`}>
                  <rect
                    x={x}
                    y={y}
                    width={100}
                    height={100}
                    fill={colorPalette ? colorPalette.fill : '#FFFFFF'}
                    stroke="#334155"
                    strokeWidth={2.5}
                  />
                  {colorPalette && (
                    <StartArrow
                      cx={x + 50}
                      cy={y + 50}
                      rotation={START_ARROW_ROTATION[idx]}
                      fill="#FFFFFF"
                    />
                  )}
                  {!colorPalette && entryArrowColor && (
                    <StartArrow
                      cx={x + 50}
                      cy={y + 50}
                      rotation={entryArrowRot}
                      fill={entryArrowColor}
                    />
                  )}
                  {isStar && !colorPalette && (
                    <StarIcon cx={x + 50} cy={y + 50} fill="#CBD5E1" />
                  )}
                  {isStar && colorPalette && (
                    <StarIcon cx={x + 50} cy={y + 50} fill="#FFFFFF" />
                  )}
                </g>
              );
            })}

            {/* Home Stretch Corridors */}
            {PLAYER_ORDER.map((color) =>
              HOME_STRETCH_COORDS[color].map((coord, stepIdx) => (
                <rect
                  key={`home-${color}-${stepIdx}`}
                  x={coord.col * 100}
                  y={coord.row * 100}
                  width={100}
                  height={100}
                  fill={BOARD_COLORS[color].fill}
                  stroke="#334155"
                  strokeWidth={2.5}
                />
              ))
            )}

            {/* 4 Corner Yards (600x600 each) */}
            {PLAYER_ORDER.map((color) => {
              const pos = YARD_POSITIONS[color];
              const palette = BOARD_COLORS[color];
              const isSeatActive = activeSeatColors.includes(color);
              const isTurn = currentPlayer === color;

              return (
                <g key={`yard-${color}`} opacity={isSeatActive ? 1 : 0.45}>
                  <rect
                    x={pos.x}
                    y={pos.y}
                    width={600}
                    height={600}
                    fill={palette.fill}
                    stroke="#1E293B"
                    strokeWidth={3.5}
                  />

                  {/* Active turn crisp glow frame inside yard */}
                  {isTurn && (
                    <rect
                      x={pos.x + 14}
                      y={pos.y + 14}
                      width={572}
                      height={572}
                      rx={36}
                      fill="none"
                      stroke="#FEF08A"
                      strokeWidth={9}
                    />
                  )}

                  {/* Rounded White Inner Cushion */}
                  <rect
                    x={pos.x + 90}
                    y={pos.y + 90}
                    width={420}
                    height={420}
                    rx={44}
                    fill="#FFFFFF"
                    stroke="#1E293B"
                    strokeWidth={3.5}
                  />

                  {/* 4 Neutral Circular Token Bases */}
                  {[
                    [202, 202],
                    [398, 202],
                    [202, 398],
                    [398, 398],
                  ].map(([ox, oy], spotIdx) => (
                    <circle
                      key={`spot-${color}-${spotIdx}`}
                      cx={pos.x + ox}
                      cy={pos.y + oy}
                      r={52}
                      fill="#CBD5E1"
                      stroke="#94A3B8"
                      strokeWidth={2}
                    />
                  ))}
                </g>
              );
            })}

            {/* Center Home Pinwheel (600,600 -> 900,900) */}
            <g>
              <polygon
                points="600,600 750,750 600,900"
                fill={BOARD_COLORS.red.fill}
                stroke="#1E293B"
                strokeWidth={3}
              />
              <polygon
                points="600,600 900,600 750,750"
                fill={BOARD_COLORS.green.fill}
                stroke="#1E293B"
                strokeWidth={3}
              />
              <polygon
                points="900,600 900,900 750,750"
                fill={BOARD_COLORS.yellow.fill}
                stroke="#1E293B"
                strokeWidth={3}
              />
              <polygon
                points="600,900 900,900 750,750"
                fill={BOARD_COLORS.blue.fill}
                stroke="#1E293B"
                strokeWidth={3}
              />
              <circle
                cx={750}
                cy={750}
                r={30}
                fill="#FFFFFF"
                stroke="#1E293B"
                strokeWidth={3}
              />
              <StarIcon cx={750} cy={750} fill="#F59E0B" />
            </g>

            {/* Destination Preview Ring on Token Hover */}
            {previewXY && hoveredMove && (
              <g pointerEvents="none">
                <circle
                  cx={previewXY.x * 100}
                  cy={previewXY.y * 100}
                  r={38}
                  fill="none"
                  stroke={hoveredMove.captures.length > 0 ? '#DC2626' : '#2563EB'}
                  strokeWidth={6}
                  strokeDasharray="10 7"
                />
                <circle
                  cx={previewXY.x * 100}
                  cy={previewXY.y * 100}
                  r={18}
                  fill={hoveredMove.captures.length > 0 ? '#DC2626' : '#2563EB'}
                  opacity={0.28}
                />
              </g>
            )}
          </svg>

          {/* Interactive 3D Sculpted Pawn Layer */}
          <div className="pointer-events-none absolute inset-0">
            {allActiveTokens.map((token) => {
              const xy = getTokenBoardXY(token);
              const key = `${xy.x.toFixed(2)},${xy.y.toFixed(2)}`;
              const bucket = positionBuckets.get(key) || [token];
              const idxInBucket = bucket.findIndex(
                (b) => b.color === token.color && b.id === token.id
              );

              let offsetX = 0;
              let offsetY = 0;
              let scale = 1;
              if (bucket.length === 2) {
                offsetX = idxInBucket === 0 ? -1.15 : 1.15;
                scale = 0.84;
              } else if (bucket.length === 3) {
                const angles = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];
                offsetX = Math.cos(angles[idxInBucket]) * 1.15;
                offsetY = Math.sin(angles[idxInBucket]) * 1.15;
                scale = 0.76;
              } else if (bucket.length >= 4) {
                const offsets = [
                  [-1.05, -1.05],
                  [1.05, -1.05],
                  [-1.05, 1.05],
                  [1.05, 1.05],
                ];
                const pair = offsets[idxInBucket % 4];
                offsetX = pair[0];
                offsetY = pair[1];
                scale = 0.7;
              }

              const leftPct = (xy.x / 15) * 100 + offsetX;
              const topPct = (xy.y / 15) * 100 + offsetY;
              const isMovable =
                canSelectToken &&
                token.color === currentPlayer &&
                legalMoveMap.has(token.id);
              const meta = PLAYER_META[token.color];
              const palette = BOARD_COLORS[token.color];
              const isCurrentOwner = token.color === currentPlayer;

              return (
                <button
                  key={`${token.color}-${token.id}`}
                  type="button"
                  disabled={!isMovable}
                  onClick={() => isMovable && onSelectToken(token.id)}
                  onMouseEnter={() => isMovable && setHoveredTokenId(token.id)}
                  onMouseLeave={() => setHoveredTokenId(null)}
                  onFocus={() => isMovable && setHoveredTokenId(token.id)}
                  onBlur={() => setHoveredTokenId(null)}
                  aria-label={`${meta.label} token ${token.id + 1}${
                    isMovable ? ' — click to move' : ''
                  }`}
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    transform: `translate(-50%, -62%) scale(${
                      isMovable ? Math.max(scale, 0.94) * 1.12 : scale
                    })`,
                    zIndex: isMovable ? 30 : isCurrentOwner ? 20 : 10,
                  }}
                  className={`absolute flex h-[8.2%] w-[7.2%] min-h-[26px] min-w-[24px] items-center justify-center rounded-full transition-transform duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5C542] ${
                    isMovable
                      ? 'pointer-events-auto cursor-pointer hover:scale-115'
                      : 'pointer-events-none'
                  }`}
                >
                  {/* Movable highlight halo */}
                  {isMovable && (
                    <span
                      aria-hidden="true"
                      className="animate-token-ready absolute -inset-[18%] rounded-full border-[3px] border-[#FACC15] bg-[#FACC15]/30 shadow-[0_0_12px_rgba(250,204,21,0.85)]"
                    />
                  )}

                  {/* 3D Sculpted Classic Ludo Pawn */}
                  <svg
                    viewBox="0 0 64 78"
                    className="relative h-full w-full drop-shadow-[0_4px_4px_rgba(0,0,0,0.45)]"
                    aria-hidden="true"
                  >
                    {/* Base Shadow */}
                    <ellipse cx="32" cy="70" rx="20" ry="6.5" fill="rgba(15,23,42,0.4)" />
                    {/* Pawn Pedestal */}
                    <ellipse
                      cx="32"
                      cy="65"
                      rx="18"
                      ry="6.5"
                      fill={palette.dark}
                      stroke="#0F172A"
                      strokeWidth="2.2"
                    />
                    {/* Pawn Conical Body */}
                    <path
                      d="M16 63 L25 30 L39 30 L48 63 Z"
                      fill={palette.fill}
                      stroke="#0F172A"
                      strokeWidth="2.2"
                      strokeLinejoin="round"
                    />
                    {/* Glossy Pawn Head */}
                    <circle
                      cx="32"
                      cy="21"
                      r="14.5"
                      fill={palette.fill}
                      stroke="#0F172A"
                      strokeWidth="2.4"
                    />
                    {/* Specular Shine Highlight */}
                    <ellipse
                      cx="27"
                      cy="16"
                      rx="4.8"
                      ry="3.2"
                      transform="rotate(-25 27 16)"
                      fill={palette.light}
                      opacity={0.9}
                    />
                  </svg>

                  {/* Quick number hint (1-4) on movable tokens */}
                  {isMovable && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#0A1942] font-mono text-[10px] font-bold text-[#FFE074] ring-1 ring-[#F5C542]"
                    >
                      {token.id + 1}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Capture Burst Visual Feedback */}
            {captureBursts.map((burst) => (
              <div
                key={burst.id}
                aria-hidden="true"
                style={{
                  left: `${(burst.x / 15) * 100}%`,
                  top: `${(burst.y / 15) * 100}%`,
                  borderColor: PLAYER_META[burst.color].ringHex,
                }}
                className="animate-capture-burst pointer-events-none absolute z-40 h-[7%] w-[7%] -translate-x-1/2 -translate-y-1/2 rounded-full border-4"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
