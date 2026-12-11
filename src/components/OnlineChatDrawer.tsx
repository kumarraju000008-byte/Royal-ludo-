import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Check,
  Copy,
  Gift,
  Hash,
  LogIn,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../firebase';
import { LocalTableMessage } from '../game/aiChatService';
import { getAiAvatarCardByUidOrName } from '../game/aiPersonas';
import { useLanguage } from '../game/i18n';
import { PLAYER_META, PlayerColor } from '../game/ludoEngine';
import {
  PlayerCardData,
  fetchPlayerCardsBatch,
} from '../game/playerProfileService';
import { soundFx } from '../game/soundFx';
import { useRoomVoiceChat } from '../hooks/useRoomVoiceChat';
import { CHAT_GIFTS, GiftArtwork, GiftId } from './ChatGiftCatalog';
import { PlayerAvatar } from './PlayerAvatar';

export type ChatSenderColor = PlayerColor | 'spectator';

interface ChatMessageItem {
  id: string;
  roomId: string;
  senderUid: string;
  senderName: string;
  senderColor: ChatSenderColor;
  text: string;
  messageType: 'text' | 'gift';
  giftId: GiftId | 'none';
  createdAt: Timestamp | null;
  createdAtMs: number;
  isLocalOnly?: boolean;
}

interface OnlineChatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activePlayerColor?: ChatSenderColor;
  onUnreadChange?: (count: number) => void;
  onVoiceStateChange?: (inVoice: boolean, peerCount: number) => void;
  preferredRoomId?: string | null;
  playerName?: string;
  tableChatMode?: boolean;
  localTableMessages?: LocalTableMessage[];
  typingOpponentName?: string | null;
  opponentChatError?: string | null;
  onUserSentChat?: (payload: {
    text: string;
    messageType: 'text' | 'gift';
    giftId: GiftId | 'none';
    persistedToFirestore: boolean;
  }) => void;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{3,32}$/;

function formatTime(ts: Timestamp | null, fallbackMs?: number): string {
  const d = ts ? ts.toDate() : fallbackMs ? new Date(fallbackMs) : null;
  if (!d) return 'now';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `LUDO-${suffix}`;
}

export function OnlineChatDrawer({
  isOpen,
  onClose,
  activePlayerColor = 'spectator',
  onUnreadChange,
  onVoiceStateChange,
  preferredRoomId = null,
  playerName,
  tableChatMode = false,
  localTableMessages = [],
  typingOpponentName = null,
  opponentChatError = null,
  onUserSentChat,
}: OnlineChatDrawerProps) {
  const { t } = useLanguage();
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [roomId, setRoomId] = useState<string>(preferredRoomId || 'lounge');
  const [roomTitle, setRoomTitle] = useState<string>('Royal Lounge');
  const [roomReady, setRoomReady] = useState<boolean>(false);
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [roomError, setRoomError] = useState<string | null>(null);
  const [roomBusy, setRoomBusy] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [senderCards, setSenderCards] = useState<Record<string, PlayerCardData>>({});
  const [draft, setDraft] = useState<string>('');
  const [sending, setSending] = useState<boolean>(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [giftTrayOpen, setGiftTrayOpen] = useState<boolean>(false);

  const lastSeenMessageIdRef = useRef<string | null>(null);
  const unreadCountRef = useRef<number>(0);
  const listBottomRef = useRef<HTMLDivElement | null>(null);

  const resolvedName = (playerName || user?.displayName || 'Player').trim().slice(0, 40) || 'Player';
  const isVerifiedAuth = Boolean(user && (user.emailVerified || user.phoneNumber));

  const {
    inVoice,
    isMicMuted,
    voiceBusy,
    voiceError,
    peers,
    joinVoice,
    leaveVoice,
    toggleMicMute,
  } = useRoomVoiceChat({
    roomId,
    roomReady,
    uid: user?.uid ?? null,
    displayName: resolvedName,
    emailVerified: isVerifiedAuth,
  });

  useEffect(() => {
    onVoiceStateChange?.(inVoice, peers.length);
  }, [inVoice, onVoiceStateChange, peers.length]);

  useEffect(() => {
    if (preferredRoomId && preferredRoomId !== roomId) {
      setRoomId(preferredRoomId);
    }
  }, [preferredRoomId, roomId]);

  // Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Fetch public player cards for visible real human chat senders (skip local/AI IDs)
  useEffect(() => {
    if (!authReady || !user || messages.length === 0) return;
    const uids = messages
      .map((m) => m.senderUid)
      .filter((id) => Boolean(id) && !id.startsWith('ai-') && id !== 'local-player');
    if (uids.length === 0) return;
    let cancelled = false;
    void fetchPlayerCardsBatch(uids).then((cards) => {
      if (!cancelled) {
        setSenderCards((prev) => ({ ...prev, ...cards }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [authReady, messages, user]);

  // Ensure 'lounge' exists when selected by a signed-in user
  useEffect(() => {
    if (!authReady || !user) {
      setRoomReady(false);
      return;
    }

    let cancelled = false;
    setRoomReady(false);
    setRoomError(null);

    void (async () => {
      const roomRef = doc(db, 'rooms', roomId);
      try {
        const snap = await getDoc(roomRef);
        if (!snap.exists() && roomId === 'lounge' && isVerifiedAuth) {
          await setDoc(roomRef, {
            roomId: 'lounge',
            title: 'Royal Lounge',
            isPublic: true,
            ownerId: user.uid,
            createdAt: serverTimestamp(),
          });
          if (!cancelled) {
            setRoomTitle('Royal Lounge');
            setRoomReady(true);
          }
          return;
        }
        if (snap.exists() && !cancelled) {
          const data = snap.data();
          setRoomTitle(typeof data.title === 'string' ? data.title : roomId);
          setRoomReady(true);
        } else if (!cancelled) {
          setRoomError(t.chatErrRoomNotFound);
        }
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(err, OperationType.GET, `rooms/${roomId}`);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, isVerifiedAuth, roomId, t.chatErrRoomNotFound, user]);

  // Real-time chat message listener
  useEffect(() => {
    if (!authReady || !user || !roomReady) {
      setMessages([]);
      return;
    }

    const messagesPath = `rooms/${roomId}/messages`;
    const q = query(
      collection(db, 'rooms', roomId, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(60)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const docs: ChatMessageItem[] = snapshot.docs.map((d) => {
          const data = d.data();
          const msgType = data.messageType === 'gift' ? 'gift' : 'text';
          const rawGift = typeof data.giftId === 'string' ? data.giftId : 'none';
          const giftId =
            msgType === 'gift' && CHAT_GIFTS.some((g) => g.id === rawGift)
              ? (rawGift as GiftId)
              : 'none';
          const createdAt = (data.createdAt as Timestamp | null) ?? null;
          return {
            id: d.id,
            roomId: String(data.roomId || roomId),
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Player'),
            senderColor: (data.senderColor as ChatSenderColor) || 'spectator',
            text: String(data.text || ''),
            messageType: msgType,
            giftId,
            createdAt,
            createdAtMs: createdAt ? createdAt.toMillis() : Date.now(),
          };
        });
        const ordered = docs.reverse();
        setMessages(ordered);

        const newest = ordered[ordered.length - 1];
        const newestId = newest?.id ?? null;
        if (
          newest &&
          newestId !== lastSeenMessageIdRef.current &&
          newest.messageType === 'gift' &&
          newest.senderUid !== user.uid
        ) {
          soundFx.playHomeGoal();
        }
        if (isOpen) {
          lastSeenMessageIdRef.current = newestId;
          unreadCountRef.current = 0;
          onUnreadChange?.(0);
        } else if (newestId && newestId !== lastSeenMessageIdRef.current) {
          unreadCountRef.current += 1;
          lastSeenMessageIdRef.current = newestId;
          onUnreadChange?.(unreadCountRef.current);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, messagesPath);
      }
    );

    return unsubscribe;
  }, [authReady, isOpen, onUnreadChange, roomId, roomReady, user]);

  const showTableLocalOnly = tableChatMode && (!user || !roomReady);
  const canSendChat = showTableLocalOnly
    ? !sending
    : Boolean(user && isVerifiedAuth && roomReady && !sending);

  const visibleMessages: ChatMessageItem[] = [
    ...(showTableLocalOnly ? [] : messages),
    ...localTableMessages.map((m) => ({
      id: m.id,
      roomId,
      senderUid: m.senderUid,
      senderName: m.senderName,
      senderColor: m.senderColor,
      text: m.text,
      messageType: m.messageType,
      giftId: m.giftId,
      createdAt: null,
      createdAtMs: m.createdAtMs,
      isLocalOnly: true,
    })),
  ].sort((a, b) => a.createdAtMs - b.createdAtMs);

  // Reset unread count when drawer opens and scroll to bottom
  useEffect(() => {
    if (isOpen) {
      unreadCountRef.current = 0;
      lastSeenMessageIdRef.current = messages[messages.length - 1]?.id ?? null;
      onUnreadChange?.(0);
      listBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages, localTableMessages.length, typingOpponentName, onUnreadChange]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Sign-in cancelled or blocked.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (inVoice) {
      await leaveVoice();
    }
    await signOut(auth);
    setRoomId('lounge');
    setMessages([]);
  };

  const handleCreatePrivateRoom = async () => {
    if (!user || !isVerifiedAuth || roomBusy) return;
    setRoomBusy(true);
    setRoomError(null);

    const newCode = generateRoomCode();
    const displayName = resolvedName;

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'rooms', newCode), {
        roomId: newCode,
        title: `Table ${newCode}`,
        isPublic: false,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'rooms', newCode, 'members', user.uid), {
        uid: user.uid,
        roomId: newCode,
        displayName,
        joinedAt: serverTimestamp(),
      });
      await batch.commit();
      setRoomId(newCode);
      setJoinCodeInput('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `rooms/${newCode}`);
    } finally {
      setRoomBusy(false);
    }
  };

  const handleJoinRoom = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !isVerifiedAuth || roomBusy) return;

    const code = joinCodeInput.trim().toUpperCase();
    if (!VALID_ID_REGEX.test(code)) {
      setRoomError(t.chatErrInvalidCode);
      return;
    }

    setRoomBusy(true);
    setRoomError(null);

    try {
      const roomRef = doc(db, 'rooms', code);
      const roomSnap = await getDoc(roomRef);
      if (!roomSnap.exists()) {
        setRoomError(t.chatErrRoomNotFound);
        setRoomBusy(false);
        return;
      }

      const data = roomSnap.data();
      if (!data.isPublic && data.ownerId !== user.uid) {
        await setDoc(doc(db, 'rooms', code, 'members', user.uid), {
          uid: user.uid,
          roomId: code,
          displayName: resolvedName,
          joinedAt: serverTimestamp(),
        });
      }

      setRoomId(code);
      setJoinCodeInput('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `rooms/${code}/members/${user.uid}`);
    } finally {
      setRoomBusy(false);
    }
  };

  const sendMessageText = async (rawText: string) => {
    if (sending) return;
    const text = rawText.trim().slice(0, 240);
    if (!text) return;

    if (showTableLocalOnly) {
      setDraft('');
      setSendError(null);
      onUserSentChat?.({
        text,
        messageType: 'text',
        giftId: 'none',
        persistedToFirestore: false,
      });
      return;
    }

    if (!user || !isVerifiedAuth || !roomReady) return;

    setSending(true);
    setSendError(null);

    try {
      await addDoc(collection(db, 'rooms', roomId, 'messages'), {
        roomId,
        senderUid: user.uid,
        senderName: resolvedName,
        senderColor: activePlayerColor,
        text,
        messageType: 'text',
        giftId: 'none',
        createdAt: serverTimestamp(),
      });
      setDraft('');
      onUserSentChat?.({
        text,
        messageType: 'text',
        giftId: 'none',
        persistedToFirestore: true,
      });
    } catch (err) {
      setSendError(t.chatErrSendMsg);
      handleFirestoreError(err, OperationType.CREATE, `rooms/${roomId}/messages`);
    } finally {
      setSending(false);
    }
  };

  const sendGift = async (giftId: GiftId) => {
    if (sending) return;
    const gift = CHAT_GIFTS.find((g) => g.id === giftId);
    if (!gift) return;
    const localizedGift = t.gifts[gift.id] || gift;

    if (showTableLocalOnly) {
      soundFx.playHomeGoal();
      setGiftTrayOpen(false);
      setSendError(null);
      onUserSentChat?.({
        text: localizedGift.caption,
        messageType: 'gift',
        giftId: gift.id,
        persistedToFirestore: false,
      });
      return;
    }

    if (!user || !isVerifiedAuth || !roomReady) return;

    setSending(true);
    setSendError(null);

    try {
      await addDoc(collection(db, 'rooms', roomId, 'messages'), {
        roomId,
        senderUid: user.uid,
        senderName: resolvedName,
        senderColor: activePlayerColor,
        text: localizedGift.caption,
        messageType: 'gift',
        giftId: gift.id,
        createdAt: serverTimestamp(),
      });
      soundFx.playHomeGoal();
      setGiftTrayOpen(false);
      onUserSentChat?.({
        text: localizedGift.caption,
        messageType: 'gift',
        giftId: gift.id,
        persistedToFirestore: true,
      });
    } catch (err) {
      setSendError(t.chatErrSendGift);
      handleFirestoreError(err, OperationType.CREATE, `rooms/${roomId}/messages`);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessageText(draft);
  };

  const handleDeleteMessage = async (msgId: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'rooms', roomId, 'messages', msgId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `rooms/${roomId}/messages/${msgId}`);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomId);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="online-chat-title"
      className="fixed inset-y-0 right-0 z-50 flex h-dvh w-full max-w-sm flex-col border-l border-[#E5B94C]/30 bg-[#1B120E] shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <MessageSquare className="h-4 w-4 text-[#E5B94C]" aria-hidden="true" />
          <h2
            id="online-chat-title"
            style={{ fontFamily: 'var(--font-display)' }}
            className="text-lg font-bold text-[#FAF4E6]"
          >
            {showTableLocalOnly ? t.tableChatTitle : t.chatDrawerTitle}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          className="flex h-10 w-10 items-center justify-center rounded-lg text-[#C5B193] hover:bg-white/10 hover:text-[#FAF4E6]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Auth Gate (skipped during live solo table matches so player can chat freely) */}
      {!authReady && !tableChatMode ? (
        <div className="flex flex-1 items-center justify-center p-6 text-xs text-[#C5B193]">
          {t.connecting}
        </div>
      ) : !user && !tableChatMode ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5B94C]/35 bg-[#261B15]">
            <PhoneCall className="h-6 w-6 text-[#E5B94C]" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-[#FAF4E6]">{t.chatSignInTitle}</h3>
            <p className="text-xs leading-relaxed text-[#CBB99C]">
              {t.chatSignInDesc}
            </p>
          </div>
          {authError && (
            <p className="text-xs text-[#F06A6A]">{authError}</p>
          )}
          <button
            type="button"
            disabled={authBusy}
            onClick={handleSignIn}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#E5B94C] px-4 text-sm font-bold text-[#1A110B] transition-colors hover:bg-[#EEC662] disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>{authBusy ? t.lobbySigningIn : t.lobbySignInBtn}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Signed-in User Bar, Room Controls & Voice Chat Strip */}
          {user && (
          <div className="flex flex-col gap-2.5 border-b border-white/10 bg-[#221712] px-4 py-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-semibold text-[#FAF4E6]">
                {user.displayName || t.profileDefaultName}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="flex items-center gap-1 text-[#C5B193] hover:text-[#FAF4E6]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.chatSignOut}</span>
              </button>
            </div>

            {/* Active Room Selector */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5 text-xs text-[#E5B94C]">
                <Hash className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate font-semibold">{roomTitle}</span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {roomId !== 'lounge' && (
                  <>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="flex h-8 items-center gap-1 rounded border border-[#E5B94C]/30 bg-[#18100C] px-2 font-mono text-[11px] text-[#FAF4E6] hover:border-[#E5B94C]"
                    >
                      {copiedCode ? <Check className="h-3 w-3 text-[#E5B94C]" /> : <Copy className="h-3 w-3" />}
                      <span>{roomId}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoomId('lounge')}
                      className="h-8 rounded border border-white/15 px-2 text-[11px] text-[#C5B193] hover:text-[#FAF4E6]"
                    >
                      {t.chatLounge}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  disabled={roomBusy}
                  onClick={handleCreatePrivateRoom}
                  className="flex h-8 items-center gap-1 rounded bg-[#E5B94C] px-2.5 text-[11px] font-bold text-[#1A110B] hover:bg-[#EEC662] disabled:opacity-50"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  <span>{t.chatNewRoom}</span>
                </button>
              </div>
            </div>

            {/* Join Room by Code */}
            <form onSubmit={handleJoinRoom} className="flex items-center gap-1.5">
              <input
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value)}
                placeholder={t.chatRoomPlaceholder}
                maxLength={32}
                aria-label="Room code"
                className="h-9 min-w-0 flex-1 rounded-lg border border-white/15 bg-[#160F0B] px-2.5 text-base sm:text-xs text-[#FAF4E6] placeholder-[#8E7C62] focus:border-[#E5B94C] focus:outline-none"
              />
              <button
                type="submit"
                disabled={roomBusy || !joinCodeInput.trim()}
                className="h-9 rounded-lg border border-[#E5B94C]/35 bg-[#2B1D16] px-3 text-xs font-semibold text-[#F6D57A] hover:border-[#E5B94C] disabled:opacity-45"
              >
                {t.lobbyJoinBtn}
              </button>
            </form>

            {roomError && <p className="text-[11px] text-[#F06A6A]">{roomError}</p>}

            {/* Room Voice Chat Control Strip */}
            <div className="flex flex-col gap-2 rounded-xl border border-[#E5B94C]/25 bg-[#18100C] px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#F6D57A]">{t.chatVoiceTitle}</p>
                  <p className="text-[11px] text-[#C5B193]">
                    {peers.length === 0
                      ? t.chatVoiceEmpty
                      : t.chatVoiceCount(peers.length)}
                  </p>
                </div>

                {!inVoice ? (
                  <button
                    type="button"
                    disabled={!roomReady || voiceBusy}
                    onClick={() => void joinVoice()}
                    className="flex h-9 items-center gap-1.5 rounded-lg bg-[#E5B94C] px-3 text-xs font-bold text-[#1A110B] transition-colors hover:bg-[#EEC662] disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{voiceBusy ? t.chatVoiceJoining : t.chatVoiceJoin}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void toggleMicMute()}
                      aria-label={isMicMuted ? 'Unmute microphone' : 'Mute microphone'}
                      className={`flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        isMicMuted
                          ? 'border-[#F06A6A]/50 bg-[#3B1B1B] text-[#F7B6B6]'
                          : 'border-[#E5B94C]/50 bg-[#2A1D15] text-[#F6D57A]'
                      }`}
                    >
                      {isMicMuted ? (
                        <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{isMicMuted ? t.chatVoiceMuted : t.chatVoiceMicOn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void leaveVoice()}
                      aria-label="Leave voice chat"
                      className="flex h-9 items-center gap-1 rounded-lg border border-white/15 bg-[#2A1C16] px-2.5 text-xs font-semibold text-[#EADBC0] hover:border-[#F06A6A]/60 hover:text-[#F7B6B6] whitespace-nowrap"
                    >
                      <PhoneOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.chatVoiceLeave}</span>
                    </button>
                  </div>
                )}
              </div>

              {peers.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/5 pt-1.5 text-[11px] text-[#DFD0B7]">
                  {peers.map((peer) => (
                    <span key={peer.uid} className="flex items-center gap-1">
                      {peer.isMuted ? (
                        <MicOff className="h-3 w-3 text-[#C5B193]" aria-hidden="true" />
                      ) : (
                        <Mic className="h-3 w-3 text-[#E5B94C]" aria-hidden="true" />
                      )}
                      <span className="truncate max-w-[110px]">
                        {peer.uid === user.uid ? t.chatYouTag(peer.displayName) : peer.displayName}
                      </span>
                    </span>
                  ))}
                </div>
              )}

              {voiceError && (
                <p className="text-[11px] text-[#F06A6A]">{voiceError}</p>
              )}
            </div>
          </div>
          )}

          {/* Messages Stream */}
          <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
            {visibleMessages.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#9D8A70]">
                {t.chatEmptyMessages}
              </p>
            ) : (
              visibleMessages.map((msg) => {
                const isMine =
                  (user && msg.senderUid === user.uid) ||
                  msg.senderUid === 'local-player';
                const dotColor =
                  msg.senderColor !== 'spectator' && PLAYER_META[msg.senderColor]
                    ? PLAYER_META[msg.senderColor].hex
                    : '#E5B94C';

                const isGift = msg.messageType === 'gift' && msg.giftId !== 'none';
                const resolvedCard =
                  senderCards[msg.senderUid] ||
                  (msg.senderUid.startsWith('ai-')
                    ? getAiAvatarCardByUidOrName(msg.senderUid, msg.senderName)
                    : null);
                const senderGender = resolvedCard?.gender;
                const genderText = senderGender ? t.genders[senderGender] : '';

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col gap-1.5 rounded-xl border px-3 py-2 ${
                      isGift
                        ? 'border-[#E5B94C]/55 bg-gradient-to-br from-[#332216] to-[#231710] shadow-md'
                        : isMine
                        ? 'ml-6 border-[#E5B94C]/30 bg-[#2C1F17]'
                        : 'mr-6 border-white/10 bg-[#231813]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex min-w-0 items-center gap-2">
                        <PlayerAvatar
                          card={resolvedCard}
                          borderColor={dotColor}
                          size="xs"
                        />
                        <span className="truncate font-semibold text-[#EADBC0]">
                          {resolvedCard?.displayName || msg.senderName}
                          {genderText ? ` (${genderText})` : ''}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] text-[#9D8A70]">
                        <span>{formatTime(msg.createdAt, msg.createdAtMs)}</span>
                        {isMine && !msg.isLocalOnly && (
                          <button
                            type="button"
                            onClick={() => handleDeleteMessage(msg.id)}
                            aria-label="Delete message"
                            className="text-[#9D8A70] hover:text-[#F06A6A]"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isGift && msg.giftId !== 'none' ? (
                      <div className="flex items-center gap-3 rounded-lg bg-[#1A110C]/75 px-2.5 py-2">
                        <GiftArtwork giftId={msg.giftId} className="h-9 w-9 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#F6D57A]">{msg.text}</p>
                          <p className="text-[11px] text-[#CBB99C]">{t.chatGiftTag}</p>
                        </div>
                      </div>
                    ) : (
                      <p className="break-words text-xs leading-relaxed text-[#FAF4E6]">
                        {msg.text}
                      </p>
                    )}
                  </div>
                );
              })
            )}

            {typingOpponentName && (
              <div className="mr-6 flex items-center gap-2 rounded-xl border border-white/10 bg-[#231813]/85 px-3 py-2 text-xs text-[#D5C3A5]">
                <span className="flex items-center gap-1" aria-hidden="true">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#E5B94C]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#E5B94C] [animation-delay:120ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#E5B94C] [animation-delay:240ms]" />
                </span>
                <span className="truncate font-medium">
                  {t.typingStatus(typingOpponentName)}
                </span>
              </div>
            )}
            <div ref={listBottomRef} />
          </div>

          {/* Gift Tray Picker */}
          {giftTrayOpen && (
            <div className="border-t border-[#E5B94C]/25 bg-[#1B120E] px-4 py-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F6D57A]">
                  {t.chatSendGift}
                </span>
                <button
                  type="button"
                  onClick={() => setGiftTrayOpen(false)}
                  className="text-[11px] text-[#9D8A70] hover:text-[#FAF4E6]"
                >
                  {t.close}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {CHAT_GIFTS.map((gift) => (
                  <button
                    key={gift.id}
                    type="button"
                    disabled={!canSendChat}
                    onClick={() => void sendGift(gift.id)}
                    className="flex flex-col items-center gap-1 rounded-xl border border-[#E5B94C]/25 bg-[#251913] px-2 py-2 text-[11px] font-semibold text-[#FAF4E6] transition-colors hover:border-[#E5B94C] hover:bg-[#312119] disabled:opacity-50"
                  >
                    <GiftArtwork giftId={gift.id} className="h-8 w-8" />
                    <span>{t.gifts[gift.id]?.label || gift.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quick Chat Chips & Composer */}
          <div className="border-t border-white/10 bg-[#221712] px-4 py-3">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {t.quickChats.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  disabled={!canSendChat}
                  onClick={() => void sendMessageText(phrase)}
                  className="rounded-md border border-[#E5B94C]/25 bg-[#1A120D] px-2 py-1 text-[11px] font-medium text-[#E5CFA6] transition-colors hover:border-[#E5B94C] hover:text-[#FAF4E6] disabled:opacity-50"
                >
                  {phrase}
                </button>
              ))}
            </div>

            {(sendError || opponentChatError) && (
              <p className="mb-1.5 text-[11px] text-[#F06A6A]">
                {sendError || opponentChatError}
              </p>
            )}

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <button
                type="button"
                disabled={!canSendChat}
                onClick={() => setGiftTrayOpen((open) => !open)}
                aria-label={t.chatSendGift}
                aria-expanded={giftTrayOpen}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors disabled:opacity-45 ${
                  giftTrayOpen
                    ? 'border-[#E5B94C] bg-[#E5B94C] text-[#1A110B]'
                    : 'border-[#E5B94C]/35 bg-[#160F0B] text-[#E5B94C] hover:border-[#E5B94C]'
                }`}
              >
                <Gift className="h-4 w-4" aria-hidden="true" />
              </button>
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t.chatMsgPlaceholder}
                maxLength={240}
                disabled={!canSendChat}
                aria-label="Chat message"
                className="h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-[#160F0B] px-3 text-base sm:text-xs text-[#FAF4E6] placeholder-[#8E7C62] focus:border-[#E5B94C] focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!canSendChat || !draft.trim()}
                aria-label="Send message"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E5B94C] text-[#1A110B] transition-colors hover:bg-[#EEC662] disabled:opacity-45"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
