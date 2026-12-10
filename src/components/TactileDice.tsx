import { useLanguage } from '../game/i18n';
import { PlayerColor } from '../game/ludoEngine';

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
  const { t } = useLanguage();
  const pips = PIP_POSITIONS[value] || PIP_POSITIONS[1];
  const colorLabel = t.colors[activeColor];
  const interactive = canRoll && !isRolling && !disabled;
  const sizeClass = size === 'sm' ? 'h-12 w-12 rounded-xl' : 'h-16 w-16 rounded-2xl';

  return (
    <button
      type="button"
      onClick={interactive ? onRoll : undefined}
      disabled={!interactive}
      aria-label={interactive ? t.rollDiceAria(colorLabel) : t.diceShowsAria(value)}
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
          className="pointer-events-none absolute -inset-1.5 rounded-[18px] border-2 border-[#FFE074] opacity-95 shadow-[0_0_12px_rgba(255,224,116,0.65)] transition-opacity"
        />
      )}

      {/* Crisp white arcade dice body */}
      <div
        className={`relative flex h-full w-full items-center justify-center rounded-xl border-2 border-[#CBD5E1] bg-gradient-to-br from-[#FFFFFF] via-[#F8FAFC] to-[#E2E8F0] shadow-[0_6px_14px_rgba(0,0,0,0.45),inset_0_2px_2px_rgba(255,255,255,0.95)] ${
          isRolling ? 'animate-dice-tumble' : ''
        }`}
      >
        <svg viewBox="0 0 100 100" className="h-full w-full p-2" aria-hidden="true">
          {pips.map(([cx, cy], idx) => (
            <g key={idx}>
              <circle
                cx={cx}
                cy={cy}
                r={value === 1 ? 12 : 9}
                fill={value === 1 ? '#DC2626' : '#0F172A'}
              />
            </g>
          ))}
        </svg>
      </div>
    </button>
  );
}
