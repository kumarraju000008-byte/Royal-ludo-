import { PlayerCardData } from '../game/playerProfileService';

interface PlayerAvatarProps {
  card?: PlayerCardData | null;
  fallbackEmoji?: string;
  borderColor?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'h-6 w-6 text-xs',
  sm: 'h-8 w-8 text-sm',
  md: 'h-10 w-10 text-base',
  lg: 'h-16 w-16 text-3xl',
};

export function PlayerAvatar({
  card,
  fallbackEmoji = '🎲',
  borderColor = '#E5B94C',
  size = 'sm',
}: PlayerAvatarProps) {
  const sizeClass = SIZE_CLASSES[size];

  if (card?.avatarType === 'photo' && card.avatarPhoto) {
    return (
      <img
        src={card.avatarPhoto}
        alt={card.displayName}
        className={`${sizeClass} shrink-0 rounded-full border object-cover`}
        style={{ borderColor }}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full border bg-[#2B1D16] leading-none select-none`}
      style={{ borderColor }}
    >
      {card?.avatarEmoji || fallbackEmoji}
    </span>
  );
}
