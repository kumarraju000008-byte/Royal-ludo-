import { Languages, RotateCcw, Trophy } from 'lucide-react';
import { useLanguage } from '../game/i18n';
import {
  PLAYER_META,
  PlayerColor,
  PlayerStats,
  SeatConfig,
} from '../game/ludoEngine';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onBackToMenu: () => void;
  onOpenLanguage?: () => void;
}

export function PauseModal({
  onResume,
  onRestart,
  onBackToMenu,
  onOpenLanguage,
}: PauseModalProps) {
  const { t, activeOption } = useLanguage();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E5B94C]/35 bg-[#211712] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="pause-modal-title"
              style={{ fontFamily: 'var(--font-display)' }}
              className="text-2xl font-bold text-[#FAF4E6]"
            >
              {t.matchPaused}
            </h2>
            <p className="mt-1 text-sm text-[#CBB99C]">
              {t.rulesRefTitle}
            </p>
          </div>
          {onOpenLanguage && (
            <button
              type="button"
              onClick={onOpenLanguage}
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#E5B94C]/40 bg-[#2C1F17] px-2.5 text-xs font-bold text-[#F6D57A] hover:border-[#E5B94C]"
            >
              <Languages className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{activeOption.nativeName}</span>
            </button>
          )}
        </div>

        <ul className="mt-4 space-y-2 border-y border-white/10 py-4 text-xs leading-relaxed text-[#DFD0B7]">
          {t.rulesList.map((rule, idx) => (
            <li key={idx}>{rule}</li>
          ))}
        </ul>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="h-11 w-full rounded-xl bg-[#E5B94C] px-4 text-sm font-bold text-[#1A110B] transition-colors hover:bg-[#EEC662] focus-visible:outline-2 focus-visible:outline-[#FAF4E6] whitespace-nowrap shrink-0"
          >
            {t.resumeMatch}
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E5B94C]/25 bg-[#2B1E17] px-3 text-xs font-semibold text-[#FAF4E6] transition-colors hover:border-[#E5B94C]/60 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.restartMatch}</span>
            </button>
            <button
              type="button"
              onClick={onBackToMenu}
              className="h-10 rounded-xl border border-white/15 bg-[#1B120E] px-3 text-xs font-semibold text-[#D5C3A5] transition-colors hover:border-white/35 hover:text-[#FAF4E6] whitespace-nowrap shrink-0"
            >
              {t.mainMenu}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface VictoryModalProps {
  winnerColor: PlayerColor;
  seats: SeatConfig[];
  stats: Record<PlayerColor, PlayerStats>;
  standings: PlayerColor[];
  onPlayAgain: () => void;
  onBackToMenu: () => void;
}

export function VictoryModal({
  winnerColor,
  seats,
  stats,
  standings,
  onPlayAgain,
  onBackToMenu,
}: VictoryModalProps) {
  const { t } = useLanguage();
  const winnerSeat = seats.find((s) => s.color === winnerColor);
  const winnerMeta = PLAYER_META[winnerColor];
  const winnerName = winnerSeat?.name.trim() || winnerMeta.defaultName;

  const activeSeats = seats.filter((s) => s.type !== 'off');
  const orderedColors = [
    ...standings,
    ...activeSeats
      .map((s) => s.color)
      .filter((c) => !standings.includes(c)),
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#E5B94C]/45 bg-[#211712] p-6 shadow-2xl">
        <div className="flex items-center gap-3.5">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#E5B94C]/50 bg-[#2E2018]"
            aria-hidden="true"
          >
            <Trophy className="h-6 w-6 text-[#E5B94C]" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#E5B94C]">{t.matchComplete}</p>
            <h2
              id="victory-modal-title"
              style={{ fontFamily: 'var(--font-display)' }}
              className="text-2xl font-bold text-[#FAF4E6] sm:text-3xl"
            >
              {t.playerWins(winnerName)}
            </h2>
          </div>
        </div>

        {/* Standings Breakdown */}
        <div className="mt-5 flex flex-col gap-2 border-y border-white/10 py-4">
          {orderedColors.map((color, idx) => {
            const seat = seats.find((s) => s.color === color)!;
            const meta = PLAYER_META[color];
            const s = stats[color];
            return (
              <div
                key={color}
                className="flex items-center justify-between gap-3 rounded-lg bg-[#1A120E] px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="font-mono text-xs font-bold text-[#E5B94C] tabular-nums">
                    #{idx + 1}
                  </span>
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#FAF4E6]/80"
                    style={{ backgroundColor: meta.hex }}
                  />
                  <span className="truncate text-sm font-semibold text-[#FAF4E6]">
                    {seat.name.trim() || meta.defaultName}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-2 font-mono text-xs text-[#C5B193] tabular-nums">
                  <span>{t.statRolls(s.rolls)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{t.statSixes(s.sixes)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{t.statCuts(s.captures)}</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#E5B94C] px-5 text-sm font-bold text-[#1A110B] transition-colors hover:bg-[#EEC662] focus-visible:outline-2 focus-visible:outline-[#FAF4E6] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{t.playAgain}</span>
          </button>
          <button
            type="button"
            onClick={onBackToMenu}
            className="h-11 rounded-xl border border-white/15 bg-[#1B120E] px-5 text-sm font-semibold text-[#D5C3A5] transition-colors hover:border-white/35 hover:text-[#FAF4E6] whitespace-nowrap shrink-0"
          >
            {t.changeSetup}
          </button>
        </div>
      </div>
    </div>
  );
}
