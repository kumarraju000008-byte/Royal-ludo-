import { useState } from 'react';
import {
  Bot,
  Check,
  Globe,
  Home,
  Info,
  Languages,
  MessageSquare,
  Mic,
  Music,
  Play,
  Share2,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { pickAiPersonas } from '../game/aiPersonas';
import { useLanguage } from '../game/i18n';
import {
  PLAYER_META,
  PLAYER_ORDER,
  PlayerColor,
  SeatConfig,
  SeatType,
  createInitialTokens,
} from '../game/ludoEngine';
import { PlayerCardData } from '../game/playerProfileService';
import { LegalInfoModal } from './LegalInfoModal';
import { LudoBoard } from './LudoBoard';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';
import { PlayerAvatar } from './PlayerAvatar';

interface TitleScreenProps {
  seats: SeatConfig[];
  onUpdateSeats: (seats: SeatConfig[]) => void;
  onStartGame: (overrideSeats?: SeatConfig[]) => void;
  onOpenOnlineLobby: (mode?: 'quick' | 'private') => void;
  onOpenProfile: () => void;
  onOpenLanguage: () => void;
  playerProfile: PlayerCardData | null;
  isSignedIn: boolean;
  muted: boolean;
  onToggleMute: () => void;
  musicEnabled: boolean;
  onToggleMusic: () => void;
  onOpenChat: () => void;
  unreadChatCount?: number;
  voiceActive?: boolean;
  voicePeerCount?: number;
}

const COMPUTER_PRESETS: {
  id: '1v1' | '1v3';
  config: Record<PlayerColor, SeatType>;
}[] = [
  {
    id: '1v1',
    config: { red: 'human', green: 'off', yellow: 'bot', blue: 'off' },
  },
  {
    id: '1v3',
    config: { red: 'human', green: 'bot', yellow: 'bot', blue: 'bot' },
  },
];

const PASS_PLAY_PRESETS: {
  id: '2p' | '4p';
  config: Record<PlayerColor, SeatType>;
}[] = [
  {
    id: '2p',
    config: { red: 'human', green: 'off', yellow: 'human', blue: 'off' },
  },
  {
    id: '4p',
    config: { red: 'human', green: 'human', yellow: 'human', blue: 'human' },
  },
];

export function TitleScreen({
  seats,
  onUpdateSeats,
  onStartGame,
  onOpenOnlineLobby,
  onOpenProfile,
  onOpenLanguage,
  playerProfile,
  isSignedIn,
  muted,
  onToggleMute,
  musicEnabled,
  onToggleMusic,
  onOpenChat,
  unreadChatCount = 0,
  voiceActive = false,
  voicePeerCount = 0,
}: TitleScreenProps) {
  const { t, activeOption } = useLanguage();
  const [previewTokens] = useState(() => createInitialTokens(PLAYER_ORDER));
  const [activeSheet, setActiveSheet] = useState<'computer' | 'passplay' | null>(null);
  const [legalTab, setLegalTab] = useState<'about' | 'privacy' | 'terms' | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  const activeCount = seats.filter((s) => s.type !== 'off').length;

  const handleShareGame = async () => {
    const shareUrl = window.location.origin + window.location.pathname;
    const shareData = {
      title: t.shareTitle,
      text: t.shareText,
      url: shareUrl,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
    } catch {
      // User cancelled or share unavailable; fall back to copy
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const applyPresetAndStart = (config: Record<PlayerColor, SeatType>) => {
    const humanNames = seats
      .filter((s) => config[s.color] === 'human')
      .map((s) => s.name);
    const botCount = seats.filter((s) => config[s.color] === 'bot').length;
    const aiPool = pickAiPersonas(botCount, humanNames);
    let botIdx = 0;

    const nextSeats = seats.map((seat) => {
      const nextType = config[seat.color];
      if (nextType === 'bot') {
        const persona = aiPool[botIdx++];
        return {
          ...seat,
          type: nextType,
          name: persona?.displayName || seat.name,
        };
      }
      return {
        ...seat,
        type: nextType,
      };
    });
    onUpdateSeats(nextSeats);
    setActiveSheet(null);
    onStartGame(nextSeats);
  };

  const applyPreset = (config: Record<PlayerColor, SeatType>) => {
    onUpdateSeats(
      seats.map((seat) => ({
        ...seat,
        type: config[seat.color],
      }))
    );
  };

  const setSeatType = (color: PlayerColor, nextType: SeatType) => {
    const nextSeats = seats.map((s) => (s.color === color ? { ...s, type: nextType } : s));
    const nextActive = nextSeats.filter((s) => s.type !== 'off').length;
    if (nextActive < 2) return;
    onUpdateSeats(nextSeats);
  };

  const setSeatName = (color: PlayerColor, name: string) => {
    onUpdateSeats(seats.map((s) => (s.color === color ? { ...s, name } : s)));
  };

  const matchesPreset = (config: Record<PlayerColor, SeatType>) =>
    seats.every((s) => s.type === config[s.color]);

  const openPassPlaySheet = () => {
    const humanCount = seats.filter((s) => s.type === 'human').length;
    if (humanCount < 2) {
      applyPreset({ red: 'human', green: 'human', yellow: 'human', blue: 'human' });
    }
    setActiveSheet('passplay');
  };

  return (
    <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-gradient-to-b from-[#0C449D] via-[#1761C8] to-[#082E73] text-white select-none">
      {/* Subtle Royal Blue Geometric Dice & Diamond Backdrop */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.12]"
      >
        <defs>
          <pattern
            id="royal-ludo-bg-pattern"
            width="92"
            height="92"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(24)"
          >
            <rect
              x="10"
              y="10"
              width="34"
              height="34"
              rx="8"
              fill="none"
              stroke="#93C5FD"
              strokeWidth="2"
            />
            <circle cx="20" cy="20" r="2.2" fill="#93C5FD" />
            <circle cx="34" cy="20" r="2.2" fill="#93C5FD" />
            <circle cx="27" cy="27" r="2.2" fill="#93C5FD" />
            <circle cx="20" cy="34" r="2.2" fill="#93C5FD" />
            <circle cx="34" cy="34" r="2.2" fill="#93C5FD" />
            <rect
              x="54"
              y="54"
              width="28"
              height="28"
              rx="6"
              fill="none"
              stroke="#93C5FD"
              strokeWidth="1.5"
            />
            <circle cx="68" cy="68" r="2.5" fill="#93C5FD" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#royal-ludo-bg-pattern)" />
      </svg>

      {/* Soft Radial Vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_28%,rgba(59,130,246,0.28),transparent_58%),linear-gradient(to_bottom,rgba(4,21,58,0.45),transparent_25%,rgba(4,18,52,0.72))]"
      />

      {/* Top Royal Arcade Header Bar */}
      <header className="relative z-20 mx-auto flex h-13 w-full max-w-[1320px] shrink-0 items-center justify-between gap-1.5 px-3 pt-1.5 sm:h-15 sm:gap-2 sm:px-6">
        {/* Left: Player Avatar & Profile / Login */}
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label={isSignedIn ? t.profileAriaSignedIn : t.profileAriaSignedOut}
          className="flex h-9 min-w-0 items-center gap-1.5 rounded-xl border-2 border-[#F5C542]/80 bg-[#0A3075]/95 px-2 py-1 text-left shadow-[0_3px_10px_rgba(0,0,0,0.35)] transition-transform active:scale-[0.98] shrink sm:h-10 sm:gap-2"
        >
          <PlayerAvatar card={playerProfile} size="xs" borderColor="#F5C542" />
          <div className="min-w-0 leading-tight">
            <span className="block max-w-[82px] truncate text-xs font-extrabold text-white sm:max-w-[140px]">
              {playerProfile?.displayName || (isSignedIn ? t.profile : t.login)}
            </span>
            <span className="block truncate text-[10px] font-semibold text-[#FFE074]">
              {playerProfile
                ? (playerProfile.gender ? t.genders[playerProfile.gender] : '') || t.profileSet
                : isSignedIn
                ? t.addNamePhoto
                : t.tapForOnline}
            </span>
          </div>
        </button>

        {/* Right: Language, Install, Music, Sound & Voice Chat Controls */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={onOpenLanguage}
            aria-label={t.chooseLanguageTitle}
            title={t.chooseLanguageTitle}
            className="flex h-9 items-center gap-1 rounded-xl border-2 border-[#F5C542]/75 bg-[#0A3075]/95 px-2 text-xs font-extrabold text-[#FFE074] transition-colors hover:border-[#FFE074] sm:h-10 sm:px-2.5 whitespace-nowrap shrink-0"
          >
            <Languages className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{activeOption.shortCode}</span>
          </button>

          <PWAInstallButton compact />

          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={musicEnabled ? t.musicOnAria : t.musicOffAria}
            className={`flex h-9 w-9 items-center justify-center rounded-xl border-2 transition-colors sm:h-10 sm:w-10 ${
              musicEnabled
                ? 'border-[#F5C542]/75 bg-[#0A3075]/95 text-[#FFE074]'
                : 'border-white/25 bg-[#072152]/90 text-white/55'
            }`}
          >
            <Music className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? t.soundOffAria : t.soundOnAria}
            className={`flex h-9 w-9 items-center justify-center rounded-xl border-2 transition-colors sm:h-10 sm:w-10 ${
              !muted
                ? 'border-[#F5C542]/75 bg-[#0A3075]/95 text-[#FFE074]'
                : 'border-white/25 bg-[#072152]/90 text-white/55'
            }`}
          >
            {muted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenChat}
            aria-label={t.openChatAria}
            className={`flex h-9 w-9 items-center justify-center gap-1.5 rounded-xl border-2 text-xs font-bold shadow-[0_3px_10px_rgba(0,0,0,0.3)] transition-colors whitespace-nowrap shrink-0 sm:h-10 sm:w-auto sm:px-2.5 ${
              voiceActive
                ? 'border-[#FFE074] bg-[#1D7A4A] text-white'
                : 'border-[#F5C542]/75 bg-[#0A3075]/95 text-[#FFE074]'
            }`}
          >
            {voiceActive ? (
              <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {voiceActive
                ? t.voiceLiveLabel(voicePeerCount)
                : unreadChatCount > 0
                ? `${t.chatLabel} (${unreadChatCount})`
                : t.chatLabel}
            </span>
          </button>
        </div>
      </header>

      <OfflineIndicator />

      {/* Main Content Area: Fits 100% Inside Mobile Screen (No Scroll) & Expands on Desktop */}
      <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-[1220px] flex-1 flex-col items-center justify-evenly px-3 py-1 sm:px-6 lg:grid lg:grid-cols-[minmax(0,460px)_minmax(0,520px)] lg:items-center lg:justify-between lg:gap-10">
        {/* Left/Mobile Center Arcade Lobby */}
        <div className="flex w-full max-w-[420px] flex-col items-center justify-evenly gap-2.5 sm:gap-3.5 lg:mx-auto">
          {/* Central Royal Crown + LUDO Crest + Isometric Mini Board SVG */}
          <div className="flex flex-col items-center text-center">
            <svg
              viewBox="0 0 360 156"
              className="h-[92px] w-auto max-w-[260px] drop-shadow-[0_8px_18px_rgba(0,0,0,0.45)] sm:h-[122px] sm:max-w-[320px]"
              role="img"
              aria-label="रॉयल लूडो"
            >
              <defs>
                <linearGradient id="goldCrown" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFF099" />
                  <stop offset="55%" stopColor="#F5C542" />
                  <stop offset="100%" stopColor="#C98A16" />
                </linearGradient>
                <linearGradient id="pawnRed" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FF6B6B" />
                  <stop offset="100%" stopColor="#B91C1C" />
                </linearGradient>
                <linearGradient id="pawnBlue" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#60A5FA" />
                  <stop offset="100%" stopColor="#1D4ED8" />
                </linearGradient>
                <linearGradient id="pawnGreen" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#4ADE80" />
                  <stop offset="100%" stopColor="#15803D" />
                </linearGradient>
                <linearGradient id="pawnYellow" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FDE047" />
                  <stop offset="100%" stopColor="#CA8A04" />
                </linearGradient>
              </defs>

              {/* Royal Subtitle */}
              <text
                x="180"
                y="24"
                textAnchor="middle"
                fill="#FFE680"
                fontSize="14"
                fontWeight="800"
                letterSpacing="4"
              >
                ROYAL
              </text>

              {/* Tilted Golden Crown on Left */}
              <g transform="translate(58, 12) rotate(-18)">
                <path
                  d="M4 34 L0 10 L14 22 L24 4 L34 22 L48 10 L44 34 Z"
                  fill="url(#goldCrown)"
                  stroke="#6B4400"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <circle cx="0" cy="8" r="3" fill="#FFF7C2" />
                <circle cx="24" cy="3" r="3.5" fill="#FFF7C2" />
                <circle cx="48" cy="8" r="3" fill="#FFF7C2" />
                <rect x="3" y="34" width="42" height="6" rx="2.5" fill="url(#goldCrown)" stroke="#6B4400" strokeWidth="2" />
              </g>

              {/* Colorful L U D O Medallions */}
              <g transform="translate(88, 30)">
                <circle cx="22" cy="24" r="21" fill="#F8FAFC" stroke="#08245A" strokeWidth="3" />
                <text x="22" y="33" textAnchor="middle" fill="#0284C7" fontSize="26" fontWeight="900">L</text>

                <circle cx="68" cy="22" r="22" fill="#F8FAFC" stroke="#08245A" strokeWidth="3" />
                <text x="68" y="31" textAnchor="middle" fill="#DC2626" fontSize="27" fontWeight="900">U</text>

                <circle cx="115" cy="22" r="22" fill="#F8FAFC" stroke="#08245A" strokeWidth="3" />
                <text x="115" y="31" textAnchor="middle" fill="#16A34A" fontSize="27" fontWeight="900">D</text>

                <circle cx="161" cy="24" r="21" fill="#F8FAFC" stroke="#08245A" strokeWidth="3" />
                <text x="161" y="33" textAnchor="middle" fill="#D97706" fontSize="26" fontWeight="900">O</text>
              </g>

              {/* Perspective Mini Ludo Board */}
              <g transform="translate(82, 74)">
                <polygon
                  points="22,6 174,6 196,68 0,68"
                  fill="#FFFDF5"
                  stroke="#1E3A8A"
                  strokeWidth="3"
                />
                {/* Corner Yards */}
                <polygon points="24,9 72,9 64,28 16,28" fill="#DC2626" />
                <polygon points="124,9 172,9 180,28 132,28" fill="#16A34A" />
                <polygon points="10,41 61,41 53,64 2,64" fill="#2563EB" />
                <polygon points="135,41 186,41 194,64 143,64" fill="#EAB308" />
                {/* Center Star Triangle */}
                <polygon points="82,28 114,28 122,42 74,42" fill="#FDE047" stroke="#475569" strokeWidth="1.5" />
                {/* Track Lines */}
                <line x1="74" y1="9" x2="62" y2="65" stroke="#94A3B8" strokeWidth="1.2" />
                <line x1="122" y1="9" x2="134" y2="65" stroke="#94A3B8" strokeWidth="1.2" />
                <line x1="12" y1="34" x2="184" y2="34" stroke="#94A3B8" strokeWidth="1.2" />
              </g>

              {/* Central Tilted White Die */}
              <g transform="translate(154, 72) rotate(-10)">
                <rect x="0" y="0" width="44" height="44" rx="10" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.5" />
                <circle cx="13" cy="13" r="3.6" fill="#1E293B" />
                <circle cx="31" cy="13" r="3.6" fill="#1E293B" />
                <circle cx="22" cy="22" r="3.8" fill="#DC2626" />
                <circle cx="13" cy="31" r="3.6" fill="#1E293B" />
                <circle cx="31" cy="31" r="3.6" fill="#1E293B" />
              </g>

              {/* Glossy Corner Pawns */}
              {/* Red Back-Left */}
              <g transform="translate(86, 60)">
                <ellipse cx="14" cy="36" rx="13" ry="6" fill="url(#pawnRed)" stroke="#7F1D1D" strokeWidth="1.5" />
                <path d="M5,35 L10,16 L18,16 L23,35 Z" fill="url(#pawnRed)" />
                <circle cx="14" cy="11" r="8" fill="url(#pawnRed)" stroke="#7F1D1D" strokeWidth="1.5" />
              </g>
              {/* Green Back-Right */}
              <g transform="translate(246, 60)">
                <ellipse cx="14" cy="36" rx="13" ry="6" fill="url(#pawnGreen)" stroke="#14532D" strokeWidth="1.5" />
                <path d="M5,35 L10,16 L18,16 L23,35 Z" fill="url(#pawnGreen)" />
                <circle cx="14" cy="11" r="8" fill="url(#pawnGreen)" stroke="#14532D" strokeWidth="1.5" />
              </g>
              {/* Blue Front-Left */}
              <g transform="translate(52, 82)">
                <ellipse cx="20" cy="54" rx="19" ry="8" fill="url(#pawnBlue)" stroke="#1E3A8A" strokeWidth="2" />
                <path d="M7,52 L14,24 L26,24 L33,52 Z" fill="url(#pawnBlue)" />
                <circle cx="20" cy="16" r="12" fill="url(#pawnBlue)" stroke="#1E3A8A" strokeWidth="2" />
                <circle cx="16" cy="12" r="3.5" fill="#BFDBFE" opacity="0.7" />
              </g>
              {/* Yellow Front-Right */}
              <g transform="translate(268, 82)">
                <ellipse cx="20" cy="54" rx="19" ry="8" fill="url(#pawnYellow)" stroke="#713F12" strokeWidth="2" />
                <path d="M7,52 L14,24 L26,24 L33,52 Z" fill="url(#pawnYellow)" />
                <circle cx="20" cy="16" r="12" fill="url(#pawnYellow)" stroke="#713F12" strokeWidth="2" />
                <circle cx="16" cy="12" r="3.5" fill="#FEF9C3" opacity="0.8" />
              </g>
            </svg>

            <h1 className="sr-only">{t.appName}</h1>
          </div>

          {/* Smiling Namaste Hostess Welcome Card */}
          <div className="flex w-full items-center gap-3 rounded-2xl border-2 border-[#F5C542]/85 bg-gradient-to-r from-[#092B6B]/95 via-[#11449E]/95 to-[#092B6B]/95 px-2.5 py-1.5 shadow-[0_6px_16px_rgba(0,0,0,0.35)]">
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 border-[#FFE074] bg-[#0B3B8C] sm:h-16 sm:w-16">
              <img
                src="/src/assets/images/royal_blue_namaste_hostess_1796889131211.jpg"
                alt={t.hostessAlt}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
            </div>
            <div className="min-w-0 flex-1 text-left">
              <p className="truncate text-xs font-extrabold text-[#FFE27A] sm:text-sm">
                {t.welcomeTitle}
              </p>
              <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#E0EEFF]">
                {isSignedIn ? t.welcomeSignedIn : t.welcomeSignedOut}
              </p>
            </div>
          </div>

          {/* 2x2 Royal Blue + Gold Border Mode Grid */}
          <div className="grid w-full grid-cols-2 gap-2.5 sm:gap-3.5">
            {/* 1. PLAY ONLINE */}
            <button
              type="button"
              onClick={() => onOpenOnlineLobby('quick')}
              className="group relative flex min-h-[96px] flex-col items-center justify-between rounded-2xl border-[3px] border-[#F5C542] bg-gradient-to-b from-[#1D6CE0] via-[#134BA8] to-[#0A2E73] px-2 py-2 shadow-[0_5px_0_#9A6A0B,0_10px_20px_rgba(0,0,0,0.4)] transition-transform duration-150 hover:brightness-110 active:translate-y-0.5 sm:min-h-[114px] sm:py-2.5"
            >
              <svg viewBox="0 0 110 52" className="h-11 w-auto sm:h-13" aria-hidden="true">
                <rect x="6" y="7" width="22" height="38" rx="4" fill="#FDE047" stroke="#713F12" strokeWidth="2" />
                <rect x="9" y="12" width="16" height="24" rx="1.5" fill="#93C5FD" />
                <circle cx="55" cy="26" r="16" fill="#2563EB" stroke="#FDE047" strokeWidth="2" />
                <path d="M46,18 Q55,14 63,21 Q58,31 48,32 Z" fill="#4ADE80" />
                <path d="M55,27 Q64,25 67,33 Q58,39 52,35 Z" fill="#4ADE80" />
                <path d="M30,18 Q42,8 55,8 Q68,8 80,18" fill="none" stroke="#FDE047" strokeWidth="2" strokeDasharray="3 3" />
                <path d="M30,35 Q42,45 55,45 Q68,45 80,35" fill="none" stroke="#FDE047" strokeWidth="2" strokeDasharray="3 3" />
                <rect x="82" y="7" width="22" height="38" rx="4" fill="#FDE047" stroke="#713F12" strokeWidth="2" />
                <rect x="85" y="12" width="16" height="24" rx="1.5" fill="#93C5FD" />
              </svg>
              <div className="leading-tight">
                <span className="block text-sm font-black tracking-wide text-white drop-shadow sm:text-base">
                  {t.modeOnlineTitle}
                </span>
                <span className="block text-[10px] font-bold text-[#FFE074]">
                  {t.modeOnlineSub}
                </span>
              </div>
            </button>

            {/* 2. PLAY WITH FRIENDS */}
            <button
              type="button"
              onClick={() => onOpenOnlineLobby('private')}
              className="group relative flex min-h-[96px] flex-col items-center justify-between rounded-2xl border-[3px] border-[#F5C542] bg-gradient-to-b from-[#1D6CE0] via-[#134BA8] to-[#0A2E73] px-2 py-2 shadow-[0_5px_0_#9A6A0B,0_10px_20px_rgba(0,0,0,0.4)] transition-transform duration-150 hover:brightness-110 active:translate-y-0.5 sm:min-h-[114px] sm:py-2.5"
            >
              {/* Voice Mic Emblem */}
              <span
                aria-hidden="true"
                className="absolute -top-2.5 -right-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#FFE074] bg-[#0B3B8C] text-[#FFE074] shadow"
              >
                <Mic className="h-3.5 w-3.5" />
              </span>
              <svg viewBox="0 0 110 52" className="h-11 w-auto sm:h-13" aria-hidden="true">
                <rect x="6" y="7" width="22" height="38" rx="4" fill="#FDE047" stroke="#713F12" strokeWidth="2" />
                <rect x="9" y="12" width="16" height="24" rx="1.5" fill="#BFDBFE" />
                <path
                  d="M48,22 C44,16 36,18 37,25 C38,31 48,37 48,37 C48,37 58,31 59,25 C60,18 52,16 48,22 Z"
                  fill="#EF4444"
                  stroke="#7F1D1D"
                  strokeWidth="1.5"
                />
                <path
                  d="M65,20 C62,15 55,17 56,23 C57,28 65,33 65,33 C65,33 73,28 74,23 C75,17 68,15 65,20 Z"
                  fill="#F87171"
                  stroke="#7F1D1D"
                  strokeWidth="1.5"
                />
                <path d="M30,15 Q55,5 80,15" fill="none" stroke="#FDE047" strokeWidth="2" strokeDasharray="3 3" />
                <path d="M30,39 Q55,48 80,39" fill="none" stroke="#FDE047" strokeWidth="2" strokeDasharray="3 3" />
                <rect x="82" y="7" width="22" height="38" rx="4" fill="#FDE047" stroke="#713F12" strokeWidth="2" />
                <rect x="85" y="12" width="16" height="24" rx="1.5" fill="#BFDBFE" />
              </svg>
              <div className="leading-tight">
                <span className="block text-[13px] font-black tracking-wide text-white drop-shadow sm:text-sm">
                  {t.modeFriendsTitle}
                </span>
                <span className="block text-[10px] font-bold text-[#FFE074]">
                  {t.modeFriendsSub}
                </span>
              </div>
            </button>

            {/* 3. COMPUTER */}
            <button
              type="button"
              onClick={() => setActiveSheet('computer')}
              className="group relative flex min-h-[96px] flex-col items-center justify-between rounded-2xl border-[3px] border-[#F5C542] bg-gradient-to-b from-[#1D6CE0] via-[#134BA8] to-[#0A2E73] px-2 py-2 shadow-[0_5px_0_#9A6A0B,0_10px_20px_rgba(0,0,0,0.4)] transition-transform duration-150 hover:brightness-110 active:translate-y-0.5 sm:min-h-[114px] sm:py-2.5"
            >
              <svg viewBox="0 0 84 52" className="h-11 w-auto sm:h-13" aria-hidden="true">
                <rect x="22" y="5" width="40" height="42" rx="6" fill="#FDE047" stroke="#713F12" strokeWidth="2" />
                <rect x="26" y="10" width="32" height="27" rx="3" fill="#0F172A" />
                <text x="42" y="29" textAnchor="middle" fill="#FDE047" fontSize="14" fontWeight="900">
                  VS
                </text>
                <circle cx="42" cy="42" r="2" fill="#713F12" />
              </svg>
              <div className="leading-tight">
                <span className="block text-sm font-black tracking-wide text-white drop-shadow sm:text-base">
                  {t.modeComputerTitle}
                </span>
                <span className="block text-[10px] font-bold text-[#FFE074]">
                  {t.modeComputerSub}
                </span>
              </div>
            </button>

            {/* 4. PASS N PLAY */}
            <button
              type="button"
              onClick={openPassPlaySheet}
              className="group relative flex min-h-[96px] flex-col items-center justify-between rounded-2xl border-[3px] border-[#F5C542] bg-gradient-to-b from-[#1D6CE0] via-[#134BA8] to-[#0A2E73] px-2 py-2 shadow-[0_5px_0_#9A6A0B,0_10px_20px_rgba(0,0,0,0.4)] transition-transform duration-150 hover:brightness-110 active:translate-y-0.5 sm:min-h-[114px] sm:py-2.5"
            >
              <svg viewBox="0 0 110 52" className="h-11 w-auto sm:h-13" aria-hidden="true">
                {/* Left Seated Player */}
                <circle cx="24" cy="14" r="6" fill="#FDE047" />
                <path d="M12,44 L17,22 L29,22 L33,34 L42,35 L42,44 Z" fill="#FDE047" />
                {/* Board Between */}
                <polygon points="44,34 66,34 72,42 38,42" fill="#FDE047" stroke="#713F12" strokeWidth="1.5" />
                {/* Right Seated Player */}
                <circle cx="86" cy="14" r="6" fill="#FDE047" />
                <path d="M98,44 L93,22 L81,22 L77,34 L68,35 L68,44 Z" fill="#FDE047" />
              </svg>
              <div className="leading-tight">
                <span className="block text-sm font-black tracking-wide text-white drop-shadow sm:text-base">
                  {t.modePassPlayTitle}
                </span>
                <span className="block text-[10px] font-bold text-[#FFE074]">
                  {t.modePassPlaySub}
                </span>
              </div>
            </button>
          </div>

          {/* Compact Secondary Action Strip (Share, Voice Chat, Rules) */}
          <div className="flex w-full items-center justify-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onOpenChat}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-[#F5C542]/70 bg-[#0A3178]/90 px-2.5 text-xs font-bold text-[#FFE074] shadow transition-transform active:scale-[0.98] whitespace-nowrap"
            >
              <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{voiceActive ? t.voiceLiveLabel(voicePeerCount) : t.voiceChatBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShareGame()}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-[#F5C542] bg-gradient-to-b from-[#FFE074] to-[#E5A922] px-2.5 text-xs font-black text-[#1E1404] shadow-[0_3px_0_#9A6A0B] transition-transform active:scale-[0.98] whitespace-nowrap"
            >
              {shareCopied ? (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.linkCopied}</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.inviteFriendsBtn}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setLegalTab('about')}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-[#F5C542]/70 bg-[#0A3178]/90 px-2.5 text-xs font-bold text-[#FFE074] shadow transition-transform active:scale-[0.98] whitespace-nowrap"
            >
              <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t.rulesHelpBtn}</span>
            </button>
          </div>
        </div>

        {/* Desktop Right Live Board Preview */}
        <div className="hidden items-center justify-center lg:flex">
          <div className="w-full max-w-[490px] rounded-2xl border-4 border-[#F5C542]/85 bg-[#08245A]/80 p-3 shadow-[0_18px_45px_rgba(0,0,0,0.45)]">
            <LudoBoard
              seats={seats}
              tokens={previewTokens}
              currentPlayer="red"
              legalMoves={[]}
              canSelectToken={false}
              onSelectToken={() => {}}
              captureBursts={[]}
            />
          </div>
        </div>
      </main>

      {/* Bottom Royal Blue Arcade Navigation Bar */}
      <nav
        aria-label={t.navMainAria}
        className="relative z-20 mx-auto grid h-[58px] w-full max-w-[680px] shrink-0 grid-cols-5 items-end border-t-2 border-[#60A5FA]/40 bg-gradient-to-b from-[#134BA8] to-[#08255E] px-1 pb-1 shadow-[0_-6px_20px_rgba(0,0,0,0.35)] lg:rounded-t-2xl lg:border-x-2"
      >
        <button
          type="button"
          onClick={onOpenProfile}
          className="flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-bold text-[#DBEAFE] transition-colors hover:text-[#FFE074]"
        >
          <User className="h-4.5 w-4.5 text-[#FFE074]" aria-hidden="true" />
          <span className="truncate">{t.navProfile}</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenOnlineLobby('private')}
          className="flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-bold text-[#DBEAFE] transition-colors hover:text-[#FFE074]"
        >
          <Users className="h-4.5 w-4.5 text-[#FFE074]" aria-hidden="true" />
          <span className="truncate">{t.navFriendsRoom}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSheet(null)}
          className="relative -top-2 flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-[#FFE074] bg-gradient-to-b from-[#2E82F5] to-[#134BA8] text-[10px] font-black text-white shadow-[0_4px_12px_rgba(0,0,0,0.4)]"
        >
          <Home className="h-5 w-5 text-[#FFE074]" aria-hidden="true" />
          <span>{t.navHome}</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenOnlineLobby('quick')}
          className="flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-bold text-[#DBEAFE] transition-colors hover:text-[#FFE074]"
        >
          <Globe className="h-4.5 w-4.5 text-[#FFE074]" aria-hidden="true" />
          <span className="truncate">{t.navOnline}</span>
        </button>

        <button
          type="button"
          onClick={onOpenLanguage}
          className="flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-bold text-[#DBEAFE] transition-colors hover:text-[#FFE074]"
        >
          <Languages className="h-4.5 w-4.5 text-[#FFE074]" aria-hidden="true" />
          <span className="truncate">{t.changeLanguage}</span>
        </button>
      </nav>

      {/* Computer Mode Setup Sheet */}
      {activeSheet === 'computer' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="computer-sheet-title"
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
        >
          <div className="w-full max-w-md rounded-t-3xl border-t-4 border-[#F5C542] bg-[#0B3073] p-5 text-white shadow-2xl sm:rounded-3xl sm:border-4">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-[#FFE074]" aria-hidden="true" />
                <h2 id="computer-sheet-title" className="text-lg font-black text-white">
                  {t.computerSheetTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                aria-label={t.close}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {COMPUTER_PRESETS.map((preset) => {
                const title = preset.id === '1v1' ? t.bot1v1Title : t.bot1v3Title;
                const sub = preset.id === '1v1' ? t.bot1v1Sub : t.bot1v3Sub;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPresetAndStart(preset.config)}
                    className="flex min-h-[60px] w-full items-center justify-between rounded-2xl border-2 border-[#F5C542] bg-gradient-to-r from-[#1A5BC2] to-[#0E3A8A] px-4 py-3 text-left shadow transition-transform active:scale-[0.98]"
                  >
                    <div>
                      <span className="block text-sm font-black text-white">{title}</span>
                      <span className="block text-xs text-[#BFDBFE]">{sub}</span>
                    </div>
                    <span className="flex h-9 items-center gap-1 rounded-xl bg-[#F5C542] px-3 text-xs font-black text-[#1A1205]">
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      {t.playBtn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Pass N Play Setup Sheet */}
      {activeSheet === 'passplay' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="passplay-sheet-title"
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
        >
          <div className="flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-3xl border-t-4 border-[#F5C542] bg-[#0B3073] p-5 text-white shadow-2xl sm:rounded-3xl sm:border-4">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-[#FFE074]" aria-hidden="true" />
                <h2 id="passplay-sheet-title" className="text-lg font-black text-white">
                  {t.passPlaySheetTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                aria-label={t.close}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex-1 space-y-3 overflow-y-auto pr-0.5">
              <div className="grid grid-cols-2 gap-2">
                {PASS_PLAY_PRESETS.map((preset) => {
                  const selected = matchesPreset(preset.config);
                  const label = preset.id === '2p' ? t.pp2p : t.pp4p;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.config)}
                      className={`min-h-[42px] rounded-xl border-2 px-2 text-xs font-bold transition-colors ${
                        selected
                          ? 'border-[#FFE074] bg-[#F5C542] text-[#1A1205]'
                          : 'border-white/20 bg-[#08245A] text-white hover:border-[#F5C542]/70'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                {seats.map((seat) => {
                  const meta = PLAYER_META[seat.color];
                  const isOff = seat.type === 'off';
                  return (
                    <div
                      key={seat.color}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 ${
                        isOff
                          ? 'border-white/10 bg-[#071E4B]/70 opacity-60'
                          : 'border-[#F5C542]/45 bg-[#12429A]'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="h-3.5 w-3.5 shrink-0 rounded-full border border-white"
                          style={{ backgroundColor: meta.hex }}
                        />
                        <input
                          type="text"
                          value={seat.name}
                          maxLength={14}
                          disabled={isOff}
                          onChange={(e) => setSeatName(seat.color, e.target.value)}
                          aria-label={t.playerNameAria(t.colors[seat.color])}
                          className="w-full min-w-0 bg-transparent text-sm font-bold text-white placeholder-white/60 focus:outline-none disabled:cursor-not-allowed"
                        />
                      </div>

                      <div className="flex shrink-0 items-center gap-1 rounded-lg bg-[#071E4B] p-0.5">
                        {(['human', 'bot', 'off'] as SeatType[]).map((typeOption) => {
                          const selected = seat.type === typeOption;
                          const cannotDisable =
                            typeOption === 'off' && seat.type !== 'off' && activeCount <= 2;
                          return (
                            <button
                              key={typeOption}
                              type="button"
                              disabled={cannotDisable}
                              onClick={() => setSeatType(seat.color, typeOption)}
                              className={`flex h-8 items-center gap-1 rounded-md px-2 text-[11px] font-bold transition-colors disabled:opacity-35 ${
                                selected
                                  ? 'bg-[#F5C542] text-[#1A1205]'
                                  : 'text-white/80 hover:text-white'
                              }`}
                            >
                              {typeOption === 'human' && <User className="h-3 w-3" aria-hidden="true" />}
                              {typeOption === 'bot' && <Bot className="h-3 w-3" aria-hidden="true" />}
                              <span>
                                {typeOption === 'human'
                                  ? t.seatHuman
                                  : typeOption === 'bot'
                                  ? t.seatBot
                                  : t.seatOff}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveSheet(null);
                onStartGame();
              }}
              className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#FFE074] to-[#E5A922] px-5 text-base font-black text-[#1A1205] shadow-[0_4px_0_#9A6A0B] active:translate-y-0.5"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>{t.startGameBtn}</span>
            </button>
          </div>
        </div>
      )}

      {legalTab && (
        <LegalInfoModal initialTab={legalTab} onClose={() => setLegalTab(null)} />
      )}
    </div>
  );
}
