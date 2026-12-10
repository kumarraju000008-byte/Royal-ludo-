import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User as FirebaseUser, onAuthStateChanged } from 'firebase/auth';
import { MessageSquare, Mic, Music, Pause, Volume2, VolumeX } from 'lucide-react';
import { AuthGateScreen } from './components/AuthGateScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PauseModal, VictoryModal } from './components/GameModals';
import { LudoBoard } from './components/LudoBoard';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OnlineChatDrawer } from './components/OnlineChatDrawer';
import { OnlineLobbyModal } from './components/OnlineLobbyModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PlayerAvatar } from './components/PlayerAvatar';
import { PlayerSeatCard } from './components/PlayerSeatCard';
import { ProfileSetupModal } from './components/ProfileSetupModal';
import { TactileDice } from './components/TactileDice';
import { TitleScreen } from './components/TitleScreen';
import { auth } from './firebase';
import { bgMusic } from './game/bgMusic';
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
import {
  OnlineMatchData,
  arraysToTokensRecord,
  commitOnlineTurnState,
  onlineSeatsToConfigs,
  subscribeToOnlineMatch,
  tokensRecordToArrays,
} from './game/onlineMatchService';
import {
  PlayerCardData,
  fetchPlayerCard,
  fetchPlayerCardsBatch,
} from './game/playerProfileService';
import { soundFx } from './game/soundFx';

type GameScreen = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
type TurnPhase = 'AWAIT_ROLL' | 'ROLLING' | 'AWAIT_MOVE' | 'ANIMATING';
type PlayMode = 'offline' | 'online';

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

function getInitialRoomCodeFromUrl(): string {
  try {
    const code = new URLSearchParams(window.location.search).get('room');
    return code ? code.trim().toUpperCase().slice(0, 32) : '';
  } catch {
    return '';
  }
}

export default function App() {
  const [gameScreen, setGameScreen] = useState<GameScreen>('TITLE_MENU');
  const [playMode, setPlayMode] = useState<PlayMode>('offline');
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
  const [statusMessage, setStatusMessage] = useState<string>('पासा घुमाकर खेल शुरू करें');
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

  // Auth, Player Profile & Online Matchmaking State
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authGateOpen, setAuthGateOpen] = useState<boolean>(false);
  const [pendingAuthAction, setPendingAuthAction] = useState<
    'online-quick' | 'online-private' | 'profile' | 'chat' | null
  >(null);
  const [myProfile, setMyProfile] = useState<PlayerCardData | null>(null);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [profileModalOpen, setProfileModalOpen] = useState<boolean>(false);
  const [requireProfileSetup, setRequireProfileSetup] = useState<boolean>(false);
  const [matchCardsByUid, setMatchCardsByUid] = useState<Record<string, PlayerCardData>>({});
  const [initialRoomCode] = useState<string>(getInitialRoomCodeFromUrl);
  const [onlineLobbyMode, setOnlineLobbyMode] = useState<'quick' | 'private'>(() =>
    getInitialRoomCodeFromUrl() ? 'private' : 'quick'
  );
  const [onlineLobbyOpen, setOnlineLobbyOpen] = useState<boolean>(() => Boolean(getInitialRoomCodeFromUrl()));
  const [activeOnlineMatchId, setActiveOnlineMatchId] = useState<string | null>(null);
  const [onlineMatch, setOnlineMatch] = useState<OnlineMatchData | null>(null);

  const matchSessionRef = useRef<number>(0);
  const timersRef = useRef<number[]>([]);
  const tokensRef = useRef(tokens);
  const lastRemoteSyncKeyRef = useRef<string>('');

  useEffect(() => {
    tokensRef.current = tokens;
  }, [tokens]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    let active = true;
    if (!authUser) {
      setMyProfile(null);
      setProfileLoading(false);
      setProfileModalOpen(false);
      setRequireProfileSetup(false);
      setMatchCardsByUid({});
      if (initialRoomCode) {
        setAuthGateOpen(true);
        setPendingAuthAction('online-private');
      }
      return;
    }

    setAuthGateOpen(false);
    setProfileLoading(true);
    fetchPlayerCard(authUser.uid)
      .then((card) => {
        if (!active) return;
        if (card) {
          setMyProfile(card);
          setRequireProfileSetup(false);
          setSeats((prev) =>
            prev.map((s) =>
              s.color === 'red' && s.name === 'Player 1'
                ? { ...s, name: card.displayName }
                : s
            )
          );
          if (pendingAuthAction === 'online-quick') {
            setOnlineLobbyMode('quick');
            setOnlineLobbyOpen(true);
          } else if (pendingAuthAction === 'online-private') {
            setOnlineLobbyMode('private');
            setOnlineLobbyOpen(true);
          } else if (pendingAuthAction === 'profile') {
            setProfileModalOpen(true);
          } else if (pendingAuthAction === 'chat') {
            setChatOpen(true);
          }
          setPendingAuthAction(null);
        } else {
          setMyProfile(null);
          setRequireProfileSetup(true);
          setProfileModalOpen(true);
        }
      })
      .catch(() => {
        if (!active) return;
        setMyProfile(null);
        setRequireProfileSetup(true);
        setProfileModalOpen(true);
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authUser, initialRoomCode, pendingAuthAction]);

  const matchPlayerUidsKey = (onlineMatch?.playerUids || []).join('|');
  useEffect(() => {
    if (!onlineMatch?.playerUids?.length) {
      setMatchCardsByUid({});
      return;
    }
    let active = true;
    fetchPlayerCardsBatch(onlineMatch.playerUids)
      .then((cards) => {
        if (active) setMatchCardsByUid(cards);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [onlineMatch?.playerUids, matchPlayerUidsKey]);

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
      soundFx.unlock();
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
    (fromColor: PlayerColor, colorList: PlayerColor[] = activeColors): PlayerColor => {
      const idx = colorList.indexOf(fromColor);
      if (idx === -1) return colorList[0] ?? 'red';
      return colorList[(idx + 1) % colorList.length];
    },
    [activeColors]
  );

  // Subscribe to Active Online Match Document
  useEffect(() => {
    if (!activeOnlineMatchId || !authUser) {
      setOnlineMatch(null);
      lastRemoteSyncKeyRef.current = '';
      return;
    }

    const unsub = subscribeToOnlineMatch(
      activeOnlineMatchId,
      (match) => {
        setOnlineMatch(match);

        if (match.status === 'waiting') {
          setPlayMode('online');
          return;
        }

        const syncKey = `${match.status}|${match.currentPlayer}|${match.turnPhase}|${match.diceValue}|${match.consecutiveSixes}|${match.winnerColor}|${JSON.stringify(match.tokens)}`;
        if (lastRemoteSyncKeyRef.current === syncKey) {
          return;
        }
        lastRemoteSyncKeyRef.current = syncKey;

        const syncedSeats = onlineSeatsToConfigs(match.seats, match.seatOrder);
        const syncedTokens = arraysToTokensRecord(match.tokens, match.seatOrder);
        const syncedActiveColors = syncedSeats
          .filter((s) => s.type !== 'off')
          .map((s) => s.color);

        clearAllTimers();
        setPlayMode('online');
        setSeats(syncedSeats);
        setTokens(syncedTokens);
        tokensRef.current = syncedTokens;
        setCurrentPlayer(match.currentPlayer);
        setDiceValue(match.diceValue);
        setConsecutiveSixes(match.consecutiveSixes);
        setStatusMessage(match.lastActionText);
        setEventFeed((prev) =>
          prev[0] === match.lastActionText ? prev : [match.lastActionText, ...prev].slice(0, 4)
        );

        if (match.status === 'playing') {
          setOnlineLobbyOpen(false);
          setWinnerColor(null);
          setGameScreen('PLAYING');

          const activeSeatEntry = match.seats[match.currentPlayer];
          const localControlsTurn =
            (activeSeatEntry?.isBot && match.hostUid === authUser.uid) ||
            (!activeSeatEntry?.isBot && activeSeatEntry?.uid === authUser.uid);

          if (match.turnPhase === 'AWAIT_MOVE' && localControlsTurn) {
            setLegalMoves(
              getLegalMoves(syncedTokens, syncedActiveColors, match.currentPlayer, match.diceValue)
            );
          } else {
            setLegalMoves([]);
          }
          setTurnPhase(match.turnPhase);
        } else if (match.status === 'finished' && match.winnerColor !== 'none') {
          setOnlineLobbyOpen(false);
          const winColor = match.winnerColor;
          const others = syncedActiveColors
            .filter((c) => c !== winColor)
            .sort((a, b) => {
              const aScore = syncedTokens[a].reduce(
                (acc, t) => acc + (t.progress === 56 ? 100 : Math.max(t.progress, 0)),
                0
              );
              const bScore = syncedTokens[b].reduce(
                (acc, t) => acc + (t.progress === 56 ? 100 : Math.max(t.progress, 0)),
                0
              );
              return bScore - aScore;
            });
          setStandings([winColor, ...others]);
          setWinnerColor(winColor);
          soundFx.playVictory();
          setGameScreen('GAME_OVER');
        }
      },
      () => {
        setActiveOnlineMatchId(null);
        setOnlineMatch(null);
        setPlayMode('offline');
        setGameScreen('TITLE_MENU');
      }
    );

    return unsub;
  }, [activeOnlineMatchId, authUser, clearAllTimers]);

  const startOfflineMatch = useCallback(
    (overrideSeats?: SeatConfig[]) => {
      clearAllTimers();
      matchSessionRef.current += 1;
      setActiveOnlineMatchId(null);
      setOnlineMatch(null);
      setPlayMode('offline');
      setOnlineLobbyOpen(false);

      const effectiveSeats = Array.isArray(overrideSeats) ? overrideSeats : seats;
      const effectiveColors = effectiveSeats
        .filter((s) => s.type !== 'off')
        .map((s) => s.color);
      const firstColor = effectiveColors[0] ?? 'red';
      const firstSeat = effectiveSeats.find((s) => s.color === firstColor);
      const firstName = firstSeat?.name.trim() || PLAYER_META[firstColor].defaultName;

      setTokens(createInitialTokens(effectiveColors));
      setStats(createInitialStats());
      setCurrentPlayer(firstColor);
      setTurnPhase('AWAIT_ROLL');
      setDiceValue(6);
      setConsecutiveSixes(0);
      setLegalMoves([]);
      setCaptureBursts([]);
      setWinnerColor(null);
      setStandings([]);
      setEventFeed([`ऑफलाइन मैच शुरू · ${effectiveColors.length} खिलाड़ी`]);
      setStatusMessage(`${firstName} की बारी — पासा घुमाएं`);
      setGameScreen('PLAYING');
    },
    [clearAllTimers, seats]
  );

  const returnToMenu = useCallback(() => {
    clearAllTimers();
    matchSessionRef.current += 1;
    setActiveOnlineMatchId(null);
    setOnlineMatch(null);
    setPlayMode('offline');
    setOnlineLobbyOpen(false);
    setSeats(
      DEFAULT_SEATS.map((s) =>
        s.color === 'red' && myProfile?.displayName
          ? { ...s, name: myProfile.displayName }
          : s
      )
    );
    setGameScreen('TITLE_MENU');
  }, [clearAllTimers, myProfile?.displayName]);

  const currentSeat = seats.find((s) => s.color === currentPlayer);
  const currentOnlineSeat = onlineMatch?.seats[currentPlayer];
  const isLocalControllerForTurn = useMemo(() => {
    if (playMode === 'offline') {
      return currentSeat?.type === 'human';
    }
    if (!onlineMatch || !authUser) return false;
    if (currentOnlineSeat?.isBot) {
      return onlineMatch.hostUid === authUser.uid;
    }
    return currentOnlineSeat?.uid === authUser.uid;
  }, [authUser, currentOnlineSeat, currentSeat?.type, onlineMatch, playMode]);

  const canHumanInteractTurn = useMemo(() => {
    if (playMode === 'offline') {
      return currentSeat?.type === 'human';
    }
    if (!onlineMatch || !authUser) return false;
    return !currentOnlineSeat?.isBot && currentOnlineSeat?.uid === authUser.uid;
  }, [authUser, currentOnlineSeat, currentSeat?.type, onlineMatch, playMode]);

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

        let actionSummary = `${moverName} ने गोटी #${move.tokenId + 1} चली`;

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
          actionSummary = `${moverName} ने ${capNames} की गोटी काटी!`;
          pushEvent(actionSummary);
        } else if (move.exitsYard) {
          actionSummary = `${moverName} ने गोटी #${move.tokenId + 1} बाहर निकाली`;
          pushEvent(actionSummary);
        } else if (move.reachesHome) {
          soundFx.playHomeGoal();
          actionSummary = `${moverName} की गोटी #${move.tokenId + 1} घर पहुँची!`;
          pushEvent(actionSummary);
        }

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
            const winMsg = `${moverName} मैच जीत गए!`;
            setStatusMessage(winMsg);
            soundFx.playVictory();
            setGameScreen('GAME_OVER');

            if (playMode === 'online' && activeOnlineMatchId) {
              void commitOnlineTurnState({
                matchId: activeOnlineMatchId,
                tokens: tokensRecordToArrays(latestTokens),
                currentPlayer: movingColor,
                turnPhase: 'AWAIT_ROLL',
                diceValue: rolledVal,
                consecutiveSixes: 0,
                status: 'finished',
                winnerColor: movingColor,
                lastActionText: winMsg,
              });
            }
            return;
          }

          const getsBonusRoll =
            rolledVal === 6 || move.captures.length > 0 || move.reachesHome;

          const nextPlayerColor = getsBonusRoll ? movingColor : getNextPlayer(movingColor);
          const nextSixStreak = getsBonusRoll ? consecutiveSixes : 0;
          const nextMsg = getsBonusRoll
            ? `${
                move.captures.length > 0
                  ? 'काटने का बोनस!'
                  : move.reachesHome
                  ? 'होम बोनस!'
                  : '6 आया!'
              } ${moverName} फिर खेलेंगे`
            : `${getSeatDisplayName(nextPlayerColor)} की बारी`;

          setConsecutiveSixes(nextSixStreak);
          setCurrentPlayer(nextPlayerColor);
          setStatusMessage(nextMsg);
          setTurnPhase('AWAIT_ROLL');

          if (playMode === 'online' && activeOnlineMatchId) {
            void commitOnlineTurnState({
              matchId: activeOnlineMatchId,
              tokens: tokensRecordToArrays(latestTokens),
              currentPlayer: nextPlayerColor,
              turnPhase: 'AWAIT_ROLL',
              diceValue: rolledVal,
              consecutiveSixes: nextSixStreak,
              status: 'playing',
              winnerColor: 'none',
              lastActionText: getsBonusRoll ? nextMsg : actionSummary,
            });
          }
        }, 140);
      };

      runStep(0);
    },
    [
      activeColors,
      activeOnlineMatchId,
      consecutiveSixes,
      currentPlayer,
      getNextPlayer,
      getSeatDisplayName,
      playMode,
      pushEvent,
      scheduleTimeout,
    ]
  );

  const handleRollDice = useCallback(() => {
    if (gameScreen !== 'PLAYING' || turnPhase !== 'AWAIT_ROLL') return;
    if (playMode === 'online' && !isLocalControllerForTurn) return;

    soundFx.unlock();
    const session = matchSessionRef.current;
    const roller = currentPlayer;
    const rollerName = getSeatDisplayName(roller);

    setTurnPhase('ROLLING');
    soundFx.playDiceRoll();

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
        const msg = `लगातार तीन 6! ${rollerName} की बारी रद्द`;
        pushEvent(msg);
        setStatusMessage(msg);
        scheduleTimeout(() => {
          if (matchSessionRef.current !== session) return;
          const nextColor = getNextPlayer(roller);
          const nextMsg = `${getSeatDisplayName(nextColor)} की बारी`;
          setConsecutiveSixes(0);
          setCurrentPlayer(nextColor);
          setStatusMessage(nextMsg);
          setTurnPhase('AWAIT_ROLL');

          if (playMode === 'online' && activeOnlineMatchId) {
            void commitOnlineTurnState({
              matchId: activeOnlineMatchId,
              tokens: tokensRecordToArrays(tokensRef.current),
              currentPlayer: nextColor,
              turnPhase: 'AWAIT_ROLL',
              diceValue: finalRoll,
              consecutiveSixes: 0,
              status: 'playing',
              winnerColor: 'none',
              lastActionText: msg,
            });
          }
        }, 900);
        return;
      }

      const moves = getLegalMoves(tokensRef.current, activeColors, roller, finalRoll);
      if (moves.length === 0) {
        soundFx.playPassTurn();
        const noMoveMsg = `${rollerName} का ${finalRoll} आया — कोई चाल नहीं`;
        setStatusMessage(noMoveMsg);
        pushEvent(noMoveMsg);
        scheduleTimeout(() => {
          if (matchSessionRef.current !== session) return;
          const nextColor = getNextPlayer(roller);
          setConsecutiveSixes(0);
          setCurrentPlayer(nextColor);
          setStatusMessage(`${getSeatDisplayName(nextColor)} की बारी`);
          setTurnPhase('AWAIT_ROLL');

          if (playMode === 'online' && activeOnlineMatchId) {
            void commitOnlineTurnState({
              matchId: activeOnlineMatchId,
              tokens: tokensRecordToArrays(tokensRef.current),
              currentPlayer: nextColor,
              turnPhase: 'AWAIT_ROLL',
              diceValue: finalRoll,
              consecutiveSixes: 0,
              status: 'playing',
              winnerColor: 'none',
              lastActionText: noMoveMsg,
            });
          }
        }, 780);
        return;
      }

      const movePrompt =
        moves.length === 1
          ? `${rollerName} का ${finalRoll} आया — गोटी #${moves[0].tokenId + 1} चलें`
          : `${rollerName} का ${finalRoll} आया — गोटी चुनें`;

      setLegalMoves(moves);
      setStatusMessage(movePrompt);
      setTurnPhase('AWAIT_MOVE');

      if (playMode === 'online' && activeOnlineMatchId) {
        void commitOnlineTurnState({
          matchId: activeOnlineMatchId,
          tokens: tokensRecordToArrays(tokensRef.current),
          currentPlayer: roller,
          turnPhase: 'AWAIT_MOVE',
          diceValue: finalRoll,
          consecutiveSixes: nextSixStreak,
          status: 'playing',
          winnerColor: 'none',
          lastActionText: movePrompt,
        });
      }
    };

    scheduleTimeout(tumbleStep, 55);
  }, [
    activeColors,
    activeOnlineMatchId,
    consecutiveSixes,
    currentPlayer,
    gameScreen,
    getNextPlayer,
    getSeatDisplayName,
    isLocalControllerForTurn,
    playMode,
    pushEvent,
    scheduleTimeout,
    turnPhase,
  ]);

  // Bot turn automation (offline always; online only by host for bot seats)
  useEffect(() => {
    if (gameScreen !== 'PLAYING') return;
    const seat = seats.find((s) => s.color === currentPlayer);
    if (!seat || seat.type !== 'bot') return;
    if (playMode === 'online' && onlineMatch?.hostUid !== authUser?.uid) return;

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
    authUser?.uid,
    currentPlayer,
    diceValue,
    executeMove,
    gameScreen,
    handleRollDice,
    legalMoves,
    onlineMatch?.hostUid,
    playMode,
    seats,
    tokens,
    turnPhase,
  ]);

  // Keyboard shortcuts across screens
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (authGateOpen || profileModalOpen) return;

      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.key === 'Enter' && gameScreen === 'TITLE_MENU' && !onlineLobbyOpen) {
          startOfflineMatch();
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
        if (onlineLobbyOpen) {
          e.preventDefault();
          setOnlineLobbyOpen(false);
          return;
        }
        if (gameScreen === 'PLAYING') {
          e.preventDefault();
          if (playMode === 'offline') clearAllTimers();
          setGameScreen('PAUSED');
        } else if (gameScreen === 'PAUSED') {
          e.preventDefault();
          setGameScreen('PLAYING');
        }
        return;
      }

      if (chatOpen || onlineLobbyOpen) return;

      if (gameScreen === 'TITLE_MENU' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startOfflineMatch();
        return;
      }

      if (gameScreen !== 'PLAYING' || !canHumanInteractTurn) return;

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
    authGateOpen,
    canHumanInteractTurn,
    chatOpen,
    clearAllTimers,
    diceValue,
    executeMove,
    gameScreen,
    handleRollDice,
    legalMoves,
    onlineLobbyOpen,
    playMode,
    profileModalOpen,
    startOfflineMatch,
    turnPhase,
  ]);

  const handleSelectToken = (tokenId: number) => {
    if (gameScreen !== 'PLAYING' || !canHumanInteractTurn || turnPhase !== 'AWAIT_MOVE') return;
    soundFx.unlock();
    const move = legalMoves.find((m) => m.tokenId === tokenId);
    if (move) {
      executeMove(move, diceValue);
    }
  };

  const turnPhaseLabel =
    turnPhase === 'AWAIT_ROLL'
      ? canHumanInteractTurn
        ? 'आपकी बारी'
        : currentSeat?.type === 'bot'
        ? 'बॉट चल रहा है'
        : 'इंतज़ार करें'
      : turnPhase === 'ROLLING'
      ? 'पासा घूम रहा...'
      : turnPhase === 'AWAIT_MOVE'
      ? canHumanInteractTurn
        ? 'गोटी चुनें'
        : 'चाल चल रही है'
      : 'चल रही है...';

  const redSeat = activeSeats.find((s) => s.color === 'red') ?? null;
  const blueSeat = activeSeats.find((s) => s.color === 'blue') ?? null;
  const greenSeat = activeSeats.find((s) => s.color === 'green') ?? null;
  const yellowSeat = activeSeats.find((s) => s.color === 'yellow') ?? null;
  const currentMeta = PLAYER_META[currentPlayer];

  const getSeatAvatarCard = useCallback(
    (color: PlayerColor): PlayerCardData | null => {
      if (playMode === 'online') {
        const uid = onlineMatch?.seats[color]?.uid;
        return uid ? matchCardsByUid[uid] || null : null;
      }
      if (color === 'red') {
        return myProfile;
      }
      return null;
    },
    [matchCardsByUid, myProfile, onlineMatch, playMode]
  );

  return (
    <ErrorBoundary>
      {!authReady || (authUser && profileLoading) ? (
        <div className="flex min-h-dvh w-full flex-col items-center justify-center gap-3 bg-[#0A347E] p-6 text-center">
          <svg viewBox="0 0 64 64" className="h-14 w-14 animate-pulse" aria-hidden="true">
            <rect x="4" y="4" width="56" height="56" rx="12" fill="#0E3F99" stroke="#F5C542" strokeWidth="2.5" />
            <polygon points="14,14 32,32 14,50" fill="#C83232" />
            <polygon points="14,14 50,14 32,32" fill="#1F8A4C" />
            <polygon points="50,14 50,50 32,32" fill="#D99B16" />
            <polygon points="14,50 50,50 32,32" fill="#2463B8" />
            <circle cx="32" cy="32" r="7" fill="#FAF4E6" />
          </svg>
          <p className="text-sm font-bold text-[#FFE074]">रॉयल लूडो लोड हो रहा है...</p>
        </div>
      ) : !authUser && authGateOpen ? (
        <AuthGateScreen
          onContinueOffline={() => {
            setAuthGateOpen(false);
            setPendingAuthAction(null);
          }}
        />
      ) : gameScreen === 'TITLE_MENU' ? (
        <TitleScreen
          seats={seats}
          onUpdateSeats={setSeats}
          onStartGame={startOfflineMatch}
          onOpenOnlineLobby={(mode = 'quick') => {
            setOnlineLobbyMode(mode);
            if (!authUser) {
              setPendingAuthAction(mode === 'private' ? 'online-private' : 'online-quick');
              setAuthGateOpen(true);
              return;
            }
            setOnlineLobbyOpen(true);
          }}
          onOpenProfile={() => {
            if (!authUser) {
              setPendingAuthAction('profile');
              setAuthGateOpen(true);
              return;
            }
            setRequireProfileSetup(false);
            setProfileModalOpen(true);
          }}
          playerProfile={myProfile}
          isSignedIn={Boolean(authUser)}
          muted={muted}
          onToggleMute={() => setMuted((m) => !m)}
          musicEnabled={musicEnabled}
          onToggleMusic={() => setMusicEnabled((prev) => !prev)}
          onOpenChat={() => {
            if (!authUser) {
              setPendingAuthAction('chat');
              setAuthGateOpen(true);
              return;
            }
            setChatOpen(true);
          }}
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
          <header className="relative z-20 flex h-14 shrink-0 items-center justify-between gap-3 px-4 sm:px-8">
            <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
              <svg viewBox="0 0 64 64" className="h-7 w-7 shrink-0" aria-hidden="true">
                <rect x="4" y="4" width="56" height="56" rx="12" fill="#2A1C15" stroke="#E5B94C" strokeWidth="3" />
                <polygon points="14,14 32,32 14,50" fill="#C83232" />
                <polygon points="14,14 50,14 32,32" fill="#1F8A4C" />
                <polygon points="50,14 50,50 32,32" fill="#D99B16" />
                <polygon points="14,50 50,50 32,32" fill="#2463B8" />
                <circle cx="32" cy="32" r="7" fill="#FAF4E6" />
              </svg>
              <div className="flex flex-col leading-none">
                <span
                  style={{ fontFamily: 'var(--font-display)' }}
                  className="text-base sm:text-lg font-bold tracking-tight text-[#FAF4E6]"
                >
                  रॉयल लूडो
                </span>
                <span className="text-[10px] font-mono text-[#D5C3A5]">
                  {playMode === 'online' && activeOnlineMatchId
                    ? `ऑनलाइन · ${activeOnlineMatchId}`
                    : 'ऑफलाइन मैच'}
                </span>
              </div>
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
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setChatOpen(true)}
                aria-label="वॉइस और लाइव चैट खोलें"
                className={`flex h-10 items-center gap-1.5 rounded-lg border px-2.5 sm:px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#E5B94C] whitespace-nowrap shrink-0 ${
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
                    ? `वॉइस (${voicePeerCount})`
                    : unreadChatCount > 0
                    ? `चैट (${unreadChatCount})`
                    : 'चैट'}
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
                  if (playMode === 'offline') clearAllTimers();
                  setGameScreen('PAUSED');
                }}
                aria-label="मैच मेन्यू"
                className="flex h-10 items-center gap-1.5 rounded-lg border border-[#E5B94C]/25 bg-[#241913]/90 px-2.5 sm:px-3 text-xs font-semibold text-[#F5EAD3] transition-colors hover:border-[#E5B94C]/60 focus-visible:outline-2 focus-visible:outline-[#E5B94C] whitespace-nowrap shrink-0"
              >
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{playMode === 'online' ? 'मेन्यू' : 'रोकें'}</span>
              </button>
            </div>
          </header>

          {/* Main Arena */}
          <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col items-center justify-between gap-2 px-1.5 pb-2 sm:px-4 sm:pb-4 lg:grid lg:grid-cols-[268px_minmax(0,1fr)_268px] lg:items-stretch lg:gap-5 lg:px-6 lg:pb-5">
            {/* Mobile Top Corner Row (Red Top-Left, Green Top-Right) */}
            <div className="grid w-full max-w-[600px] grid-cols-2 gap-2 lg:hidden">
              {[redSeat, greenSeat].map((seat, slotIdx) => {
                if (!seat) {
                  return <div key={`top-empty-${slotIdx}`} aria-hidden="true" />;
                }
                const meta = PLAYER_META[seat.color];
                const isTurn = seat.color === currentPlayer;
                const homeCount = tokens[seat.color].filter((t) => t.progress === 56).length;
                const seatAvatarCard = getSeatAvatarCard(seat.color);
                return (
                  <div
                    key={seat.color}
                    className={`flex min-h-[62px] items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 transition-colors ${
                      isTurn
                        ? 'border-[#E5B94C] bg-[#2D1F18] text-[#FAF4E6] shadow-[0_6px_18px_rgba(229,185,76,0.22)]'
                        : 'border-white/10 bg-[#211712]/85 text-[#C5B193]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {seatAvatarCard ? (
                          <PlayerAvatar card={seatAvatarCard} borderColor={meta.hex} size="xs" />
                        ) : (
                          <span
                            className="h-3 w-3 shrink-0 rounded-full border border-[#FAF4E6]/80"
                            style={{ backgroundColor: meta.hex }}
                          />
                        )}
                        <span className="truncate text-xs font-bold">
                          {seat.name.trim() || meta.defaultName}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[10px] text-[#E5B94C]/90 tabular-nums">
                        {isTurn ? turnPhaseLabel : `घर ${homeCount}/4`}
                      </p>
                    </div>
                    {isTurn && (
                      <TactileDice
                        size="sm"
                        value={diceValue}
                        isRolling={turnPhase === 'ROLLING'}
                        canRoll={
                          gameScreen === 'PLAYING' &&
                          canHumanInteractTurn &&
                          turnPhase === 'AWAIT_ROLL'
                        }
                        activeColor={currentPlayer}
                        onRoll={handleRollDice}
                        disabled={!canHumanInteractTurn}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop Left Column (Red Top-Left, Blue Bottom-Left) */}
            <aside className="hidden h-full max-h-[780px] flex-col justify-between py-1 lg:flex">
              <div>
                {redSeat && (
                  <PlayerSeatCard
                    seat={redSeat}
                    tokens={tokens[redSeat.color]}
                    stats={stats[redSeat.color]}
                    isCurrentTurn={currentPlayer === redSeat.color}
                    turnPhaseLabel={turnPhaseLabel}
                    avatarCard={getSeatAvatarCard(redSeat.color)}
                    diceSlot={
                      currentPlayer === redSeat.color ? (
                        <div className="flex items-center gap-3">
                          <TactileDice
                            value={diceValue}
                            isRolling={turnPhase === 'ROLLING'}
                            canRoll={
                              gameScreen === 'PLAYING' &&
                              canHumanInteractTurn &&
                              turnPhase === 'AWAIT_ROLL'
                            }
                            activeColor={currentPlayer}
                            onRoll={handleRollDice}
                            disabled={!canHumanInteractTurn}
                          />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <button
                              type="button"
                              disabled={
                                gameScreen !== 'PLAYING' ||
                                !canHumanInteractTurn ||
                                turnPhase !== 'AWAIT_ROLL'
                              }
                              onClick={handleRollDice}
                              className="h-9 w-full rounded-lg bg-[#E5B94C] px-2.5 text-xs font-bold text-[#1A110B] transition-colors hover:bg-[#EEC662] disabled:cursor-not-allowed disabled:bg-[#3A2B22] disabled:text-[#9D8A70]"
                            >
                              {turnPhase === 'ROLLING'
                                ? 'घूम रहा...'
                                : turnPhase === 'AWAIT_MOVE'
                                ? canHumanInteractTurn
                                  ? 'गोटी चुनें'
                                  : 'चल रही...'
                                : canHumanInteractTurn
                                ? 'पासा घुमाएं'
                                : 'प्रतीक्षा...'}
                            </button>
                            <p className="font-mono text-[10px] text-[#C5B193] tabular-nums">
                              अंक: {diceValue}
                              {consecutiveSixes > 0 ? ` · 6: ${consecutiveSixes}/3` : ''}
                            </p>
                          </div>
                        </div>
                      ) : undefined
                    }
                  />
                )}
              </div>

              <div className="flex flex-col gap-1.5 rounded-xl border border-[#E5B94C]/15 bg-[#1D140F]/85 p-3">
                <span className="text-xs font-semibold text-[#CBB99C]">हाल की चालें</span>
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

              <div>
                {blueSeat && (
                  <PlayerSeatCard
                    seat={blueSeat}
                    tokens={tokens[blueSeat.color]}
                    stats={stats[blueSeat.color]}
                    isCurrentTurn={currentPlayer === blueSeat.color}
                    turnPhaseLabel={turnPhaseLabel}
                    avatarCard={getSeatAvatarCard(blueSeat.color)}
                    diceSlot={
                      currentPlayer === blueSeat.color ? (
                        <div className="flex items-center gap-3">
                          <TactileDice
                            value={diceValue}
                            isRolling={turnPhase === 'ROLLING'}
                            canRoll={
                              gameScreen === 'PLAYING' &&
                              canHumanInteractTurn &&
                              turnPhase === 'AWAIT_ROLL'
                            }
                            activeColor={currentPlayer}
                            onRoll={handleRollDice}
                            disabled={!canHumanInteractTurn}
                          />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <button
                              type="button"
                              disabled={
                                gameScreen !== 'PLAYING' ||
                                !canHumanInteractTurn ||
                                turnPhase !== 'AWAIT_ROLL'
                              }
                              onClick={handleRollDice}
                              className="h-9 w-full rounded-lg bg-[#E5B94C] px-2.5 text-xs font-bold text-[#1A110B] transition-colors hover:bg-[#EEC662] disabled:cursor-not-allowed disabled:bg-[#3A2B22] disabled:text-[#9D8A70]"
                            >
                              {turnPhase === 'ROLLING'
                                ? 'घूम रहा...'
                                : turnPhase === 'AWAIT_MOVE'
                                ? canHumanInteractTurn
                                  ? 'गोटी चुनें'
                                  : 'चल रही...'
                                : canHumanInteractTurn
                                ? 'पासा घुमाएं'
                                : 'प्रतीक्षा...'}
                            </button>
                            <p className="font-mono text-[10px] text-[#C5B193] tabular-nums">
                              अंक: {diceValue}
                              {consecutiveSixes > 0 ? ` · 6: ${consecutiveSixes}/3` : ''}
                            </p>
                          </div>
                        </div>
                      ) : undefined
                    }
                  />
                )}
              </div>
            </aside>

            {/* Center Unobstructed 15x15 Ludo Board */}
            <section className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-1.5">
              <LudoBoard
                seats={seats}
                tokens={tokens}
                currentPlayer={currentPlayer}
                legalMoves={legalMoves}
                canSelectToken={
                  gameScreen === 'PLAYING' && canHumanInteractTurn && turnPhase === 'AWAIT_MOVE'
                }
                onSelectToken={handleSelectToken}
                captureBursts={captureBursts}
              />
              <p className="truncate max-w-[92vw] text-center text-[11px] font-medium text-[#EADBC0] lg:hidden">
                {statusMessage}
              </p>
            </section>

            {/* Desktop Right Column (Green Top-Right, Yellow Bottom-Right) */}
            <aside className="hidden h-full max-h-[780px] flex-col justify-between py-1 lg:flex">
              <div>
                {greenSeat && (
                  <PlayerSeatCard
                    seat={greenSeat}
                    tokens={tokens[greenSeat.color]}
                    stats={stats[greenSeat.color]}
                    isCurrentTurn={currentPlayer === greenSeat.color}
                    turnPhaseLabel={turnPhaseLabel}
                    avatarCard={getSeatAvatarCard(greenSeat.color)}
                    diceSlot={
                      currentPlayer === greenSeat.color ? (
                        <div className="flex items-center gap-3">
                          <TactileDice
                            value={diceValue}
                            isRolling={turnPhase === 'ROLLING'}
                            canRoll={
                              gameScreen === 'PLAYING' &&
                              canHumanInteractTurn &&
                              turnPhase === 'AWAIT_ROLL'
                            }
                            activeColor={currentPlayer}
                            onRoll={handleRollDice}
                            disabled={!canHumanInteractTurn}
                          />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <button
                              type="button"
                              disabled={
                                gameScreen !== 'PLAYING' ||
                                !canHumanInteractTurn ||
                                turnPhase !== 'AWAIT_ROLL'
                              }
                              onClick={handleRollDice}
                              className="h-9 w-full rounded-lg bg-[#E5B94C] px-2.5 text-xs font-bold text-[#1A110B] transition-colors hover:bg-[#EEC662] disabled:cursor-not-allowed disabled:bg-[#3A2B22] disabled:text-[#9D8A70]"
                            >
                              {turnPhase === 'ROLLING'
                                ? 'घूम रहा...'
                                : turnPhase === 'AWAIT_MOVE'
                                ? canHumanInteractTurn
                                  ? 'गोटी चुनें'
                                  : 'चल रही...'
                                : canHumanInteractTurn
                                ? 'पासा घुमाएं'
                                : 'प्रतीक्षा...'}
                            </button>
                            <p className="font-mono text-[10px] text-[#C5B193] tabular-nums">
                              अंक: {diceValue}
                              {consecutiveSixes > 0 ? ` · 6: ${consecutiveSixes}/3` : ''}
                            </p>
                          </div>
                        </div>
                      ) : undefined
                    }
                  />
                )}
              </div>

              <div>
                {yellowSeat && (
                  <PlayerSeatCard
                    seat={yellowSeat}
                    tokens={tokens[yellowSeat.color]}
                    stats={stats[yellowSeat.color]}
                    isCurrentTurn={currentPlayer === yellowSeat.color}
                    turnPhaseLabel={turnPhaseLabel}
                    avatarCard={getSeatAvatarCard(yellowSeat.color)}
                    diceSlot={
                      currentPlayer === yellowSeat.color ? (
                        <div className="flex items-center gap-3">
                          <TactileDice
                            value={diceValue}
                            isRolling={turnPhase === 'ROLLING'}
                            canRoll={
                              gameScreen === 'PLAYING' &&
                              canHumanInteractTurn &&
                              turnPhase === 'AWAIT_ROLL'
                            }
                            activeColor={currentPlayer}
                            onRoll={handleRollDice}
                            disabled={!canHumanInteractTurn}
                          />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <button
                              type="button"
                              disabled={
                                gameScreen !== 'PLAYING' ||
                                !canHumanInteractTurn ||
                                turnPhase !== 'AWAIT_ROLL'
                              }
                              onClick={handleRollDice}
                              className="h-9 w-full rounded-lg bg-[#E5B94C] px-2.5 text-xs font-bold text-[#1A110B] transition-colors hover:bg-[#EEC662] disabled:cursor-not-allowed disabled:bg-[#3A2B22] disabled:text-[#9D8A70]"
                            >
                              {turnPhase === 'ROLLING'
                                ? 'घूम रहा...'
                                : turnPhase === 'AWAIT_MOVE'
                                ? canHumanInteractTurn
                                  ? 'गोटी चुनें'
                                  : 'चल रही...'
                                : canHumanInteractTurn
                                ? 'पासा घुमाएं'
                                : 'प्रतीक्षा...'}
                            </button>
                            <p className="font-mono text-[10px] text-[#C5B193] tabular-nums">
                              अंक: {diceValue}
                              {consecutiveSixes > 0 ? ` · 6: ${consecutiveSixes}/3` : ''}
                            </p>
                          </div>
                        </div>
                      ) : undefined
                    }
                  />
                )}
              </div>
            </aside>

            {/* Mobile Bottom Corner Row (Blue Bottom-Left, Yellow Bottom-Right) */}
            <div className="grid w-full max-w-[600px] grid-cols-2 gap-2 lg:hidden">
              {[blueSeat, yellowSeat].map((seat, slotIdx) => {
                if (!seat) {
                  return <div key={`bot-empty-${slotIdx}`} aria-hidden="true" />;
                }
                const meta = PLAYER_META[seat.color];
                const isTurn = seat.color === currentPlayer;
                const homeCount = tokens[seat.color].filter((t) => t.progress === 56).length;
                const seatAvatarCard = getSeatAvatarCard(seat.color);
                return (
                  <div
                    key={seat.color}
                    className={`flex min-h-[62px] items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 transition-colors ${
                      isTurn
                        ? 'border-[#E5B94C] bg-[#2D1F18] text-[#FAF4E6] shadow-[0_6px_18px_rgba(229,185,76,0.22)]'
                        : 'border-white/10 bg-[#211712]/85 text-[#C5B193]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {seatAvatarCard ? (
                          <PlayerAvatar card={seatAvatarCard} borderColor={meta.hex} size="xs" />
                        ) : (
                          <span
                            className="h-3 w-3 shrink-0 rounded-full border border-[#FAF4E6]/80"
                            style={{ backgroundColor: meta.hex }}
                          />
                        )}
                        <span className="truncate text-xs font-bold">
                          {seat.name.trim() || meta.defaultName}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[10px] text-[#E5B94C]/90 tabular-nums">
                        {isTurn ? turnPhaseLabel : `घर ${homeCount}/4`}
                      </p>
                    </div>
                    {isTurn && (
                      <TactileDice
                        size="sm"
                        value={diceValue}
                        isRolling={turnPhase === 'ROLLING'}
                        canRoll={
                          gameScreen === 'PLAYING' &&
                          canHumanInteractTurn &&
                          turnPhase === 'AWAIT_ROLL'
                        }
                        activeColor={currentPlayer}
                        onRoll={handleRollDice}
                        disabled={!canHumanInteractTurn}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </main>

          {/* Modals */}
          {gameScreen === 'PAUSED' && (
            <PauseModal
              onResume={() => setGameScreen('PLAYING')}
              onRestart={playMode === 'offline' ? () => startOfflineMatch() : returnToMenu}
              onBackToMenu={returnToMenu}
            />
          )}

          {gameScreen === 'GAME_OVER' && winnerColor && (
            <VictoryModal
              winnerColor={winnerColor}
              seats={seats}
              stats={stats}
              standings={standings}
              onPlayAgain={playMode === 'offline' ? () => startOfflineMatch() : returnToMenu}
              onBackToMenu={returnToMenu}
            />
          )}

          <OfflineIndicator />
        </div>
      )}

      {authUser && (
        <>
          <OnlineLobbyModal
            isOpen={onlineLobbyOpen}
            onClose={() => setOnlineLobbyOpen(false)}
            user={authUser}
            authReady={authReady}
            playerName={myProfile?.displayName}
            activeMatch={onlineMatch}
            onEnterMatch={(matchId) => setActiveOnlineMatchId(matchId)}
            onLeaveMatchCleared={() => {
              setActiveOnlineMatchId(null);
              setOnlineMatch(null);
              setPlayMode('offline');
            }}
            onOpenChat={() => setChatOpen(true)}
            initialRoomCode={initialRoomCode}
            initialMode={onlineLobbyMode}
          />

          <OnlineChatDrawer
            isOpen={chatOpen}
            onClose={() => setChatOpen(false)}
            activePlayerColor={gameScreen === 'PLAYING' ? currentPlayer : 'spectator'}
            onUnreadChange={setUnreadChatCount}
            onVoiceStateChange={(inVoice, count) => {
              setVoiceActive(inVoice);
              setVoicePeerCount(count);
            }}
            preferredRoomId={activeOnlineMatchId}
            playerName={myProfile?.displayName}
          />

          {profileModalOpen && (
            <ProfileSetupModal
              key={`${authUser.uid}-${myProfile?.displayName || 'new'}`}
              isOpen={profileModalOpen}
              onClose={() => setProfileModalOpen(false)}
              user={authUser}
              existingCard={myProfile}
              requireCompletion={requireProfileSetup}
              onSaved={(saved) => {
                setMyProfile(saved);
                setRequireProfileSetup(false);
                setProfileModalOpen(false);
                setSeats((prev) =>
                  prev.map((s) =>
                    s.color === 'red' && playMode === 'offline'
                      ? { ...s, name: saved.displayName }
                      : s
                  )
                );
              }}
            />
          )}
        </>
      )}
    </ErrorBoundary>
  );
}
