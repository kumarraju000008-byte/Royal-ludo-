import { PLAYER_META, PlayerColor } from '../game/ludoEngine';

interface TactileDiceProps {
  value: number;
  isRolling: boolean;
  canRoll: boolean;
  activeColor: PlayerColor;
  onRoll: () => void;
  disabled?: boolean;
  size?: 'sm' | 'md';
}

const PIP_POSITIONS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

export function TactileDice({
  value,
  isRolling,
  canRoll,
  activeColor,
  onRoll,
  disabled = false,
  size = 'md',
}: TactileDiceProps) {
  const pips = PIP_POSITIONS[value] || PIP_POSITIONS[1];
  const accent = PLAYER_META[activeColor];
  const interactive = canRoll && !isRolling && !disabled;
  const sizeClass = size === 'sm' ? 'h-12 w-12 rounded-xl' : 'h-16 w-16 rounded-2xl';

  return (
    <button
      type="button"
      onClick={interactive ? onRoll : undefined}
      disabled={!interactive}
      aria-label={interactive ? `Roll dice for ${accent.label}` : `Dice shows ${value}`}
      className={`group relative flex shrink-0 ${sizeClass} items-center justify-center transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E5B94C] ${
        interactive
          ? 'cursor-pointer hover:-translate-y-0.5 active:translate-y-0.5 active:scale-95'
          : 'cursor-default opacity-90'
      }`}
    >
      {/* Active turn subtle outer halo */}
      {interactive && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1.5 rounded-[20px] border-2 opacity-75 transition-opacity group-hover:opacity-100"
          style={{ borderColor: accent.ringHex }}
        />
      )}

      {/* Ivory dice body */}
      <div
        className={`relative flex h-full w-full items-center justify-center rounded-2xl border border-[#D4C3A3] bg-gradient-to-br from-[#FFFDF7] via-[#F7EFE0] to-[#E5D7BC] shadow-[0_8px_18px_rgba(0,0,0,0.45),inset_0_2px_3px_rgba(255,255,255,0.9),inset_0_-3px_6px_rgba(145,120,82,0.28)] ${
          isRolling ? 'animate-dice-tumble' : ''
        }`}
      >
        <svg viewBox="0 0 100 100" className="h-full w-full p-2.5" aria-hidden="true">
          {pips.map(([cx, cy], idx) => (
            <g key={idx}>
              <circle
                cx={cx}
                cy={cy}
                r={value === 1 ? 11.5 : 8.5}
                fill={value === 1 ? '#B82828' : '#231812'}
              />
              <circle
                cx={cx - 1.8}
                cy={cy - 1.8}
                r={value === 1 ? 2.5 : 1.8}
                fill="rgba(255,255,255,0.22)"
              />
            </g>
          ))}
        </svg>
      </div>
    </button>
  );
}
