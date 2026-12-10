import React from 'react';
import { Bot, Trophy, User } from 'lucide-react';
import {
  PLAYER_META,
  PlayerStats,
  SeatConfig,
  TokenState,
} from '../game/ludoEngine';
import { PlayerCardData, getGenderLabel } from '../game/playerProfileService';
import { PlayerAvatar } from './PlayerAvatar';

interface PlayerSeatCardProps {
  seat: SeatConfig;
  tokens: TokenState[];
  stats: PlayerStats;
  isCurrentTurn: boolean;
  turnPhaseLabel: string;
  avatarCard?: PlayerCardData | null;
  diceSlot?: React.ReactNode;
}

export function PlayerSeatCard({
  seat,
  tokens,
  stats,
  isCurrentTurn,
  turnPhaseLabel,
  avatarCard,
  diceSlot,
}: PlayerSeatCardProps) {
  const meta = PLAYER_META[seat.color];
  const homeCount = tokens.filter((t) => t.progress === 56).length;
  const activeCount = tokens.filter((t) => t.progress >= 0 && t.progress < 56).length;
  const genderLabel = getGenderLabel(avatarCard?.gender);

  return (
    <div
      className={`flex flex-col gap-2.5 rounded-xl border p-3.5 transition-transform duration-150 ${
        isCurrentTurn
          ? 'border-[#E5B94C] bg-[#2D1F18] shadow-[0_8px_24px_rgba(0,0,0,0.45)]'
          : 'border-[#E5B94C]/15 bg-[#211712]/90 opacity-85'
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
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[#FAF4E6]"
              style={{ backgroundColor: meta.hex }}
            >
              <span className="h-2 w-2 rounded-full bg-[#FAF4E6]" />
            </span>
          )}
          <div className="min-w-0">
            <span className="block truncate text-sm font-semibold text-[#FAF4E6]">
              {seat.name.trim() || meta.defaultName}
            </span>
            {genderLabel && (
              <span className="block text-[10px] text-[#C5B193]">{genderLabel}</span>
            )}
          </div>
        </div>

        <span className="flex shrink-0 items-center gap-1 text-xs text-[#C7B497]">
          {seat.type === 'bot' ? (
            <>
              <Bot className="h-3.5 w-3.5" aria-hidden="true" />
              <span>बॉट</span>
            </>
          ) : (
            <>
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              <span>खिलाड़ी</span>
            </>
          )}
        </span>
      </div>

      {/* Explicit Non-Hue Status Line + 4 Token Pips */}
      <div className="flex items-center justify-between gap-2">
        {stats.finishedOrder !== null ? (
          <span className="flex items-center gap-1 text-xs font-semibold text-[#E5B94C]">
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Finished #{stats.finishedOrder}</span>
          </span>
        ) : (
          <span
            className={`text-xs font-medium ${
              isCurrentTurn ? 'text-[#E5B94C]' : 'text-[#9F8C72]'
            }`}
          >
            {isCurrentTurn ? turnPhaseLabel : 'Waiting'}
          </span>
        )}

        {/* 4 Token Progress Dots */}
        <div className="flex items-center gap-1.5" aria-label={`${homeCount} of 4 tokens home`}>
          {tokens.map((t) => {
            const isHome = t.progress === 56;
            const isOut = t.progress >= 0 && t.progress < 56;
            return (
              <span
                key={t.id}
                title={
                  isHome ? 'Reached Home' : isOut ? 'On Board' : 'In Yard'
                }
                className="h-2.5 w-2.5 rounded-full border"
                style={{
                  borderColor: meta.ringHex,
                  backgroundColor: isHome
                    ? '#E5B94C'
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
        <div className="border-t border-[#E5B94C]/25 pt-2.5">
          {diceSlot}
        </div>
      )}

      {/* Clean Unboxed Tabular Stats */}
      <div className="flex items-center gap-2 border-t border-white/8 pt-2 font-mono text-[11px] text-[#B8A58A] tabular-nums">
        <span>Home {homeCount}/4</span>
        <span aria-hidden="true">·</span>
        <span>Out {activeCount}</span>
        <span aria-hidden="true">·</span>
        <span>Cuts {stats.captures}</span>
      </div>
    </div>
  );
}
