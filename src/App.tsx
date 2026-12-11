import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User as FirebaseUser, onAuthStateChanged } from 'firebase/auth';
import { Languages, Menu, MessageSquare, Mic, Music, Pause, Volume2, VolumeX } from 'lucide-react';
import { AuthGateScreen } from './components/AuthGateScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PauseModal, VictoryModal } from './components/GameModals';
import { LanguageModal } from './components/LanguageModal';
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
import { GiftId } from './components/ChatGiftCatalog';
import { auth } from './firebase';
import {
  LocalTableMessage,
  OpponentEventType,
  requestOpponentChatReply,
} from './game/aiChatService';
import {
  findAiPersonaByUidOrName,
  getAiAvatarCardByUidOrName,
} from './game/aiPersonas';
import { bgMusic } from './game/bgMusic';
import { useLanguage } from './game/i18n';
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
  { color: 'green', name: 'Priya Verma', type: 'bot' },
  { color: 'yellow', name: 'Aarav Sharma', type: 'bot' },
  { color: 'blue', name: 'Ananya Gupta', type: 'bot' },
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
  const { lang, t, activeOption } = useLanguage();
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
  const [statusMessage, setStatusMessage] = useState<string>(() => t.initialPrompt);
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
  const [languageModalOpen, setLanguageModalOpen] = useState<boolean>(false);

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

  // Live Table Chat & AI Opponent Conversation State
  const [localTableMessages, setLocalTableMessages] = useState<LocalTableMessage[]>([]);
  const [typingOpponentName, setTypingOpponentName] = useState<string | null>(null);
  const [opponentChatError, setOpponentChatError] = useState<string | null>(null);
  const [boardBubbles, setBoardBubbles] = useState<
    Partial<Record<PlayerColor, { id: number; text: string }>>
  >({});

  const matchSessionRef = useRef<number>(0);
  const timersRef = useRef<number[]>([]);
  const tokensRef = useRef(tokens);
  const lastRemoteSyncKeyRef = useRef<string>('');
  const localTableMessagesRef = useRef<LocalTableMessage[]>(localTableMessages);
  const chatOpenRef = useRef<boolean>(chatOpen);
  const lastAiEventChatAtRef = useRef<number>(0);
  const aiReplyInFlightRef = useRef<boolean>(false);
  const greetedMatchKeyRef = useRef<string>('');
  const lastSpokenOpponentColorRef = useRef<PlayerColor | null>(null);

  useEffect(() => {
    tokensRef.current = tokens;
  }, [tokens]);

  useEffect(() => {
    localTableMessagesRef.current = localTableMessages;
  }, [localTableMessages]);

  useEffect(() => {
    chatOpenRef.current = chatOpen;
    if (chatOpen) {
      setUnreadChatCount(0);
    }
  }, [chatOpen]);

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
      soundFx.unlock(true);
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

  const hasAiOpponents = useMemo(
    () => gameScreen !== 'TITLE_MENU' && activeSeats.some((s) => s.type === 'bot'),
    [activeSeats, gameScreen]
  );

  const localPlayerColor = useMemo<PlayerColor | 'spectator'>(() => {
    if (gameScreen === 'TITLE_MENU') return 'spectator';
    if (playMode === 'online' && onlineMatch && authUser) {
      for (const color of PLAYER_ORDER) {
        const seatEntry = onlineMatch.seats[color];
        if (seatEntry && !seatEntry.isBot && seatEntry.uid === authUser.uid) {
          return color;
        }
      }
      return 'spectator';
    }
    const currentIsHuman = activeSeats.find(
      (s) => s.color === currentPlayer && s.type === 'human'
    );
    if (currentIsHuman) return currentIsHuman.color;
    const firstHuman = activeSeats.find((s) => s.type === 'human');
    return firstHuman ? firstHuman.color : 'red';
  }, [activeSeats, authUser, currentPlayer, gameScreen, onlineMatch, playMode]);

  const localPlayerName = useMemo(() => {
    if (myProfile?.displayName?.trim()) return myProfile.displayName.trim();
    if (localPlayerColor !== 'spectator') {
      const seat = seats.find((s) => s.color === localPlayerColor);
      if (seat?.name.trim()) return seat.name.trim();
    }
    return 'Player';
  }, [localPlayerColor, myProfile?.displayName, seats]);

  const showBoardBubble = useCallback((color: PlayerColor, text: string) => {
    const bubbleId = Date.now() + Math.random();
    setBoardBubbles((prev) => ({
      ...prev,
      [color]: { id: bubbleId, text },
    }));
    window.setTimeout(() => {
      setBoardBubbles((prev) => {
        if (prev[color]?.id !== bubbleId) return prev;
        const next = { ...prev };
        delete next[color];
        return next;
      });
    }, 5200);
  }, []);

  const buildBoardSummary = useCallback(() => {
    const currentTokens = tokensRef.current;
    return activeSeats
      .map((seat) => {
        const list = currentTokens[seat.color] || [];
        const home = list.filter((tk) => tk.progress === 56).length;
        const out = list.filter((tk) => tk.progress >= 0 && tk.progress < 56).length;
        const name = seat.name.trim() || PLAYER_META[seat.color].defaultName;
        return `${name}(${seat.color}): ${home}/4 home, ${out} on board`;
      })
      .join(' | ');
  }, [activeSeats]);

  const triggerAiOpponentChat = useCallback(
    async (opts: {
      targetColor?: PlayerColor;
      eventType: OpponentEventType;
      eventDetail?: string;
      userMessage?: string;
      force?: boolean;
    }) => {
      const botSeats = activeSeats.filter((s) => s.type === 'bot');
      if (botSeats.length === 0) return;

      const isDirectInteraction = opts.eventType === 'chat' || opts.eventType === 'gift';
      const now = Date.now();
      if (!opts.force && !isDirectInteraction) {
        if (aiReplyInFlightRef.current) return;
        if (now - lastAiEventChatAtRef.current < 14000) return;
      }

      let chosenSeat = opts.targetColor
        ? botSeats.find((s) => s.color === opts.targetColor)
        : undefined;

      if (!chosenSeat && isDirectInteraction && lastSpokenOpponentColorRef.current) {
        const recentSeat = botSeats.find(
          (s) => s.color === lastSpokenOpponentColorRef.current
        );
        if (recentSeat && (botSeats.length === 1 || Math.random() < 0.72)) {
          chosenSeat = recentSeat;
        }
      }
      if (!chosenSeat) {
        chosenSeat = botSeats[Math.floor(Math.random() * botSeats.length)];
      }
      if (!chosenSeat) return;

      const onlineSeatEntry =
        playMode === 'online' ? onlineMatch?.seats[chosenSeat.color] : undefined;
      const basePersona = findAiPersonaByUidOrName(
        onlineSeatEntry?.uid,
        chosenSeat.name
      );
      const effectiveName = chosenSeat.name.trim() || basePersona.displayName;
      const persona = {
        ...basePersona,
        displayName: effectiveName,
      };

      const session = matchSessionRef.current;
      const matchIdAtStart = activeOnlineMatchId;
      aiReplyInFlightRef.current = true;
      if (isDirectInteraction) {
        setOpponentChatError(null);
      }

      const recentMessages = localTableMessagesRef.current
        .slice(-8)
        .map((m) => ({
          sender: m.senderName,
          text: m.text,
          isUser: !m.isAi,
        }));

      try {
        if (isDirectInteraction) {
          const readDelayMs = 350 + Math.floor(Math.random() * 380);
          await new Promise((resolve) => window.setTimeout(resolve, readDelayMs));
          if (
            matchSessionRef.current !== session ||
            activeOnlineMatchId !== matchIdAtStart
          ) {
            return;
          }
        }

        setTypingOpponentName(persona.displayName);

        const typingDelayMs = 950 + Math.floor(Math.random() * 850);
        const [result] = await Promise.all([
          requestOpponentChatReply({
            persona,
            playerName: localPlayerName,
            language: lang,
            eventType: opts.eventType,
            eventDetail: opts.eventDetail,
            userMessage: opts.userMessage,
            boardSummary: buildBoardSummary(),
            recentMessages,
          }),
          new Promise((resolve) => window.setTimeout(resolve, typingDelayMs)),
        ]);

        if (
          matchSessionRef.current !== session ||
          activeOnlineMatchId !== matchIdAtStart
        ) {
          return;
        }

        if ('error' in result) {
          if (isDirectInteraction) {
            setOpponentChatError(result.error);
          }
          return;
        }

        const aiMsg: LocalTableMessage = {
          id: `ai-msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          senderUid: onlineSeatEntry?.uid || persona.uid,
          senderName: persona.displayName,
          senderColor: chosenSeat.color,
          text: result.reply,
          messageType: 'text',
          giftId: 'none',
          createdAtMs: Date.now(),
          isAi: true,
        };

        lastAiEventChatAtRef.current = Date.now();
        lastSpokenOpponentColorRef.current = chosenSeat.color;
        setLocalTableMessages((prev) => [...prev.slice(-49), aiMsg]);
        showBoardBubble(chosenSeat.color, result.reply);
        soundFx.playStepHop(2);
        if (!chatOpenRef.current) {
          setUnreadChatCount((c) => c + 1);
        }
      } finally {
        aiReplyInFlightRef.current = false;
        setTypingOpponentName((prev) =>
          prev === persona.displayName ? null : prev
        );
      }
    },
    [
      activeOnlineMatchId,
      activeSeats,
      buildBoardSummary,
      lang,
      localPlayerName,
      onlineMatch,
      playMode,
      showBoardBubble,
    ]
  );

  const handleUserSentChat = useCallback(
    (payload: {
      text: string;
      messageType: 'text' | 'gift';
      giftId: GiftId | 'none';
      persistedToFirestore: boolean;
    }) => {
      if (!payload.persistedToFirestore) {
        const userMsg: LocalTableMessage = {
          id: `local-user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          senderUid: authUser?.uid || 'local-player',
          senderName: localPlayerName,
          senderColor: localPlayerColor,
          text: payload.text,
          messageType: payload.messageType,
          giftId: payload.giftId,
          createdAtMs: Date.now(),
          isAi: false,
        };
        setLocalTableMessages((prev) => [...prev.slice(-49), userMsg]);
      }

      if (hasAiOpponents) {
        void triggerAiOpponentChat({
          eventType: payload.messageType === 'gift' ? 'gift' : 'chat',
          userMessage: payload.messageType === 'text' ? payload.text : undefined,
          eventDetail: payload.messageType === 'gift' ? payload.text : undefined,
          force: true,
        });
      }
    },
    [
      authUser?.uid,
      hasAiOpponents,
      localPlayerColor,
      localPlayerName,
      triggerAiOpponentChat,
    ]
  );

  // Reset local conversation state when switching online match rooms
  useEffect(() => {
    setLocalTableMessages([]);
    setBoardBubbles({});
    setTypingOpponentName(null);
    setOpponentChatError(null);
    lastSpokenOpponentColorRef.current = null;
  }, [activeOnlineMatchId]);

  // Greet the player warmly shortly after a match with AI opponents begins
  useEffect(() => {
    if (gameScreen !== 'PLAYING' || !hasAiOpponents) return;
    const matchKey =
      playMode === 'online'
        ? `online-${activeOnlineMatchId || 'none'}`
        : `offline-${matchSessionRef.current}`;
    if (greetedMatchKeyRef.current === matchKey) return;
    greetedMatchKeyRef.current = matchKey;

    const timerId = window.setTimeout(() => {
      void triggerAiOpponentChat({
        eventType: 'match_start',
        force: true,
      });
    }, 1700);

    return () => window.clearTimeout(timerId);
  }, [activeOnlineMatchId, gameScreen, hasAiOpponents, playMode, triggerAiOpponentChat]);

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
          setGameScreen((prev) => {
            if (prev !== 'PLAYING') {
              soundFx.playGameStart();
            }
            return 'PLAYING';
          });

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
      setLocalTableMessages([]);
      setBoardBubbles({});
      setTypingOpponentName(null);
      setOpponentChatError(null);
      lastSpokenOpponentColorRef.current = null;
      soundFx.unlock(false);
      bgMusic.unlock();
      soundFx.playGameStart();
      setEventFeed([t.offlineStarted(effectiveColors.length)]);
      setStatusMessage(t.turnPrompt(firstName));
      setGameScreen('PLAYING');
    },
    [clearAllTimers, seats, t]
  );

  const returnToMenu = useCallback(() => {
    clearAllTimers();
    matchSessionRef.current += 1;
    setActiveOnlineMatchId(null);
    setOnlineMatch(null);
    setPlayMode('offline');
    setOnlineLobbyOpen(false);
    setLocalTableMessages([]);
    setBoardBubbles({});
    setTypingOpponentName(null);
    setOpponentChatError(null);
    lastSpokenOpponentColorRef.current = null;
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

        let actionSummary = t.tokenMovedMsg(moverName, move.tokenId + 1);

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
          actionSummary = t.tokenCapturedMsg(moverName, capNames);
          pushEvent(actionSummary);

          const moverSeat = seats.find((s) => s.color === movingColor);
          const capturedBot = move.captures.find(
            (c) => seats.find((s) => s.color === c.color)?.type === 'bot'
          );
          if (moverSeat?.type === 'bot') {
            void triggerAiOpponentChat({
              targetColor: movingColor,
              eventType: 'captured_player',
              eventDetail: `${moverName} captured ${capNames}'s token`,
            });
          } else if (capturedBot) {
            void triggerAiOpponentChat({
              targetColor: capturedBot.color,
              eventType: 'got_captured',
              eventDetail: `${moverName} just cut ${getSeatDisplayName(capturedBot.color)}'s token`,
            });
          }
        } else if (move.exitsYard) {
          actionSummary = t.tokenExitedMsg(moverName, move.tokenId + 1);
          pushEvent(actionSummary);
        } else if (move.reachesHome) {
          soundFx.playHomeGoal();
          actionSummary = t.tokenHomeMsg(moverName, move.tokenId + 1);
          pushEvent(actionSummary);
          const moverSeat = seats.find((s) => s.color === movingColor);
          if (moverSeat?.type === 'bot') {
            void triggerAiOpponentChat({
              targetColor: movingColor,
              eventType: 'reached_home',
              eventDetail: `${moverName} got a token safely home`,
            });
          }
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
            const winMsg = t.winMatchMsg(moverName);
            setStatusMessage(winMsg);
            soundFx.playVictory();
            setGameScreen('GAME_OVER');

            void triggerAiOpponentChat({
              targetColor:
                seats.find((s) => s.color === movingColor)?.type === 'bot'
                  ? movingColor
                  : undefined,
              eventType: 'match_end',
              eventDetail: `${moverName} won the Ludo match!`,
              force: true,
            });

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
            ? t.bonusTurnMsg(
                move.captures.length > 0
                  ? t.bonusCut
                  : move.reachesHome
                  ? t.bonusHome
                  : t.bonusSix,
                moverName
              )
            : t.turnPrompt(getSeatDisplayName(nextPlayerColor));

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
      seats,
      t,
      triggerAiOpponentChat,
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

      if (finalRoll === 6 && nextSixStreak < 3 && Math.random() < 0.34) {
        const rollerSeat = seats.find((s) => s.color === roller);
        void triggerAiOpponentChat({
          targetColor: rollerSeat?.type === 'bot' ? roller : undefined,
          eventType: 'rolled_six',
          eventDetail: `${rollerName} rolled a lucky 6`,
        });
      }

      // Three consecutive 6s rule
      if (nextSixStreak >= 3) {
        soundFx.playPassTurn();
        const msg = t.threeSixesMsg(rollerName);
        pushEvent(msg);
        setStatusMessage(msg);
        scheduleTimeout(() => {
          if (matchSessionRef.current !== session) return;
          const nextColor = getNextPlayer(roller);
          const nextMsg = t.turnPrompt(getSeatDisplayName(nextColor));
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
        const noMoveMsg = t.noMovesMsg(rollerName, finalRoll);
        setStatusMessage(noMoveMsg);
        pushEvent(noMoveMsg);
        scheduleTimeout(() => {
          if (matchSessionRef.current !== session) return;
          const nextColor = getNextPlayer(roller);
          setConsecutiveSixes(0);
          setCurrentPlayer(nextColor);
          setStatusMessage(t.turnPrompt(getSeatDisplayName(nextColor)));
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
          ? t.rolledMoveOne(rollerName, finalRoll, moves[0].tokenId + 1)
          : t.rolledMoveSelect(rollerName, finalRoll);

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
    seats,
    t,
    triggerAiOpponentChat,
    turnPhase,
  ]);

  // Opponent turn automation (offline always; online host drives matched opponent turns with natural human pacing)
  useEffect(() => {
    if (gameScreen !== 'PLAYING') return;
    const seat = seats.find((s) => s.color === currentPlayer);
    if (!seat || seat.type !== 'bot') return;
    if (playMode === 'online' && onlineMatch?.hostUid !== authUser?.uid) return;

    const session = matchSessionRef.current;

    if (turnPhase === 'AWAIT_ROLL') {
      const delayMs =
        playMode === 'online'
          ? 780 + Math.floor(Math.random() * 760)
          : 560 + Math.floor(Math.random() * 240);
      const id = window.setTimeout(() => {
        if (matchSessionRef.current === session) {
          handleRollDice();
        }
      }, delayMs);
      return () => window.clearTimeout(id);
    }

    if (turnPhase === 'AWAIT_MOVE' && legalMoves.length > 0) {
      const delayMs =
        playMode === 'online'
          ? 650 + Math.floor(Math.random() * 640)
          : 600 + Math.floor(Math.random() * 240);
      const id = window.setTimeout(() => {
        if (matchSessionRef.current === session) {
          const chosen = chooseBotMove(legalMoves, tokens, activeColors, currentPlayer);
          executeMove(chosen, diceValue);
        }
      }, delayMs);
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
      if (languageModalOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setLanguageModalOpen(false);
        }
        return;
      }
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
    languageModalOpen,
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
        ? t.yourTurn
        : currentSeat?.type === 'bot'
        ? playMode === 'online'
          ? t.opponentPlaying
          : t.botThinking
        : t.pleaseWait
      : turnPhase === 'ROLLING'
      ? t.rolling
      : turnPhase === 'AWAIT_MOVE'
      ? canHumanInteractTurn
        ? t.chooseToken
        : t.moving
      : t.waitingStatus;

  const diceActionLabel =
    turnPhase === 'ROLLING'
      ? t.rollingDiceBtn
      : turnPhase === 'AWAIT_MOVE'
      ? canHumanInteractTurn
        ? t.selectTokenBtn
        : t.movingTokenBtn
      : canHumanInteractTurn
      ? t.rollDiceBtn
      : t.waitingBtn;

  const redSeat = activeSeats.find((s) => s.color === 'red') ?? null;
  const blueSeat = activeSeats.find((s) => s.color === 'blue') ?? null;
  const greenSeat = activeSeats.find((s) => s.color === 'green') ?? null;
  const yellowSeat = activeSeats.find((s) => s.color === 'yellow') ?? null;
  const currentMeta = PLAYER_META[currentPlayer];

  const getSeatAvatarCard = useCallback(
    (color: PlayerColor): PlayerCardData | null => {
      if (playMode === 'online') {
        const seatEntry = onlineMatch?.seats[color];
        if (seatEntry?.isBot) {
          return getAiAvatarCardByUidOrName(seatEntry.uid, seatEntry.name);
        }
        const uid = seatEntry?.uid;
        return uid ? matchCardsByUid[uid] || null : null;
      }
      if (color === 'red') {
        return myProfile;
      }
      const localSeat = seats.find((s) => s.color === color);
      if (localSeat?.type === 'bot') {
        return getAiAvatarCardByUidOrName(undefined, localSeat.name);
      }
      return null;
    },
    [matchCardsByUid, myProfile, onlineMatch, playMode, seats]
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
          <p className="text-sm font-bold text-[#FFE074]">{t.loadingApp}</p>
        </div>
      ) : !authUser && authGateOpen ? (
        <AuthGateScreen
          onContinueOffline={() => {
            setAuthGateOpen(false);
            setPendingAuthAction(null);
          }}
          onOpenLanguage={() => setLanguageModalOpen(true)}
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
          onOpenLanguage={() => setLanguageModalOpen(true)}
        />
      ) : (
        <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-gradient-to-b from-[#193A8B] via-[#112A66] to-[#09183E]">
          {/* Navy Polka-Dot Arcade Backdrop */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
          >
            <defs>
              <pattern
                id="arena-polka-dots"
                width="34"
                height="34"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="17" cy="17" r="7" fill="#0B1E4E" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#arena-polka-dots)" />
          </svg>

          {/* Compact Perimeter Top Strip */}
          <header className="relative z-20 flex h-11 shrink-0 items-center justify-between gap-2 px-3 sm:h-14 sm:px-8">
            <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
              <svg viewBox="0 0 64 64" className="h-6 w-6 sm:h-7 sm:w-7 shrink-0" aria-hidden="true">
                <rect x="4" y="4" width="56" height="56" rx="12" fill="#0E2E73" stroke="#F5C542" strokeWidth="3" />
                <polygon points="14,14 32,32 14,50" fill="#E11D48" />
                <polygon points="14,14 50,14 32,32" fill="#16A34A" />
                <polygon points="50,14 50,50 32,32" fill="#FACC15" />
                <polygon points="14,50 50,50 32,32" fill="#0284C7" />
                <circle cx="32" cy="32" r="7" fill="#FFFFFF" />
              </svg>
              <div className="flex flex-col leading-none">
                <span
                  style={{ fontFamily: 'var(--font-display)' }}
                  className="text-sm sm:text-lg font-bold tracking-tight text-white"
                >
                  {t.appName}
                </span>
                <span className="text-[9px] sm:text-[10px] font-mono text-[#BFDBFE]">
                  {playMode === 'online' && activeOnlineMatchId
                    ? t.onlineMatchTag(activeOnlineMatchId)
                    : t.offlineMatchTag}
                </span>
              </div>
            </div>

            {/* Live Turn Readout */}
            <div className="flex min-w-0 items-center gap-1.5 text-xs sm:text-sm text-[#E0EEFF]">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full border border-white"
                style={{ backgroundColor: currentMeta.hex }}
              />
              <span className="truncate font-semibold">{statusMessage}</span>
            </div>

            {/* Desktop Utility Controls (mobile uses bottom toolbar) */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={() => setLanguageModalOpen(true)}
                aria-label={t.changeLanguage}
                className="hidden h-10 items-center gap-1 rounded-xl border-2 border-[#F5C542]/65 bg-[#0C245B]/95 px-2.5 text-xs font-bold text-[#FFE074] transition-colors hover:border-[#F5C542] lg:flex whitespace-nowrap shrink-0"
              >
                <Languages className="h-3.5 w-3.5 text-[#FFE074]" aria-hidden="true" />
                <span>{activeOption.shortCode}</span>
              </button>
              <button
                type="button"
                onClick={() => setChatOpen(true)}
                aria-label={t.openChatAria}
                className={`hidden h-10 items-center gap-1.5 rounded-xl border-2 px-3 text-xs font-bold transition-colors lg:flex whitespace-nowrap shrink-0 ${
                  voiceActive
                    ? 'border-[#FFE074] bg-[#1D7A4A] text-white'
                    : 'border-[#F5C542]/65 bg-[#0C245B]/95 text-[#FFE074] hover:border-[#F5C542]'
                }`}
              >
                {voiceActive ? (
                  <Mic className="h-3.5 w-3.5 text-[#FFE074]" aria-hidden="true" />
                ) : (
                  <MessageSquare className="h-3.5 w-3.5 text-[#FFE074]" aria-hidden="true" />
                )}
                <span>
                  {voiceActive
                    ? t.voiceLiveLabel(voicePeerCount)
                    : unreadChatCount > 0
                    ? `${t.chatLabel} (${unreadChatCount})`
                    : t.chatLabel}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMusicEnabled((prev) => !prev)}
                aria-label={musicEnabled ? t.musicOffAria : t.musicOnAria}
                className={`hidden h-10 w-10 items-center justify-center rounded-xl border-2 transition-colors lg:flex ${
                  musicEnabled
                    ? 'border-[#F5C542]/65 bg-[#0C245B]/95 text-[#FFE074]'
                    : 'border-white/20 bg-[#081A45]/90 text-white/55'
                }`}
              >
                <Music className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? t.soundOnAria : t.soundOffAria}
                className="hidden h-10 w-10 items-center justify-center rounded-xl border-2 border-[#F5C542]/50 bg-[#0C245B]/95 text-[#FFE074] transition-colors lg:flex"
              >
                {muted ? <VolumeX className="h-4 w-4 text-white/60" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (playMode === 'offline') clearAllTimers();
                  setGameScreen('PAUSED');
                }}
                aria-label={t.openMenu}
                className="hidden h-10 items-center gap-1.5 rounded-xl border-2 border-[#F5C542]/50 bg-[#0C245B]/95 px-3 text-xs font-bold text-white transition-colors hover:border-[#F5C542] lg:flex whitespace-nowrap shrink-0"
              >
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{playMode === 'online' ? t.menuLabel : t.pauseLabel}</span>
              </button>
            </div>
          </header>

          {/* Main Arena */}
          <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col items-center justify-center gap-1.5 px-1.5 pb-1 sm:px-4 sm:pb-3 lg:grid lg:grid-cols-[268px_minmax(0,1fr)_268px] lg:items-stretch lg:gap-5 lg:px-6 lg:pb-5">
            {/* Mobile Top Corner Pods (Red Top-Left, Green Top-Right) */}
            <div className="flex w-full max-w-[min(65dvh,98vw,780px)] items-end justify-between gap-2 lg:hidden">
              {[redSeat, greenSeat].map((seat, slotIdx) => {
                if (!seat) {
                  return <div key={`top-empty-${slotIdx}`} className="h-12 w-12" aria-hidden="true" />;
                }
                const meta = PLAYER_META[seat.color];
                const isTurn = seat.color === currentPlayer;
                const isRight = slotIdx === 1;
                const homeCount = tokens[seat.color].filter((t) => t.progress === 56).length;
                const seatAvatarCard = getSeatAvatarCard(seat.color);

                const avatarBadge = (
                  <div
                    className={`flex items-center gap-2 rounded-xl border-2 p-1 transition-all ${
                      isRight ? 'flex-row-reverse text-right' : 'flex-row text-left'
                    } ${
                      isTurn
                        ? 'border-[#FFE074] bg-[#173B8F] shadow-[0_0_16px_rgba(255,224,116,0.4)]'
                        : 'border-white/25 bg-[#0C2258]/90 opacity-90'
                    }`}
                  >
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 bg-white"
                      style={{ borderColor: meta.hex }}
                    >
                      {seatAvatarCard ? (
                        <PlayerAvatar card={seatAvatarCard} borderColor={meta.hex} size="md" />
                      ) : (
                        <span
                          className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-black text-white shadow"
                          style={{ backgroundColor: meta.hex }}
                        >
                          {(seat.name.trim() || meta.defaultName).slice(0, 1).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 max-w-[82px]">
                      <span className="block truncate text-[11px] font-extrabold text-white">
                        {seat.name.trim() || meta.defaultName}
                      </span>
                      <span className="block font-mono text-[9px] font-bold text-[#FFE074] tabular-nums">
                        {isTurn ? turnPhaseLabel : t.homeProgress(homeCount, 4)}
                      </span>
                    </div>
                  </div>
                );

                const diceNode = isTurn ? (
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
                ) : null;

                const bubble = boardBubbles[seat.color];

                return (
                  <div
                    key={seat.color}
                    className="relative flex items-center gap-2"
                  >
                    {isRight ? (
                      <>
                        {diceNode}
                        {avatarBadge}
                      </>
                    ) : (
                      <>
                        {avatarBadge}
                        {diceNode}
                      </>
                    )}
                    {bubble && (
                      <button
                        type="button"
                        onClick={() => setChatOpen(true)}
                        className={`absolute top-full z-30 mt-1 max-w-[195px] rounded-xl border border-[#F5C542]/80 bg-[#0B2256]/95 px-2.5 py-1.5 text-left text-[11px] font-semibold leading-snug text-white shadow-[0_6px_18px_rgba(0,0,0,0.45)] ${
                          isRight ? 'right-0' : 'left-0'
                        }`}
                      >
                        <span className="line-clamp-2">{bubble.text}</span>
                      </button>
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
                    hideBotBadge={playMode === 'online'}
                    chatBubble={boardBubbles[redSeat.color]?.text ?? null}
                    onClickBubble={() => setChatOpen(true)}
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
                              className="h-9 w-full rounded-lg bg-[#F5C542] px-2.5 text-xs font-bold text-[#141108] transition-colors hover:bg-[#FFE074] disabled:cursor-not-allowed disabled:bg-[#193372] disabled:text-[#93C5FD]"
                            >
                              {diceActionLabel}
                            </button>
                            <p className="font-mono text-[10px] text-[#BFDBFE] tabular-nums">
                              {t.rollValueLabel}: {diceValue}
                              {consecutiveSixes > 0 ? ` · 6: ${consecutiveSixes}/3` : ''}
                            </p>
                          </div>
                        </div>
                      ) : undefined
                    }
                  />
                )}
              </div>

              <div className="flex flex-col gap-1.5 rounded-2xl border border-white/15 bg-[#0C2154]/90 p-3">
                <span className="text-xs font-bold text-[#FFE074]">{t.recentMoves}</span>
                <div className="flex flex-col gap-1 text-xs text-[#BFDBFE]">
                  {eventFeed.map((item, idx) => (
                    <p
                      key={`${idx}-${item}`}
                      className={idx === 0 ? 'font-semibold text-white' : 'opacity-75'}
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
                    hideBotBadge={playMode === 'online'}
                    chatBubble={boardBubbles[blueSeat.color]?.text ?? null}
                    onClickBubble={() => setChatOpen(true)}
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
                              className="h-9 w-full rounded-lg bg-[#F5C542] px-2.5 text-xs font-bold text-[#141108] transition-colors hover:bg-[#FFE074] disabled:cursor-not-allowed disabled:bg-[#193372] disabled:text-[#93C5FD]"
                            >
                              {diceActionLabel}
                            </button>
                            <p className="font-mono text-[10px] text-[#BFDBFE] tabular-nums">
                              {t.rollValueLabel}: {diceValue}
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
            <section className="flex min-h-0 w-full flex-col items-center justify-center lg:flex-1">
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
                    hideBotBadge={playMode === 'online'}
                    chatBubble={boardBubbles[greenSeat.color]?.text ?? null}
                    onClickBubble={() => setChatOpen(true)}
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
                              className="h-9 w-full rounded-lg bg-[#F5C542] px-2.5 text-xs font-bold text-[#141108] transition-colors hover:bg-[#FFE074] disabled:cursor-not-allowed disabled:bg-[#193372] disabled:text-[#93C5FD]"
                            >
                              {diceActionLabel}
                            </button>
                            <p className="font-mono text-[10px] text-[#BFDBFE] tabular-nums">
                              {t.rollValueLabel}: {diceValue}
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
                    hideBotBadge={playMode === 'online'}
                    chatBubble={boardBubbles[yellowSeat.color]?.text ?? null}
                    onClickBubble={() => setChatOpen(true)}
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
                              className="h-9 w-full rounded-lg bg-[#F5C542] px-2.5 text-xs font-bold text-[#141108] transition-colors hover:bg-[#FFE074] disabled:cursor-not-allowed disabled:bg-[#193372] disabled:text-[#93C5FD]"
                            >
                              {diceActionLabel}
                            </button>
                            <p className="font-mono text-[10px] text-[#BFDBFE] tabular-nums">
                              {t.rollValueLabel}: {diceValue}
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

            {/* Mobile Bottom Corner Pods (Blue Bottom-Left, Yellow Bottom-Right) */}
            <div className="flex w-full max-w-[min(65dvh,98vw,780px)] items-start justify-between gap-2 lg:hidden">
              {[blueSeat, yellowSeat].map((seat, slotIdx) => {
                if (!seat) {
                  return <div key={`bot-empty-${slotIdx}`} className="h-12 w-12" aria-hidden="true" />;
                }
                const meta = PLAYER_META[seat.color];
                const isTurn = seat.color === currentPlayer;
                const isRight = slotIdx === 1;
                const homeCount = tokens[seat.color].filter((t) => t.progress === 56).length;
                const seatAvatarCard = getSeatAvatarCard(seat.color);

                const avatarBadge = (
                  <div
                    className={`flex items-center gap-2 rounded-xl border-2 p-1 transition-all ${
                      isRight ? 'flex-row-reverse text-right' : 'flex-row text-left'
                    } ${
                      isTurn
                        ? 'border-[#FFE074] bg-[#173B8F] shadow-[0_0_16px_rgba(255,224,116,0.4)]'
                        : 'border-white/25 bg-[#0C2258]/90 opacity-90'
                    }`}
                  >
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 bg-white"
                      style={{ borderColor: meta.hex }}
                    >
                      {seatAvatarCard ? (
                        <PlayerAvatar card={seatAvatarCard} borderColor={meta.hex} size="md" />
                      ) : (
                        <span
                          className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-black text-white shadow"
                          style={{ backgroundColor: meta.hex }}
                        >
                          {(seat.name.trim() || meta.defaultName).slice(0, 1).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 max-w-[82px]">
                      <span className="block truncate text-[11px] font-extrabold text-white">
                        {seat.name.trim() || meta.defaultName}
                      </span>
                      <span className="block font-mono text-[9px] font-bold text-[#FFE074] tabular-nums">
                        {isTurn ? turnPhaseLabel : t.homeProgress(homeCount, 4)}
                      </span>
                    </div>
                  </div>
                );

                const diceNode = isTurn ? (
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
                ) : null;

                const bubble = boardBubbles[seat.color];

                return (
                  <div key={seat.color} className="relative flex items-center gap-2">
                    {bubble && (
                      <button
                        type="button"
                        onClick={() => setChatOpen(true)}
                        className={`absolute bottom-full z-30 mb-1 max-w-[195px] rounded-xl border border-[#F5C542]/80 bg-[#0B2256]/95 px-2.5 py-1.5 text-left text-[11px] font-semibold leading-snug text-white shadow-[0_6px_18px_rgba(0,0,0,0.45)] ${
                          isRight ? 'right-0' : 'left-0'
                        }`}
                      >
                        <span className="line-clamp-2">{bubble.text}</span>
                      </button>
                    )}
                    {isRight ? (
                      <>
                        {diceNode}
                        {avatarBadge}
                      </>
                    ) : (
                      <>
                        {avatarBadge}
                        {diceNode}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </main>

          {/* Mobile Bottom Arcade Controls Bar */}
          <footer className="relative z-20 flex h-12 w-full shrink-0 items-center justify-between border-t border-white/15 bg-[#081538]/95 px-3 lg:hidden">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setChatOpen(true)}
                aria-label={t.openChatAria}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-[#112A66] text-[#FFE074]"
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                {unreadChatCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E11D48] px-1 text-[9px] font-bold text-white">
                    {unreadChatCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setChatOpen(true)}
                aria-label={t.openChatAria}
                className={`flex h-9 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold ${
                  voiceActive
                    ? 'border-[#FFE074] bg-[#16A34A] text-white'
                    : 'border-white/20 bg-[#112A66] text-[#FFE074]'
                }`}
              >
                <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{voiceActive ? voicePeerCount : t.voiceLabel}</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLanguageModalOpen(true)}
                aria-label={t.changeLanguage}
                className="flex h-9 items-center gap-1 rounded-lg border border-[#F5C542]/60 bg-[#112A66] px-2 text-[11px] font-bold text-[#FFE074]"
              >
                <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{activeOption.shortCode}</span>
              </button>

              <button
                type="button"
                onClick={() => setMusicEnabled((prev) => !prev)}
                aria-label={musicEnabled ? t.musicOffAria : t.musicOnAria}
                className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                  musicEnabled
                    ? 'border-[#F5C542]/70 bg-[#112A66] text-[#FFE074]'
                    : 'border-white/15 bg-[#0B1D4A] text-white/50'
                }`}
              >
                <Music className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? t.soundOnAria : t.soundOffAria}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-[#112A66] text-[#FFE074]"
              >
                {muted ? <VolumeX className="h-4 w-4 text-white/60" /> : <Volume2 className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (playMode === 'offline') clearAllTimers();
                  setGameScreen('PAUSED');
                }}
                aria-label={t.openMenu}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/25 bg-[#112A66] text-white"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </footer>

          {/* Modals */}
          {gameScreen === 'PAUSED' && (
            <PauseModal
              onResume={() => setGameScreen('PLAYING')}
              onRestart={playMode === 'offline' ? () => startOfflineMatch() : returnToMenu}
              onBackToMenu={returnToMenu}
              onOpenLanguage={() => setLanguageModalOpen(true)}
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

      {(authUser || hasAiOpponents) && (
        <OnlineChatDrawer
          isOpen={chatOpen}
          onClose={() => setChatOpen(false)}
          activePlayerColor={localPlayerColor}
          onUnreadChange={setUnreadChatCount}
          onVoiceStateChange={(inVoice, count) => {
            setVoiceActive(inVoice);
            setVoicePeerCount(count);
          }}
          preferredRoomId={activeOnlineMatchId}
          playerName={localPlayerName}
          tableChatMode={hasAiOpponents}
          localTableMessages={localTableMessages}
          typingOpponentName={typingOpponentName}
          opponentChatError={opponentChatError}
          onUserSentChat={handleUserSentChat}
        />
      )}

      <LanguageModal
        isOpen={languageModalOpen}
        onClose={() => setLanguageModalOpen(false)}
      />
    </ErrorBoundary>
  );
}
