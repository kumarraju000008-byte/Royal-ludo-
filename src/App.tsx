import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquare, Mic, Music, Pause, Volume2, VolumeX } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PauseModal, VictoryModal } from './components/GameModals';
import { LudoBoard } from './components/LudoBoard';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OnlineChatDrawer } from './components/OnlineChatDrawer';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PlayerSeatCard } from './components/PlayerSeatCard';
import { TactileDice } from './components/TactileDice';
import { TitleScreen } from './components/TitleScreen';
import {
  LegalMove,
  PLAYER_META,
  PLAYER_ORDER,
  PlayerColor,
  PlayerStats,
  SeatConfig,
  TokenState,
  chooseBotMove,
  createInitialStats,
  createInitialTokens,
  getLegalMoves,
  getTokenBoardXY,
} from './game/ludoEngine';
import { bgMusic } from './game/bgMusic';
import { soundFx } from './game/soundFx';

type GameScreen = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
type TurnPhase = 'AWAIT_ROLL' | 'ROLLING' | 'AWAIT_MOVE' | 'ANIMATING';

interface CaptureBurst {
  id: number;
  x: number;
  y: number;
  color: PlayerColor;
}

const DEFAULT_SEATS: SeatConfig[] = [
  { color: 'red', name: 'Player 1', type: 'human' },
  { color: 'green', name: 'Emerald Bot', type: 'bot' },
  { color: 'yellow', name: 'Marigold Bot', type: 'bot' },
  { color: 'blue', name: 'Sapphire Bot', type: 'bot' },
];

function getInitialMuted(): boolean {
  try {
    return localStorage.getItem('royal-ludo-muted') === '1';
  } catch {
    return false;
  }
}

function getInitialMusicEnabled(): boolean {
  try {
    return localStorage.getItem('royal-ludo-music') !== '0';
  } catch {
    return true;
  }
}

export default function App() {
  const [gameScreen, setGameScreen] = useState<GameScreen>('TITLE_MENU');
  const [seats, setSeats] = useState<SeatConfig[]>(DEFAULT_SEATS);
  const [tokens, setTokens] = useState<Record<PlayerColor, TokenState[]>>(() =>
    createInitialTokens(PLAYER_ORDER)
  );
  const [stats, setStats] = useState<Record<PlayerColor, PlayerStats>>(() =>
    createInitialStats()
  );
  const [currentPlayer, setCurrentPlayer] = useState<PlayerColor>('red');
  const [turnPhase, setTurnPhase] = useState<TurnPhase>('AWAIT_ROLL');
  const [diceValue, setDiceValue] = useState<number>(6);
  const [consecutiveSixes, setConsecutiveSixes] = useState<number>(0);
  const [legalMoves, setLegalMoves] = useState<LegalMove[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>('Roll the dice to begin');
  const [eventFeed, setEventFeed] = useState<string[]>([]);
  const [captureBursts, setCaptureBursts] = useState<CaptureBurst[]>([]);
  const [winnerColor, setWinnerColor] = useState<PlayerColor | null>(null);
  const [standings, setStandings] = useState<PlayerColor[]>([]);
  const [muted, setMuted] = useState<boolean>(getInitialMuted);
  const [musicEnabled, setMusicEnabled] = useState<boolean>(getInitialMusicEnabled);
  const [chatOpen, setChatOpen] = useState<boolean>(false);
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);
  const [voiceActive, setVoiceActive] = useState<boolean>(false);
  const [voicePeerCount, setVoicePeerCount] = useState<number>(0);

  const matchSessionRef = useRef<number>(0);
  const timersRef = useRef<number[]>([]);
  const tokensRef = useRef(tokens);

  useEffect(() => {
    tokensRef.current = tokens;
  }, [tokens]);

  useEffect(() => {
    soundFx.setMuted(muted);
    try {
      localStorage.setItem('royal-ludo-muted', muted ? '1' : '0');
    } catch {
      // Ignore storage failures
    }
  }, [muted]);

  useEffect(() => {
    bgMusic.setEnabled(musicEnabled);
    try {
      localStorage.setItem('royal-ludo-music', musicEnabled ? '1' : '0');
    } catch {
      // Ignore storage failures
    }
  }, [musicEnabled]);

  useEffect(() => {
    bgMusic.setDucked(voiceActive);
  }, [voiceActive]);

  useEffect(() => {
    const handleUnlock = () => {
      bgMusic.unlock();
    };
    window.addEventListener('pointerdown', handleUnlock, { once: true });
    window.addEventListener('keydown', handleUnlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  const activeSeats = useMemo(
    () => seats.filter((s) => s.type !== 'off'),
    [seats]
  );
  const activeColors = useMemo(
    () => activeSeats.map((s) => s.color),
    [activeSeats]
  );

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  const pushEvent = useCallback((msg: string) => {
    setEventFeed((prev) => [msg, ...prev].slice(0, 4));
  }, []);

  const getSeatDisplayName = useCallback(
    (color: PlayerColor) => {
      const seat = seats.find((s) => s.color === color);
      return seat?.name.trim() || PLAYER_META[color].defaultName;
    },
    [seats]
  );

  const getNextPlayer = useCallback(
    (fromColor: PlayerColor): PlayerColor => {
      const idx = activeColors.indexOf(fromColor);
      if (idx === -1) return activeColors[0] ?? 'red';
      return activeColors[(idx + 1) % activeColors.length];
    },
    [activeColors]
  );

  const startMatch = useCallback(() => {
    clearAllTimers();
    matchSessionRef.current += 1;

    const firstColor = activeColors[0] ?? 'red';
    setTokens(createInitialTokens(activeColors));
    setStats(createInitialStats());
    setCurrentPlayer(firstColor);
    setTurnPhase('AWAIT_ROLL');
    setDiceValue(6);
    setConsecutiveSixes(0);
    setLegalMoves([]);
    setCaptureBursts([]);
    setWinnerColor(null);
    setStandings([]);
    setEventFeed([`Match started · ${activeColors.length} players`]);
    setStatusMessage(`${getSeatDisplayName(firstColor)}'s turn — roll the die`);
    setGameScreen('PLAYING');
  }, [activeColors, clearAllTimers, getSeatDisplayName]);

  const returnToMenu = useCallback(() => {
    clearAllTimers();
    matchSessionRef.current += 1;
    setGameScreen('TITLE_MENU');
  }, [clearAllTimers]);

  const executeMove = useCallback(
    (move: LegalMove, rolledVal: number) => {
      const session = matchSessionRef.current;
      const movingColor = currentPlayer;
      const moverName = getSeatDisplayName(movingColor);

      setTurnPhase('ANIMATING');
      setLegalMoves([]);

      const steps = move.exitsYard
        ? [0]
        : Array.from(
            { length: move.toProgress - move.fromProgress },
            (_, i) => move.fromProgress + i + 1
          );

      if (move.exitsYard) {
        soundFx.playYardExit();
      }

      const runStep = (stepIdx: number) => {
        if (matchSessionRef.current !== session) return;

        const targetProgress = steps[stepIdx];
        if (!move.exitsYard) {
          soundFx.playStepHop(stepIdx);
        }

        setTokens((prev) => ({
          ...prev,
          [movingColor]: prev[movingColor].map((t) =>
            t.id === move.tokenId ? { ...t, progress: targetProgress } : t
          ),
        }));

        if (stepIdx < steps.length - 1) {
          scheduleTimeout(() => runStep(stepIdx + 1), 95);
          return;
        }

        // Landing resolution
        const landingXY = getTokenBoardXY({
          id: move.tokenId,
          color: movingColor,
          progress: move.toProgress,
        });

        setTokens((prev) => {
          const next = { ...prev };
          next[movingColor] = prev[movingColor].map((t) =>
            t.id === move.tokenId ? { ...t, progress: move.toProgress } : t
          );
          for (const cap of move.captures) {
            next[cap.color] = next[cap.color].map((t) =>
              t.id === cap.tokenId ? { ...t, progress: -1 } : t
            );
          }
          tokensRef.current = next;
          return next;
        });

        if (move.captures.length > 0) {
          soundFx.playCapture();
          const burstId = Date.now() + Math.random();
          setCaptureBursts((prev) => [
            ...prev,
            { id: burstId, x: landingXY.x, y: landingXY.y, color: movingColor },
          ]);
          scheduleTimeout(() => {
            setCaptureBursts((prev) => prev.filter((b) => b.id !== burstId));
          }, 480);

          setStats((prev) => {
            const next = { ...prev };
            next[movingColor] = {
              ...next[movingColor],
              captures: next[movingColor].captures + move.captures.length,
            };
            for (const cap of move.captures) {
              next[cap.color] = {
                ...next[cap.color],
                capturedCount: next[cap.color].capturedCount + 1,
              };
            }
            return next;
          });

          const capNames = move.captures
            .map((c) => getSeatDisplayName(c.color))
            .join(', ');
          pushEvent(`${moverName} captured ${capNames}`);
        } else if (move.exitsYard) {
          pushEvent(`${moverName} deployed token #${move.tokenId + 1}`);
        } else if (move.reachesHome) {
          soundFx.playHomeGoal();
          pushEvent(`${moverName} brought token #${move.tokenId + 1} home`);
        }

        // Delay slightly for state settle then check victory or bonus roll
        scheduleTimeout(() => {
          if (matchSessionRef.current !== session) return;

          const latestTokens = tokensRef.current;
          const moverTokens = latestTokens[movingColor];
          const allHome =
            moverTokens.length === 4 &&
            moverTokens.every((t) => t.progress === 56);

          if (allHome) {
            const others = activeColors
              .filter((c) => c !== movingColor)
              .sort((a, b) => {
                const aScore = latestTokens[a].reduce(
                  (acc, t) => acc + (t.progress === 56 ? 100 : Math.max(t.progress, 0)),
                  0
                );
                const bScore = latestTokens[b].reduce(
                  (acc, t) => acc + (t.progress === 56 ? 100 : Math.max(t.progress, 0)),
                  0
                );
                return bScore - aScore;
              });
            setStandings([movingColor, ...others]);

            setStats((prev) => ({
              ...prev,
              [movingColor]: { ...prev[movingColor], finishedOrder: 1 },
            }));
            setWinnerColor(movingColor);
            setStatusMessage(`${moverName} wins the match!`);
            soundFx.playVictory();
            setGameScreen('GAME_OVER');
            return;
          }

          const getsBonusRoll =
            rolledVal === 6 || move.captures.length > 0 || move.reachesHome;

          if (getsBonusRoll) {
            const reason =
              move.captures.length > 0
                ? 'Capture bonus!'
                : move.reachesHome
                ? 'Home bonus!'
                : 'Rolled a 6!';
            setStatusMessage(`${reason} ${moverName} rolls again`);
            setTurnPhase('AWAIT_ROLL');
          } else {
            const nextColor = getNextPlayer(movingColor);
            setConsecutiveSixes(0);
            setCurrentPlayer(nextColor);
            setStatusMessage(`${getSeatDisplayName(nextColor)}'s turn`);
            setTurnPhase('AWAIT_ROLL');
          }
        }, 140);
      };

      runStep(0);
    },
    [
      activeColors,
      currentPlayer,
      getNextPlayer,
      getSeatDisplayName,
      pushEvent,
      scheduleTimeout,
    ]
  );

  const handleRollDice = useCallback(() => {
    if (gameScreen !== 'PLAYING' || turnPhase !== 'AWAIT_ROLL') return;

    const session = matchSessionRef.current;
    const roller = currentPlayer;
    const rollerName = getSeatDisplayName(roller);

    setTurnPhase('ROLLING');
    soundFx.playDiceRoll();

    // Quick animated dice cycle
    let ticks = 0;
    const tumbleStep = () => {
      if (matchSessionRef.current !== session) return;
      ticks += 1;
      setDiceValue(((Math.floor(Math.random() * 6) + ticks) % 6) + 1);
      if (ticks < 5) {
        scheduleTimeout(tumbleStep, 60);
        return;
      }

      const finalRoll = Math.floor(Math.random() * 6) + 1;
      setDiceValue(finalRoll);

      const nextSixStreak = finalRoll === 6 ? consecutiveSixes + 1 : 0;
      setConsecutiveSixes(nextSixStreak);

      setStats((prev) => ({
        ...prev,
        [roller]: {
          ...prev[roller],
          rolls: prev[roller].rolls + 1,
          sixes: prev[roller].sixes + (finalRoll === 6 ? 1 : 0),
        },
      }));

      // Three consecutive 6s rule
      if (nextSixStreak >= 3) {
        soundFx.playPassTurn();
        pushEvent(`${rollerName} rolled three 6s — turn forfeited`);
        setStatusMessage(`Three 6s in a row! ${rollerName}'s turn forfeited`);
        scheduleTimeout(() => {
          if (matchSessionRef.current !== session) return;
          const nextColor = getNextPlayer(roller);
          setConsecutiveSixes(0);
          setCurrentPlayer(nextColor);
          setStatusMessage(`${getSeatDisplayName(nextColor)}'s turn`);
          setTurnPhase('AWAIT_ROLL');
        }, 950);
        return;
      }

      const moves = getLegalMoves(tokens, activeColors, roller, finalRoll);
      if (moves.length === 0) {
        soundFx.playPassTurn();
        setStatusMessage(`${rollerName} rolled ${finalRoll} — no legal moves`);
        pushEvent(`${rollerName} rolled ${finalRoll} (no moves)`);
        scheduleTimeout(() => {
          if (matchSessionRef.current !== session) return;
          const nextColor = getNextPlayer(roller);
          setConsecutiveSixes(0);
          setCurrentPlayer(nextColor);
          setStatusMessage(`${getSeatDisplayName(nextColor)}'s turn`);
          setTurnPhase('AWAIT_ROLL');
        }, 820);
        return;
      }

      setLegalMoves(moves);
      setStatusMessage(
        moves.length === 1
          ? `${rollerName} rolled ${finalRoll} — move token #${moves[0].tokenId + 1}`
          : `${rollerName} rolled ${finalRoll} — choose a highlighted token`
      );
      setTurnPhase('AWAIT_MOVE');
    };

    scheduleTimeout(tumbleStep, 55);
  }, [
    activeColors,
    consecutiveSixes,
    currentPlayer,
    gameScreen,
    getNextPlayer,
    getSeatDisplayName,
    pushEvent,
    scheduleTimeout,
    tokens,
    turnPhase,
  ]);

  // Bot turn automation (auto-clears on pause / unmount / reset)
  useEffect(() => {
    if (gameScreen !== 'PLAYING') return;
    const seat = seats.find((s) => s.color === currentPlayer);
    if (!seat || seat.type !== 'bot') return;

    const session = matchSessionRef.current;

    if (turnPhase === 'AWAIT_ROLL') {
      const id = window.setTimeout(() => {
        if (matchSessionRef.current === session) {
          handleRollDice();
        }
      }, 520);
      return () => window.clearTimeout(id);
    }

    if (turnPhase === 'AWAIT_MOVE' && legalMoves.length > 0) {
      const id = window.setTimeout(() => {
        if (matchSessionRef.current === session) {
          const chosen = chooseBotMove(legalMoves, tokens, activeColors, currentPlayer);
          executeMove(chosen, diceValue);
        }
      }, 620);
      return () => window.clearTimeout(id);
    }
  }, [
    activeColors,
    currentPlayer,
    diceValue,
    executeMove,
    gameScreen,
    handleRollDice,
    legalMoves,
    seats,
    tokens,
    turnPhase,
  ]);

  const currentSeat = seats.find((s) => s.color === currentPlayer);
  const isHumanTurn = currentSeat?.type === 'human';

  // Keyboard shortcuts across screens
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.key === 'Enter' && gameScreen === 'TITLE_MENU') {
          startMatch();
        }
        return;
      }

      if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        setChatOpen((open) => !open);
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setMuted((m) => !m);
        return;
      }

      if (e.key === 'Escape') {
        if (chatOpen) {
          e.preventDefault();
          setChatOpen(false);
          return;
        }
        if (gameScreen === 'PLAYING') {
          e.preventDefault();
          clearAllTimers();
          setGameScreen('PAUSED');
        } else if (gameScreen === 'PAUSED') {
          e.preventDefault();
          setGameScreen('PLAYING');
        }
        return;
      }

      if (chatOpen) return;

      if (gameScreen === 'TITLE_MENU' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startMatch();
        return;
      }

      if (gameScreen !== 'PLAYING' || !isHumanTurn) return;

      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (turnPhase === 'AWAIT_ROLL') {
          handleRollDice();
        } else if (turnPhase === 'AWAIT_MOVE' && legalMoves.length === 1) {
          executeMove(legalMoves[0], diceValue);
        }
        return;
      }

      if (turnPhase === 'AWAIT_MOVE' && ['1', '2', '3', '4'].includes(e.key)) {
        const tokenId = Number(e.key) - 1;
        const move = legalMoves.find((m) => m.tokenId === tokenId);
        if (move) {
          e.preventDefault();
          executeMove(move, diceValue);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    chatOpen,
    clearAllTimers,
    diceValue,
    executeMove,
    gameScreen,
    handleRollDice,
    isHumanTurn,
    legalMoves,
    startMatch,
    turnPhase,
  ]);

  const handleSelectToken = (tokenId: number) => {
    if (gameScreen !== 'PLAYING' || !isHumanTurn || turnPhase !== 'AWAIT_MOVE') return;
    const move = legalMoves.find((m) => m.tokenId === tokenId);
    if (move) {
      executeMove(move, diceValue);
    }
  };

  const turnPhaseLabel =
    turnPhase === 'AWAIT_ROLL'
      ? isHumanTurn
        ? 'Your Roll'
        : 'Bot Rolling'
      : turnPhase === 'ROLLING'
      ? 'Rolling...'
      : turnPhase === 'AWAIT_MOVE'
      ? isHumanTurn
        ? 'Select Token'
        : 'Bot Moving'
      : 'Moving...';

  const leftSeats = activeSeats.filter((s) => s.color === 'red' || s.color === 'blue');
  const rightSeats = activeSeats.filter((s) => s.color === 'green' || s.color === 'yellow');
  const currentMeta = PLAYER_META[currentPlayer];

  return (
    <ErrorBoundary>
      {gameScreen === 'TITLE_MENU' ? (
        <TitleScreen
          seats={seats}
          onUpdateSeats={setSeats}
          onStartGame={startMatch}
          muted={muted}
          onToggleMute={() => setMuted((m) => !m)}
          musicEnabled={musicEnabled}
          onToggleMusic={() => setMusicEnabled((prev) => !prev)}
          onOpenChat={() => setChatOpen(true)}
          unreadChatCount={unreadChatCount}
          voiceActive={voiceActive}
          voicePeerCount={voicePeerCount}
        />
      ) : (
        <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#160F0B]">
      {/* Rosewood Tabletop Backdrop */}
      <img
        src="/src/assets/images/ludo_tabletop_wood_1796784511310.jpg"
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-radial from-transparent via-[#140D09]/55 to-[#0D0805]/85"
      />

      {/* Minimal Perimeter Top Strip */}
      <header className="relative z-20 flex h-14 shrink-0 items-center justify-between gap-4 px-4 sm:px-8">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <svg viewBox="0 0 64 64" className="h-7 w-7 shrink-0" aria-hidden="true">
            <rect x="4" y="4" width="56" height="56" rx="12" fill="#2A1C15" stroke="#E5B94C" strokeWidth="3" />
            <polygon points="14,14 32,32 14,50" fill="#C83232" />
            <polygon points="14,14 50,14 32,32" fill="#1F8A4C" />
            <polygon points="50,14 50,50 32,32" fill="#D99B16" />
            <polygon points="14,50 50,50 32,32" fill="#2463B8" />
            <circle cx="32" cy="32" r="7" fill="#FAF4E6" />
          </svg>
          <span
            style={{ fontFamily: 'var(--font-display)' }}
            className="text-lg font-bold tracking-tight text-[#FAF4E6]"
          >
            Royal Ludo
          </span>
        </div>

        {/* Live Turn Readout (Unboxed Text) */}
        <div className="hidden min-w-0 items-center gap-2 text-sm text-[#EADBC0] md:flex">
          <span
            aria-hidden="true"
            className="h-3 w-3 shrink-0 rounded-full border border-[#FAF4E6]"
            style={{ backgroundColor: currentMeta.hex }}
          />
          <span className="truncate font-medium">{statusMessage}</span>
        </div>

        {/* Utility Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            aria-label="Open online player chat"
            className={`flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#E5B94C] whitespace-nowrap shrink-0 ${
              voiceActive
                ? 'border-[#E5B94C] bg-[#362417] text-[#F6D57A]'
                : 'border-[#E5B94C]/35 bg-[#241913]/90 text-[#F6D57A] hover:border-[#E5B94C]'
            }`}
          >
            {voiceActive ? (
              <Mic className="h-3.5 w-3.5 text-[#E5B94C]" aria-hidden="true" />
            ) : (
              <MessageSquare className="h-3.5 w-3.5 text-[#E5B94C]" aria-hidden="true" />
            )}
            <span>
              {voiceActive
                ? `Voice (${voicePeerCount})`
                : unreadChatCount > 0
                ? `Chat (${unreadChatCount})`
                : 'Chat'}
            </span>
          </button>
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => setMusicEnabled((prev) => !prev)}
            aria-label={musicEnabled ? 'संगीत बंद करें' : 'संगीत चालू करें'}
            className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-[#E5B94C] ${
              musicEnabled
                ? 'border-[#E5B94C]/45 bg-[#2A1D15]/95 text-[#E5B94C] hover:border-[#E5B94C]'
                : 'border-[#E5B94C]/20 bg-[#241913]/90 text-[#8F7C61] hover:border-[#E5B94C]/50'
            }`}
          >
            <Music className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E5B94C]/25 bg-[#241913]/90 text-[#F5EAD3] transition-colors hover:border-[#E5B94C]/60 focus-visible:outline-2 focus-visible:outline-[#E5B94C]"
          >
            {muted ? <VolumeX className="h-4 w-4 text-[#CBB99C]" /> : <Volume2 className="h-4 w-4 text-[#E5B94C]" />}
          </button>
          <button
            type="button"
            onClick={() => {
              clearAllTimers();
              setGameScreen('PAUSED');
            }}
            aria-label="Pause match"
            className="flex h-10 items-center gap-1.5 rounded-lg border border-[#E5B94C]/25 bg-[#241913]/90 px-3 text-xs font-semibold text-[#F5EAD3] transition-colors hover:border-[#E5B94C]/60 focus-visible:outline-2 focus-visible:outline-[#E5B94C] whitespace-nowrap shrink-0"
          >
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pause</span>
          </button>
        </div>
      </header>

      {/* Main Arena: Unobstructed Board flanked by Perimeter HUD */}
      <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-[1400px] flex-1 flex-col items-center justify-between gap-3 px-4 pb-4 lg:grid lg:grid-cols-[260px_minmax(0,1fr)_260px] lg:items-center lg:gap-6 lg:px-8 lg:pb-6">
        {/* Mobile Compact Seat Strip */}
        <div className="grid w-full max-w-[540px] grid-cols-2 gap-2 lg:hidden">
          {activeSeats.map((seat) => {
            const meta = PLAYER_META[seat.color];
            const isTurn = seat.color === currentPlayer;
            const homeCount = tokens[seat.color].filter((t) => t.progress === 56).length;
            return (
              <div
                key={seat.color}
                className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs ${
                  isTurn
                    ? 'border-[#E5B94C] bg-[#2D1F18] text-[#FAF4E6]'
                    : 'border-white/10 bg-[#211712]/85 text-[#C5B193]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-[#FAF4E6]/80"
                    style={{ backgroundColor: meta.hex }}
                  />
                  <span className="truncate font-semibold">
                    {seat.name.trim() || meta.defaultName}
                  </span>
                </div>
                <span className="font-mono text-[11px] tabular-nums">
                  {isTurn ? turnPhaseLabel : `${homeCount}/4`}
                </span>
              </div>
            );
          })}
        </div>

        {/* Desktop Left Column: Red & Blue Seats + Event Log */}
        <aside className="hidden h-full max-h-[672px] flex-col justify-between py-2 lg:flex">
          <div className="flex flex-col gap-3">
            {leftSeats.map((seat) => (
              <PlayerSeatCard
                key={seat.color}
                seat={seat}
                tokens={tokens[seat.color]}
                stats={stats[seat.color]}
                isCurrentTurn={currentPlayer === seat.color}
                turnPhaseLabel={turnPhaseLabel}
              />
            ))}
          </div>

          {/* Quiet Match Feed */}
          <div className="flex flex-col gap-1.5 rounded-xl border border-[#E5B94C]/15 bg-[#1D140F]/85 p-3.5">
            <span className="text-xs font-semibold text-[#CBB99C]">Recent Moves</span>
            <div className="flex flex-col gap-1 text-xs text-[#A8967B]">
              {eventFeed.map((item, idx) => (
                <p
                  key={`${idx}-${item}`}
                  className={idx === 0 ? 'font-medium text-[#EFE2C8]' : 'opacity-75'}
                >
                  {item}
                </p>
              ))}
            </div>
          </div>
        </aside>

        {/* Center Unobstructed 15x15 Ludo Board */}
        <section className="flex min-h-0 w-full flex-1 items-center justify-center">
          <LudoBoard
            seats={seats}
            tokens={tokens}
            currentPlayer={currentPlayer}
            legalMoves={legalMoves}
            canSelectToken={
              gameScreen === 'PLAYING' && isHumanTurn && turnPhase === 'AWAIT_MOVE'
            }
            onSelectToken={handleSelectToken}
            captureBursts={captureBursts}
          />
        </section>

        {/* Desktop Right Column: Green & Yellow Seats + Tactile Dice Console */}
        <aside className="hidden h-full max-h-[672px] flex-col justify-between py-2 lg:flex">
          <div className="flex flex-col gap-3">
            {rightSeats.map((seat) => (
              <PlayerSeatCard
                key={seat.color}
                seat={seat}
                tokens={tokens[seat.color]}
                stats={stats[seat.color]}
                isCurrentTurn={currentPlayer === seat.color}
                turnPhaseLabel={turnPhaseLabel}
              />
            ))}
          </div>

          {/* Tactile Dice Console */}
          <div className="flex flex-col items-center gap-3.5 rounded-2xl border border-[#E5B94C]/30 bg-[#221712]/95 p-5 shadow-xl">
            <div className="flex w-full items-center justify-between text-xs">
              <span className="font-semibold text-[#FAF4E6]">
                {getSeatDisplayName(currentPlayer)}
              </span>
              <span className="font-mono text-[#E5B94C] tabular-nums">
                Roll: {diceValue}
              </span>
            </div>

            <TactileDice
              value={diceValue}
              isRolling={turnPhase === 'ROLLING'}
              canRoll={
                gameScreen === 'PLAYING' && isHumanTurn && turnPhase === 'AWAIT_ROLL'
              }
              activeColor={currentPlayer}
              onRoll={handleRollDice}
              disabled={!isHumanTurn}
            />

            <button
              type="button"
              disabled={
                gameScreen !== 'PLAYING' ||
                !isHumanTurn ||
                turnPhase !== 'AWAIT_ROLL'
              }
              onClick={handleRollDice}
              className="h-10 w-full rounded-xl bg-[#E5B94C] px-4 text-xs font-bold text-[#1A110B] transition-colors hover:bg-[#EEC662] disabled:cursor-not-allowed disabled:bg-[#3A2B22] disabled:text-[#9D8A70] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FAF4E6]"
            >
              {turnPhase === 'ROLLING'
                ? 'Rolling...'
                : turnPhase === 'AWAIT_MOVE'
                ? isHumanTurn
                  ? 'Select Highlighted Token'
                  : 'Bot Choosing Move...'
                : isHumanTurn
                ? 'Roll Dice (Space)'
                : 'Bot Turn...'}
            </button>

            <p className="text-center font-mono text-[11px] text-[#9F8C72]">
              {consecutiveSixes > 0
                ? `Six streak: ${consecutiveSixes}/3`
                : 'Space Roll · 1–4 Move'}
            </p>
          </div>
        </aside>

        {/* Mobile Bottom Dice Bar */}
        <div className="flex w-full max-w-[540px] items-center justify-between gap-3 rounded-xl border border-[#E5B94C]/25 bg-[#211712]/95 px-3.5 py-2 lg:hidden">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#FAF4E6]">
              {statusMessage}
            </p>
            <p className="font-mono text-[11px] text-[#B7A489] tabular-nums">
              {turnPhaseLabel} · Roll {diceValue}
            </p>
          </div>
          <div className="scale-75 origin-right shrink-0">
            <TactileDice
              value={diceValue}
              isRolling={turnPhase === 'ROLLING'}
              canRoll={
                gameScreen === 'PLAYING' && isHumanTurn && turnPhase === 'AWAIT_ROLL'
              }
              activeColor={currentPlayer}
              onRoll={handleRollDice}
              disabled={!isHumanTurn}
            />
          </div>
        </div>
      </main>

      {/* Modals */}
      {gameScreen === 'PAUSED' && (
        <PauseModal
          onResume={() => setGameScreen('PLAYING')}
          onRestart={startMatch}
          onBackToMenu={returnToMenu}
        />
      )}

      {gameScreen === 'GAME_OVER' && winnerColor && (
        <VictoryModal
          winnerColor={winnerColor}
          seats={seats}
          stats={stats}
          standings={standings}
          onPlayAgain={startMatch}
          onBackToMenu={returnToMenu}
        />
      )}

      <OfflineIndicator />
    </div>
      )}

      <OnlineChatDrawer
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        activePlayerColor={gameScreen === 'PLAYING' ? currentPlayer : 'spectator'}
        onUnreadChange={setUnreadChatCount}
        onVoiceStateChange={(inVoice, count) => {
          setVoiceActive(inVoice);
          setVoicePeerCount(count);
        }}
      />
    </ErrorBoundary>
  );
}
