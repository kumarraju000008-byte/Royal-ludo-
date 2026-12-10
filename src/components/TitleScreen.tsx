import { useState } from 'react';
import {
  Bot,
  Check,
  Globe,
  MessageSquare,
  Mic,
  Music,
  PhoneCall,
  Play,
  Share2,
  User,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  PLAYER_META,
  PLAYER_ORDER,
  PlayerColor,
  SeatConfig,
  SeatType,
  createInitialTokens,
} from '../game/ludoEngine';
import { PlayerCardData, getGenderLabel } from '../game/playerProfileService';
import { AdBannerSlot } from './AdBannerSlot';
import { LegalInfoModal } from './LegalInfoModal';
import { LudoBoard } from './LudoBoard';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';
import { PlayerAvatar } from './PlayerAvatar';

interface TitleScreenProps {
  seats: SeatConfig[];
  onUpdateSeats: (seats: SeatConfig[]) => void;
  onStartGame: () => void;
  onOpenOnlineLobby: () => void;
  onOpenProfile: () => void;
  playerProfile: PlayerCardData | null;
  muted: boolean;
  onToggleMute: () => void;
  musicEnabled: boolean;
  onToggleMusic: () => void;
  onOpenChat: () => void;
  unreadChatCount?: number;
  voiceActive?: boolean;
  voicePeerCount?: number;
}

const PRESETS: { id: string; label: string; config: Record<PlayerColor, SeatType> }[] = [
  {
    id: '1v1',
    label: '1 खिलाड़ी vs बॉट',
    config: { red: 'human', green: 'off', yellow: 'bot', blue: 'off' },
  },
  {
    id: '1v3',
    label: '1 बनाम 3 बॉट',
    config: { red: 'human', green: 'bot', yellow: 'bot', blue: 'bot' },
  },
  {
    id: '2p',
    label: '2 दोस्त (लोकल)',
    config: { red: 'human', green: 'off', yellow: 'human', blue: 'off' },
  },
  {
    id: '4p',
    label: '4 दोस्त (लोकल)',
    config: { red: 'human', green: 'human', yellow: 'human', blue: 'human' },
  },
];

export function TitleScreen({
  seats,
  onUpdateSeats,
  onStartGame,
  onOpenOnlineLobby,
  onOpenProfile,
  playerProfile,
  muted,
  onToggleMute,
  musicEnabled,
  onToggleMusic,
  onOpenChat,
  unreadChatCount = 0,
  voiceActive = false,
  voicePeerCount = 0,
}: TitleScreenProps) {
  const [previewTokens] = useState(() => createInitialTokens(PLAYER_ORDER));
  const [modeTab, setModeTab] = useState<'online' | 'offline'>('online');
  const [legalTab, setLegalTab] = useState<'about' | 'privacy' | 'terms' | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const activeCount = seats.filter((s) => s.type !== 'off').length;

  const handleShareGame = async () => {
    const shareUrl = window.location.origin + window.location.pathname;
    const shareData = {
      title: 'रॉयल लूडो – Royal Ludo',
      text: 'आओ मेरे साथ रॉयल लूडो खेलो — ऑनलाइन रूम, मैचिंग और वॉइस चैट के साथ!',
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

  return (
    <div className="relative flex min-h-dvh w-full flex-col overflow-x-hidden overflow-y-auto bg-[#160F0B] lg:h-screen lg:overflow-hidden">
      {/* Generated Rosewood Tabletop Backdrop */}
      <img
        src="/src/assets/images/ludo_tabletop_wood_1796784511310.jpg"
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#140D09]/92 via-[#1A110C]/85 to-[#140D09]/80 lg:bg-gradient-to-r lg:from-[#140D09]/92 lg:via-[#1A110C]/80 lg:to-[#140D09]/65"
      />

      {/* Minimal Top Utility Strip */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-4 pt-3.5 sm:px-8 sm:pt-5">
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="अपनी प्रोफाइल देखें या बदलें"
          className="flex min-h-[44px] min-w-0 items-center gap-2 rounded-xl border border-[#E5B94C]/35 bg-[#241913]/90 px-2.5 py-1 text-left transition-colors hover:border-[#E5B94C] shrink"
        >
          <PlayerAvatar card={playerProfile} size="sm" />
          <div className="min-w-0">
            <span className="block max-w-[96px] sm:max-w-[140px] truncate text-xs font-bold text-[#FAF4E6]">
              {playerProfile?.displayName || 'लॉगिन करें'}
            </span>
            <span className="block text-[10px] text-[#C5B193]">
              {playerProfile
                ? getGenderLabel(playerProfile.gender) || 'प्रोफाइल बदलें'
                : 'ऑनलाइन व प्रोफाइल'}
            </span>
          </div>
        </button>

        <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenChat}
            aria-label="वॉइस और लाइव चैट खोलें"
            className={`flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#E5B94C] whitespace-nowrap shrink-0 ${
              voiceActive
                ? 'border-[#E5B94C] bg-[#362417] text-[#F6D57A]'
                : 'border-[#E5B94C]/35 bg-[#241913]/90 text-[#F6D57A] hover:border-[#E5B94C] hover:bg-[#2F2119]'
            }`}
          >
            {voiceActive ? (
              <Mic className="h-4 w-4 text-[#E5B94C]" aria-hidden="true" />
            ) : (
              <MessageSquare className="h-4 w-4 text-[#E5B94C]" aria-hidden="true" />
            )}
            <span>
              {voiceActive
                ? `वॉइस लाइव (${voicePeerCount})`
                : unreadChatCount > 0
                ? `चैट (${unreadChatCount})`
                : 'चैट / वॉइस'}
            </span>
          </button>

          <PWAInstallButton compact />

          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={musicEnabled ? 'संगीत बंद करें' : 'संगीत चालू करें'}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-lg border px-2.5 sm:px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#E5B94C] whitespace-nowrap shrink-0 ${
              musicEnabled
                ? 'border-[#E5B94C]/45 bg-[#2A1D15]/95 text-[#F6D57A] hover:border-[#E5B94C]'
                : 'border-[#E5B94C]/20 bg-[#241913]/85 text-[#B5A183] hover:border-[#E5B94C]/50'
            }`}
          >
            <Music
              className={`h-4 w-4 ${musicEnabled ? 'text-[#E5B94C]' : 'text-[#9D8A70]'}`}
              aria-hidden="true"
            />
            <span>{musicEnabled ? 'संगीत' : 'बंद'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'आवाज़ चालू करें' : 'आवाज़ बंद करें'}
            className="flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E5B94C]/25 bg-[#241913]/85 px-2.5 sm:px-3 text-xs font-medium text-[#F5EAD3] transition-colors hover:border-[#E5B94C]/60 hover:bg-[#2F2119] focus-visible:outline-2 focus-visible:outline-[#E5B94C] whitespace-nowrap shrink-0"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-[#D5C3A5]" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#E5B94C]" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{muted ? 'म्यूट' : 'आवाज़'}</span>
          </button>
        </div>
      </div>
      <OfflineIndicator />

      {/* Main Split Stage */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1320px] flex-1 items-start justify-between gap-8 px-4 pt-3 pb-6 sm:px-8 lg:items-center lg:pt-0">
        {/* Left Setup & Title Lockup */}
        <div className="mx-auto flex w-full max-w-[520px] flex-col justify-center gap-4 lg:mx-0">
          {/* Bespoke Inline SVG Crest + Title + Hindi Headline */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <svg
                viewBox="0 0 64 64"
                className="h-11 w-11 shrink-0 sm:h-12 sm:w-12"
                aria-hidden="true"
              >
                <rect x="4" y="4" width="56" height="56" rx="12" fill="#2A1C15" stroke="#E5B94C" strokeWidth="2.5" />
                <polygon points="14,14 32,32 14,50" fill="#C83232" />
                <polygon points="14,14 50,14 32,32" fill="#1F8A4C" />
                <polygon points="50,14 50,50 32,32" fill="#D99B16" />
                <polygon points="14,50 50,50 32,32" fill="#2463B8" />
                <circle cx="32" cy="32" r="7" fill="#FAF4E6" stroke="#8B6A3A" strokeWidth="2" />
              </svg>
              <div className="min-w-0">
                <h1
                  style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
                  className="text-3xl font-bold tracking-tight text-[#FAF4E6] sm:text-5xl"
                >
                  रॉयल लूडो
                </h1>
                <p className="text-[11px] font-medium tracking-wider text-[#C5B193] uppercase">
                  Royal Ludo · Classic Board
                </p>
              </div>
            </div>

            <p className="text-lg font-bold leading-snug text-[#F6D57A] sm:text-xl">
              अपने दोस्तों के साथ खेलो लूडो और एन्जॉय करो वॉइस चैट के साथ!
            </p>
          </div>

          {/* Dedicated Online vs Offline Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#E5B94C]/25 bg-[#1C130E] p-1">
            <button
              type="button"
              onClick={() => setModeTab('online')}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                modeTab === 'online'
                  ? 'bg-[#E5B94C] text-[#1A110B]'
                  : 'text-[#D7C7AE] hover:text-[#FAF4E6]'
              }`}
            >
              <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>ऑनलाइन रूम / मैचिंग</span>
            </button>
            <button
              type="button"
              onClick={() => setModeTab('offline')}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                modeTab === 'offline'
                  ? 'bg-[#E5B94C] text-[#1A110B]'
                  : 'text-[#D7C7AE] hover:text-[#FAF4E6]'
              }`}
            >
              <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>ऑफलाइन (बॉट / लोकल)</span>
            </button>
          </div>

          {modeTab === 'online' ? (
            /* Online Multiplayer Panel */
            <div className="flex flex-col gap-3 rounded-xl border border-[#E5B94C]/25 bg-[#221712]/92 p-4">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#FAF4E6]">
                  ऑनलाइन खिलाड़ियों या दोस्तों के साथ खेलें
                </h2>
                <p className="text-xs leading-relaxed text-[#D7C7AE]">
                  तुरंत मैचिंग से नए खिलाड़ियों से जुड़ें, या प्राइवेट रूम कोड बनाकर दोस्तों को आमंत्रित करें—वॉइस चैट और गिफ्ट के साथ।
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={onOpenOnlineLobby}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#E5B94C] px-4 text-sm sm:text-base font-bold text-[#1A110B] shadow-[0_8px_24px_rgba(229,185,76,0.28)] transition-transform duration-150 hover:bg-[#EEC662] active:scale-[0.98] whitespace-nowrap"
                >
                  <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>ऑनलाइन रूम / मैचिंग</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenChat}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#E5B94C]/45 bg-[#2A1D16] px-4 text-sm font-bold text-[#F6D57A] transition-colors hover:border-[#E5B94C] hover:bg-[#33231B] whitespace-nowrap"
                >
                  <PhoneCall className="h-4 w-4 shrink-0 text-[#E5B94C]" aria-hidden="true" />
                  <span>
                    {voiceActive
                      ? `वॉइस चैट लाइव (${voicePeerCount})`
                      : 'दोस्तों के साथ वॉइस चैट'}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={onStartGame}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#18100C] px-4 text-xs font-semibold text-[#EADCC4] transition-colors hover:border-[#E5B94C]/45 hover:text-[#FAF4E6]"
              >
                <Play className="h-3.5 w-3.5 fill-current text-[#E5B94C]" aria-hidden="true" />
                <span>बिना इंटरनेट ऑफलाइन खेल शुरू करें</span>
              </button>
            </div>
          ) : (
            /* Offline Bots & Pass-and-Play Panel */
            <div className="flex flex-col gap-3.5">
              {/* Preset Mode Segmented Buttons */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-[#C5B193]">ऑफलाइन मोड चुनें</span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {PRESETS.map((preset) => {
                    const active = matchesPreset(preset.config);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset.config)}
                        className={`min-h-[44px] rounded-lg border px-2 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E5B94C] ${
                          active
                            ? 'border-[#E5B94C] bg-[#E5B94C] text-[#1A110B]'
                            : 'border-[#E5B94C]/20 bg-[#261B15]/90 text-[#EADCC4] hover:border-[#E5B94C]/50 hover:bg-[#32231B]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Offline Primary Start CTA */}
              <button
                type="button"
                onClick={onStartGame}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#E5B94C] px-5 text-base font-bold text-[#1A110B] shadow-[0_8px_24px_rgba(229,185,76,0.28)] transition-transform duration-150 hover:bg-[#EEC662] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF4E6] whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>ऑफलाइन खेल शुरू करें</span>
              </button>

              {/* Custom Seat Selector */}
              <div className="flex flex-col gap-2 rounded-xl border border-[#E5B94C]/20 bg-[#221712]/90 p-3">
                <div className="flex items-center justify-between text-xs text-[#C5B193]">
                  <span>खिलाड़ी और सीटें</span>
                  <span className="font-mono tabular-nums">{activeCount} सक्रिय</span>
                </div>
                <div className="flex flex-col gap-2">
                  {seats.map((seat) => {
                    const meta = PLAYER_META[seat.color];
                    const isOff = seat.type === 'off';
                    return (
                      <div
                        key={seat.color}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 transition-opacity ${
                          isOff
                            ? 'border-white/5 bg-[#1B120E]/60 opacity-60'
                            : 'border-[#E5B94C]/15 bg-[#2B1D17]'
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#FAF4E6]/80"
                            style={{ backgroundColor: meta.hex }}
                          />
                          <input
                            type="text"
                            value={seat.name}
                            maxLength={14}
                            disabled={isOff}
                            onChange={(e) => setSeatName(seat.color, e.target.value)}
                            aria-label={`${meta.label} खिलाड़ी का नाम`}
                            className="w-full min-w-0 bg-transparent text-base font-medium text-[#FAF4E6] placeholder-[#9B886C] focus:outline-none disabled:cursor-not-allowed sm:text-sm"
                          />
                        </div>

                        <div className="flex shrink-0 items-center gap-1 rounded-md bg-[#18100C] p-0.5">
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
                                className={`flex h-9 items-center gap-1 rounded px-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5B94C] disabled:cursor-not-allowed disabled:opacity-35 sm:h-7 ${
                                  selected
                                    ? 'bg-[#E5B94C] text-[#1A110B]'
                                    : 'text-[#C5B193] hover:text-[#FAF4E6]'
                                }`}
                              >
                                {typeOption === 'human' && <User className="h-3 w-3" aria-hidden="true" />}
                                {typeOption === 'bot' && <Bot className="h-3 w-3" aria-hidden="true" />}
                                <span>
                                  {typeOption === 'human'
                                    ? 'इंसान'
                                    : typeOption === 'bot'
                                    ? 'बॉट'
                                    : 'बंद'}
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
            </div>
          )}

          {/* Optional Front-Page AdSense Banner (renders only when configured) */}
          <AdBannerSlot slotId={import.meta.env.VITE_ADSENSE_HOME_SLOT_ID} />

          {/* Controls Hint + Share + Legal Info Links */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void handleShareGame()}
                className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E5B94C]/30 bg-[#241913]/90 px-3.5 text-xs font-semibold text-[#F6D57A] transition-colors hover:border-[#E5B94C] hover:bg-[#2F2119] whitespace-nowrap"
              >
                {shareCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#E5B94C]" aria-hidden="true" />
                    <span>लिंक कॉपी हो गया!</span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-3.5 w-3.5 text-[#E5B94C]" aria-hidden="true" />
                    <span>दोस्तों को गेम शेयर करें</span>
                  </>
                )}
              </button>
            </div>

            <p className="text-center text-xs text-[#B7A489]">
              फ़ोन पर पासा और गोटी टैप करें · कीबोर्ड: Space / 1–4
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-[#9D8A70]">
              <button
                type="button"
                onClick={() => setLegalTab('about')}
                className="min-h-[36px] px-1 underline-offset-2 hover:text-[#E5B94C] hover:underline"
              >
                हमारे बारे में
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setLegalTab('privacy')}
                className="min-h-[36px] px-1 underline-offset-2 hover:text-[#E5B94C] hover:underline"
              >
                प्राइवेसी पॉलिसी
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setLegalTab('terms')}
                className="min-h-[36px] px-1 underline-offset-2 hover:text-[#E5B94C] hover:underline"
              >
                नियम
              </button>
            </div>
          </div>
        </div>

        {/* Right Live Board Showcase (Desktop) */}
        <div className="hidden flex-1 items-center justify-center lg:flex">
          <div className="w-full max-w-[540px] opacity-95 transition-transform duration-300">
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
      </div>

      {legalTab && (
        <LegalInfoModal initialTab={legalTab} onClose={() => setLegalTab(null)} />
      )}
    </div>
  );
}
