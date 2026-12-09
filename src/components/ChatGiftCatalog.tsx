export type GiftId = 'crown' | 'dice' | 'trophy' | 'flower' | 'tea' | 'clap';

export interface GiftDefinition {
  id: GiftId;
  label: string;
  caption: string;
}

export const CHAT_GIFTS: GiftDefinition[] = [
  { id: 'crown', label: 'Crown', caption: 'Sent a Royal Crown' },
  { id: 'dice', label: 'Lucky 6', caption: 'Sent a Lucky Six Dice' },
  { id: 'trophy', label: 'Trophy', caption: 'Sent a Golden Trophy' },
  { id: 'flower', label: 'Rose', caption: 'Sent a Marigold Garland' },
  { id: 'tea', label: 'Chai', caption: 'Sent a cup of Masala Chai' },
  { id: 'clap', label: 'Bravo', caption: 'Sent a Standing Ovation' },
];

export function GiftArtwork({
  giftId,
  className = 'h-8 w-8',
}: {
  giftId: GiftId;
  className?: string;
}) {
  switch (giftId) {
    case 'crown':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M8 34 L6 15 L17 24 L24 11 L31 24 L42 15 L40 34 Z"
            fill="#E5B94C"
            stroke="#FAF4E6"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="8" y="34" width="32" height="5" rx="2" fill="#B98722" stroke="#FAF4E6" strokeWidth="1.5" />
          <circle cx="24" cy="25" r="2.6" fill="#C83232" />
          <circle cx="14.5" cy="27.5" r="2" fill="#2463B8" />
          <circle cx="33.5" cy="27.5" r="2" fill="#1F8A4C" />
        </svg>
      );
    case 'dice':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <rect
            x="9"
            y="9"
            width="30"
            height="30"
            rx="7"
            fill="#FAF4E6"
            stroke="#E5B94C"
            strokeWidth="2.5"
          />
          <circle cx="18" cy="17" r="2.5" fill="#C83232" />
          <circle cx="30" cy="17" r="2.5" fill="#C83232" />
          <circle cx="18" cy="24" r="2.5" fill="#C83232" />
          <circle cx="30" cy="24" r="2.5" fill="#C83232" />
          <circle cx="18" cy="31" r="2.5" fill="#C83232" />
          <circle cx="30" cy="31" r="2.5" fill="#C83232" />
        </svg>
      );
    case 'trophy':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M14 11 H34 V21 C34 27 29.5 31 24 31 C18.5 31 14 27 14 21 Z"
            fill="#E5B94C"
            stroke="#FAF4E6"
            strokeWidth="2"
          />
          <path d="M14 14 H9 C9 20 11 23 14 23" fill="none" stroke="#E5B94C" strokeWidth="2.5" />
          <path d="M34 14 H39 C39 20 37 23 34 23" fill="none" stroke="#E5B94C" strokeWidth="2.5" />
          <rect x="21.5" y="31" width="5" height="6" fill="#C99932" />
          <rect x="16" y="37" width="16" height="4" rx="2" fill="#8B6A3A" stroke="#FAF4E6" strokeWidth="1.5" />
        </svg>
      );
    case 'flower':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <circle cx="24" cy="13" r="6" fill="#D99B16" />
          <circle cx="34" cy="20" r="6" fill="#E5B94C" />
          <circle cx="30" cy="31" r="6" fill="#D99B16" />
          <circle cx="18" cy="31" r="6" fill="#E5B94C" />
          <circle cx="14" cy="20" r="6" fill="#D99B16" />
          <circle cx="24" cy="23" r="6.5" fill="#C83232" stroke="#FAF4E6" strokeWidth="2" />
          <rect x="22.5" y="33" width="3" height="9" rx="1.5" fill="#1F8A4C" />
        </svg>
      );
    case 'tea':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M18 11 Q16 14 18 17" fill="none" stroke="#E5B94C" strokeWidth="2" strokeLinecap="round" />
          <path d="M25 10 Q23 13 25 16" fill="none" stroke="#E5B94C" strokeWidth="2" strokeLinecap="round" />
          <path
            d="M11 21 H32 V29 C32 34 28 37 21.5 37 C15 37 11 34 11 29 Z"
            fill="#FAF4E6"
            stroke="#E5B94C"
            strokeWidth="2"
          />
          <path d="M32 23 H36 C38 23 39 25 39 27 C39 29 38 31 36 31 H32" fill="none" stroke="#FAF4E6" strokeWidth="2.5" />
          <ellipse cx="21.5" cy="21" rx="9" ry="2.2" fill="#B97334" />
        </svg>
      );
    case 'clap':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M14 12 L11 8 M24 9 L24 5 M34 12 L37 8" stroke="#E5B94C" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="24" cy="27" r="12" fill="#2A1C15" stroke="#E5B94C" strokeWidth="2.5" />
          <polygon points="24,18 26.5,24 33,24.5 28,28.5 29.5,35 24,31.5 18.5,35 20,28.5 15,24.5 21.5,24" fill="#E5B94C" />
        </svg>
      );
  }
}
