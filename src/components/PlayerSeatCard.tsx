import React from 'react';
import { Bot, Trophy, User } from 'lucide-react';
import { useLanguage } from '../game/i18n';
import {
  PLAYER_META,
  PlayerStats,
  SeatConfig,
  TokenState,
} from '../game/ludoEngine';
import { PlayerCardData } from '../game/playerProfileService';
import { PlayerAvatar } from './PlayerAvatar';

interface PlayerSeatCardProps {
  seat: SeatConfig;
  tokens: TokenState[];
  stats: PlayerStats;
  isCurrentTurn: boolean;
  turnPhaseLabel: string;
  avatarCard?: PlayerCardData | null;
  diceSlot?: React.ReactNode;
  hideBotBadge?: boolean;
  chatBubble?: string | null;
  onClickBubble?: () => void;
}

export function PlayerSeatCard({
  seat,
  tokens,
  stats,
  isCurrentTurn,
  turnPhaseLabel,
  avatarCard,
  diceSlot,
  hideBotBadge = false,
  chatBubble = null,
  onClickBubble,
}: PlayerSeatCardProps) {
  const { t } = useLanguage();
  const meta = PLAYER_META[seat.color];
  const homeCount = tokens.filter((t) => t.progress === 56).length;
  const activeCount = tokens.filter((t) => t.progress >= 0 && t.progress < 56).length;
  const genderLabel = avatarCard?.gender ? t.genders[avatarCard.gender] : '';

  return (
    <div
      className={`flex flex-col gap-2.5 rounded-2xl border-2 p-3.5 transition-transform duration-150 ${
        isCurrentTurn
          ? 'border-[#F5C542] bg-[#13337A] shadow-[0_10px_26px_rgba(0,0,0,0.45)]'
          : 'border-white/15 bg-[#0C2154]/90 opacity-85'
      }`}
    >
      {/* Top Row: Avatar/Token Emblem + Name + Seat Kind */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          {avatarCard ? (
            <PlayerAvatar card={avatarCard} borderColor={meta.hex} size="sm" />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-white"
              style={{ backgroundColor: meta.hex }}
            >
              <span className="h-2.5 w-2.5 rounded-full bg-white" />
            </span>
          )}
          <div className="min-w-0">
            <span className="block truncate text-sm font-bold text-white">
              {seat.name.trim() || meta.defaultName}
            </span>
            {genderLabel && (
              <span className="block text-[10px] text-[#BFDBFE]">{genderLabel}</span>
            )}
          </div>
        </div>

        <span className="flex shrink-0 items-center gap-1 text-xs text-[#BFDBFE]">
          {seat.type === 'bot' && !hideBotBadge ? (
            <>
              <Bot className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.seatBot}</span>
            </>
          ) : (
            <>
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{hideBotBadge ? t.onlinePlayerLabel : t.seatHuman}</span>
            </>
          )}
        </span>
      </div>

      {/* Live Opponent Chat Bubble */}
      {chatBubble && (
        <button
          type="button"
          onClick={onClickBubble}
          className="rounded-xl border border-[#FFE074]/75 bg-[#1B469E] px-2.5 py-1.5 text-left text-xs font-medium text-white shadow-md transition-colors hover:bg-[#2354B8]"
        >
          <span className="line-clamp-2 leading-snug">💬 {chatBubble}</span>
        </button>
      )}

      {/* Explicit Non-Hue Status Line + 4 Token Pips */}
      <div className="flex items-center justify-between gap-2">
        {stats.finishedOrder !== null ? (
          <span className="flex items-center gap-1 text-xs font-semibold text-[#FFE074]">
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.finishedRank(stats.finishedOrder)}</span>
          </span>
        ) : (
          <span
            className={`text-xs font-bold ${
              isCurrentTurn ? 'text-[#FFE074]' : 'text-[#93C5FD]'
            }`}
          >
            {isCurrentTurn ? turnPhaseLabel : t.waitingStatus}
          </span>
        )}

        {/* 4 Token Progress Dots */}
        <div className="flex items-center gap-1.5" aria-label={t.homeProgress(homeCount, 4)}>
          {tokens.map((tok) => {
            const isHome = tok.progress === 56;
            const isOut = tok.progress >= 0 && tok.progress < 56;
            return (
              <span
                key={tok.id}
                title={
                  isHome ? t.tokenTooltipHome : isOut ? t.tokenTooltipOut : t.tokenTooltipYard
                }
                className="h-2.5 w-2.5 rounded-full border"
                style={{
                  borderColor: meta.ringHex,
                  backgroundColor: isHome
                    ? '#F5C542'
                    : isOut
                    ? meta.hex
                    : 'transparent',
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Active Turn Dice Slot (Moves to Active Player) */}
      {isCurrentTurn && diceSlot && (
        <div className="border-t border-[#F5C542]/30 pt-2.5">
          {diceSlot}
        </div>
      )}

      {/* Clean Unboxed Tabular Stats */}
      <div className="flex items-center gap-2 border-t border-white/10 pt-2 font-mono text-[11px] text-[#BFDBFE] tabular-nums">
        <span>{t.homeProgress(homeCount, 4)}</span>
        <span aria-hidden="true">·</span>
        <span>{t.outProgress(activeCount)}</span>
        <span aria-hidden="true">·</span>
        <span>{t.cutsProgress(stats.captures)}</span>
      </div>
    </div>
  );
}
