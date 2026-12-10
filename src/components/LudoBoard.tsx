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
  const outer = 28;
  const inner = 12;
  const pts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI / 4) * i - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    pts.push(`${cx + Math.cos(angle) * r},${cy + Math.sin(angle) * r}`);
  }
  return <polygon points={pts.join(' ')} fill={fill} opacity={0.85} />;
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
        d="M-22 -7 L4 -7 L4 -17 L24 0 L4 17 L4 7 L-22 7 Z"
        fill={fill}
        opacity={0.92}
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
  0: 0, // Red -> right
  13: 90, // Green -> down
  26: 180, // Yellow -> left
  39: 270, // Blue -> up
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

  // Compute preview destination for hovered movable token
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
    <div className="relative aspect-square w-full max-w-[min(62dvh,96vw,780px)] sm:max-w-[min(78dvh,92vw,780px)] lg:max-w-[min(88dvh,calc(100vw-576px),780px)] select-none">
      {/* Outer rosewood & brass board frame */}
      <div className="h-full w-full rounded-[22px] border-2 border-[#8B6A3A]/70 bg-[#2A1C15] p-2 shadow-[0_24px_55px_rgba(0,0,0,0.68),inset_0_1px_1px_rgba(255,232,185,0.22)] sm:p-3">
        <div className="relative h-full w-full overflow-hidden rounded-[14px] border border-[#C6A25E]/65 bg-[#FAF4E6] shadow-inner">
          <svg
            viewBox="0 0 1500 1500"
            className="h-full w-full block"
            role="img"
            aria-label="Ludo Game Board"
          >
            {/* Base Ivory Surface */}
            <rect x="0" y="0" width="1500" height="1500" fill="#FAF4E6" />

            {/* Outer Track 52 Squares */}
            {OUTER_TRACK_COORDS.map((coord, idx) => {
              const startColor = START_TRACK_COLOR[idx];
              const isStar = STAR_TRACK_INDICES.has(idx);
              const meta = startColor ? PLAYER_META[startColor] : null;
              const x = coord.col * 100;
              const y = coord.row * 100;

              return (
                <g key={`track-${idx}`}>
                  <rect
                    x={x}
                    y={y}
                    width={100}
                    height={100}
                    fill={meta ? meta.hex : isStar ? '#F2E8D2' : '#FAF4E6'}
                    stroke="#CFC0A4"
                    strokeWidth={2}
                  />
                  {meta && (
                    <StartArrow
                      cx={x + 50}
                      cy={y + 50}
                      rotation={START_ARROW_ROTATION[idx]}
                      fill="#FAF4E6"
                    />
                  )}
                  {isStar && <StarIcon cx={x + 50} cy={y + 50} fill="#9C7A3C" />}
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
                  fill={PLAYER_META[color].hex}
                  stroke="#FAF4E6"
                  strokeWidth={2.5}
                />
              ))
            )}

            {/* 4 Corner Yards (600x600 each) */}
            {PLAYER_ORDER.map((color) => {
              const pos = YARD_POSITIONS[color];
              const meta = PLAYER_META[color];
              const isSeatActive = activeSeatColors.includes(color);
              const isTurn = currentPlayer === color;

              return (
                <g key={`yard-${color}`} opacity={isSeatActive ? 1 : 0.45}>
                  {/* Colored outer yard frame */}
                  <rect
                    x={pos.x}
                    y={pos.y}
                    width={600}
                    height={600}
                    fill={meta.hex}
                    stroke="#8B6A3A"
                    strokeWidth={3}
                  />

                  {/* Active turn brass inlay highlight inside yard */}
                  {isTurn && (
                    <rect
                      x={pos.x + 14}
                      y={pos.y + 14}
                      width={572}
                      height={572}
                      rx={36}
                      fill="none"
                      stroke="#F6D57A"
                      strokeWidth={6}
                    />
                  )}

                  {/* Inner ivory cushion */}
                  <rect
                    x={pos.x + 92}
                    y={pos.y + 92}
                    width={416}
                    height={416}
                    rx={44}
                    fill="#FAF4E6"
                    stroke={meta.darkHex}
                    strokeWidth={4}
                  />

                  {/* 4 Token Resting Pedestals */}
                  {[
                    [200, 200],
                    [400, 200],
                    [200, 400],
                    [400, 400],
                  ].map(([ox, oy], spotIdx) => (
                    <g key={`spot-${color}-${spotIdx}`}>
                      <circle
                        cx={pos.x + ox}
                        cy={pos.y + oy}
                        r={54}
                        fill={meta.lightHex}
                        stroke={meta.hex}
                        strokeWidth={5}
                      />
                      <circle
                        cx={pos.x + ox}
                        cy={pos.y + oy}
                        r={38}
                        fill="none"
                        stroke={meta.hex}
                        strokeWidth={1.5}
                        opacity={0.4}
                      />
                    </g>
                  ))}
                </g>
              );
            })}

            {/* Center Home Pinwheel (600,600 -> 900,900) */}
            <g>
              {/* Red Left Triangle */}
              <polygon
                points="600,600 750,750 600,900"
                fill={PLAYER_META.red.hex}
                stroke="#FAF4E6"
                strokeWidth={3}
              />
              {/* Green Top Triangle */}
              <polygon
                points="600,600 900,600 750,750"
                fill={PLAYER_META.green.hex}
                stroke="#FAF4E6"
                strokeWidth={3}
              />
              {/* Yellow Right Triangle */}
              <polygon
                points="900,600 900,900 750,750"
                fill={PLAYER_META.yellow.hex}
                stroke="#FAF4E6"
                strokeWidth={3}
              />
              {/* Blue Bottom Triangle */}
              <polygon
                points="600,900 900,900 750,750"
                fill={PLAYER_META.blue.hex}
                stroke="#FAF4E6"
                strokeWidth={3}
              />
              {/* Center Brass Medallion */}
              <circle
                cx={750}
                cy={750}
                r={36}
                fill="#FAF4E6"
                stroke="#9C7A3C"
                strokeWidth={4}
              />
              <StarIcon cx={750} cy={750} fill="#9C7A3C" />
            </g>

            {/* Destination Preview Ring on Token Hover */}
            {previewXY && hoveredMove && (
              <g pointerEvents="none">
                <circle
                  cx={previewXY.x * 100}
                  cy={previewXY.y * 100}
                  r={38}
                  fill="none"
                  stroke={hoveredMove.captures.length > 0 ? '#DC2626' : '#E5B94C'}
                  strokeWidth={6}
                  strokeDasharray="10 7"
                />
                <circle
                  cx={previewXY.x * 100}
                  cy={previewXY.y * 100}
                  r={18}
                  fill={hoveredMove.captures.length > 0 ? '#DC2626' : '#E5B94C'}
                  opacity={0.28}
                />
              </g>
            )}
          </svg>

          {/* Interactive HTML/SVG Token Layer (Compositor-Smooth Transitions) */}
          <div className="pointer-events-none absolute inset-0">
            {allActiveTokens.map((token) => {
              const xy = getTokenBoardXY(token);
              const key = `${xy.x.toFixed(2)},${xy.y.toFixed(2)}`;
              const bucket = positionBuckets.get(key) || [token];
              const idxInBucket = bucket.findIndex(
                (b) => b.color === token.color && b.id === token.id
              );

              // Offset multiple tokens sharing a square so all are visible
              let offsetX = 0;
              let offsetY = 0;
              let scale = 1;
              if (bucket.length === 2) {
                offsetX = idxInBucket === 0 ? -1.1 : 1.1;
                scale = 0.82;
              } else if (bucket.length === 3) {
                const angles = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];
                offsetX = Math.cos(angles[idxInBucket]) * 1.15;
                offsetY = Math.sin(angles[idxInBucket]) * 1.15;
                scale = 0.74;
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
                scale = 0.68;
              }

              const leftPct = (xy.x / 15) * 100 + offsetX;
              const topPct = (xy.y / 15) * 100 + offsetY;
              const isMovable =
                canSelectToken &&
                token.color === currentPlayer &&
                legalMoveMap.has(token.id);
              const meta = PLAYER_META[token.color];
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
                    transform: `translate(-50%, -50%) scale(${
                      isMovable ? Math.max(scale, 0.92) * 1.08 : scale
                    })`,
                    zIndex: isMovable ? 30 : isCurrentOwner ? 20 : 10,
                  }}
                  className={`absolute flex h-[7.2%] w-[7.2%] min-h-[24px] min-w-[24px] items-center justify-center rounded-full transition-transform duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5B94C] ${
                    isMovable
                      ? 'pointer-events-auto cursor-pointer hover:scale-110'
                      : 'pointer-events-none'
                  }`}
                >
                  {/* Movable highlight halo */}
                  {isMovable && (
                    <span
                      aria-hidden="true"
                      className="animate-token-ready absolute -inset-[22%] rounded-full border-[3px] border-[#E5B94C] bg-[#E5B94C]/25 shadow-[0_0_12px_rgba(229,185,76,0.75)]"
                    />
                  )}

                  {/* Sculpted Pawn Disc */}
                  <svg
                    viewBox="0 0 64 64"
                    className="relative h-full w-full drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)]"
                    aria-hidden="true"
                  >
                    <circle cx="32" cy="34" r="25" fill={meta.darkHex} />
                    <circle
                      cx="32"
                      cy="30"
                      r="24"
                      fill={meta.hex}
                      stroke="#FFF9EC"
                      strokeWidth="3.5"
                    />
                    <circle
                      cx="32"
                      cy="30"
                      r="14"
                      fill={meta.lightHex}
                      opacity={0.92}
                    />
                    <circle cx="32" cy="30" r="8" fill={meta.hex} />
                  </svg>

                  {/* Quick number hint (1-4) on movable tokens */}
                  {isMovable && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#1C120D] font-mono text-[10px] font-bold text-[#F7E3A1] ring-1 ring-[#E5B94C]"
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
