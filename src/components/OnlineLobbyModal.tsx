import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { User as FirebaseUser, signInWithPopup } from 'firebase/auth';
import {
  Check,
  Copy,
  Globe,
  Hash,
  Loader2,
  LogIn,
  MessageSquare,
  Play,
  Plus,
  Search,
  Share2,
  Users,
  X,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { getAiAvatarCardByUidOrName } from '../game/aiPersonas';
import { TranslationPack, useLanguage } from '../game/i18n';
import { PLAYER_META } from '../game/ludoEngine';
import {
  OnlineMatchData,
  createOnlineMatch,
  findOrCreateQuickMatch,
  hostStartMatchWithBots,
  joinMatchByCode,
  leaveWaitingMatch,
  subscribePublicWaitingMatches,
} from '../game/onlineMatchService';
import {
  PlayerCardData,
  fetchPlayerCardsBatch,
} from '../game/playerProfileService';
import { PlayerAvatar } from './PlayerAvatar';

interface OnlineLobbyModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: FirebaseUser | null;
  authReady: boolean;
  playerName?: string;
  activeMatch: OnlineMatchData | null;
  onEnterMatch: (matchId: string) => void;
  onLeaveMatchCleared: () => void;
  onOpenChat: () => void;
  initialRoomCode?: string;
  initialMode?: 'quick' | 'private';
}

function formatLobbyError(err: unknown, fallback: string, t: TranslationPack): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return t.lobbyErrPermission(fallback);
  }
  if (raw.includes('Quota exceeded')) {
    return t.lobbyErrQuota;
  }
  if (raw.includes('offline') || raw.includes('unavailable')) {
    return t.lobbyErrOffline;
  }
  return fallback;
}

const AUTO_AI_WAIT_SECONDS = 4;

export function OnlineLobbyModal({
  isOpen,
  onClose,
  user,
  authReady,
  playerName,
  activeMatch,
  onEnterMatch,
  onLeaveMatchCleared,
  onOpenChat,
  initialRoomCode = '',
  initialMode = 'quick',
}: OnlineLobbyModalProps) {
  const { t } = useLanguage();
  const [maxPlayers, setMaxPlayers] = useState<2 | 4>(2);
  const [joinCode, setJoinCode] = useState<string>(initialRoomCode);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [openTables, setOpenTables] = useState<OnlineMatchData[]>([]);
  const [cardsByUid, setCardsByUid] = useState<Record<string, PlayerCardData>>({});
  const [autoAiCountdown, setAutoAiCountdown] = useState<number>(AUTO_AI_WAIT_SECONDS);
  const [autoAiPaused, setAutoAiPaused] = useState<boolean>(false);
  const autoStartedMatchIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (initialRoomCode) {
      setJoinCode(initialRoomCode);
    }
  }, [initialRoomCode]);

  const isWaitingMatch = Boolean(activeMatch && activeMatch.status === 'waiting');
  const activeMatchId = activeMatch?.matchId || null;
  const shouldAutoMatchAi = Boolean(
    isOpen &&
      isWaitingMatch &&
      activeMatch &&
      activeMatch.isPublic &&
      user &&
      activeMatch.hostUid === user.uid &&
      activeMatch.playerUids.length < activeMatch.maxPlayers
  );

  useEffect(() => {
    if (!isOpen || !authReady || !user || isWaitingMatch) {
      setOpenTables([]);
      return;
    }
    const unsub = subscribePublicWaitingMatches(
      (list) => {
        setOpenTables(list);
      },
      (err) => {
        setErrorMsg(formatLobbyError(err, t.lobbyErrLoadList, t));
      }
    );
    return unsub;
  }, [authReady, isOpen, isWaitingMatch, t, user]);

  useEffect(() => {
    if (!isOpen || !user) return;
    const uids: string[] = [];
    if (activeMatch) {
      uids.push(...activeMatch.playerUids);
    }
    for (const m of openTables) {
      uids.push(m.hostUid);
    }
    if (uids.length === 0) return;

    let cancelled = false;
    void fetchPlayerCardsBatch(uids).then((cards) => {
      if (!cancelled) {
        setCardsByUid((prev) => ({ ...prev, ...cards }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeMatch, isOpen, openTables, user]);

  useEffect(() => {
    setAutoAiCountdown(AUTO_AI_WAIT_SECONDS);
    setAutoAiPaused(false);
    autoStartedMatchIdRef.current = null;
  }, [activeMatchId, isOpen]);

  useEffect(() => {
    if (!shouldAutoMatchAi || autoAiPaused || busyAction) return;
    if (autoAiCountdown <= 0) return;

    const timer = window.setInterval(() => {
      setAutoAiCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [autoAiCountdown, autoAiPaused, busyAction, shouldAutoMatchAi]);

  const handleStartWithBots = useCallback(async () => {
    if (!activeMatch || !user || busyAction) return;
    setBusyAction('start-bots');
    setErrorMsg(null);
    try {
      await hostStartMatchWithBots({
        match: activeMatch,
        formatJoinedActionText: t.lobbyAiJoinedStartMsg,
      });
    } catch (err) {
      autoStartedMatchIdRef.current = null;
      setErrorMsg(formatLobbyError(err, t.lobbyErrStartGame, t));
    } finally {
      setBusyAction(null);
    }
  }, [activeMatch, busyAction, t, user]);

  useEffect(() => {
    if (
      !shouldAutoMatchAi ||
      autoAiPaused ||
      autoAiCountdown > 0 ||
      busyAction ||
      !activeMatchId
    ) {
      return;
    }
    if (autoStartedMatchIdRef.current === activeMatchId) return;
    autoStartedMatchIdRef.current = activeMatchId;
    void handleStartWithBots();
  }, [
    activeMatchId,
    autoAiCountdown,
    autoAiPaused,
    busyAction,
    handleStartWithBots,
    shouldAutoMatchAi,
  ]);

  if (!isOpen) return null;

  const isVerifiedAuth = Boolean(user && (user.emailVerified || user.phoneNumber));
  const displayName =
    (playerName || user?.displayName || 'Player').trim().slice(0, 40) || 'Player';

  const handleSignIn = async () => {
    setAuthBusy(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.authErrGeneric);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleQuickMatch = async () => {
    if (!user || busyAction) return;
    if (!isVerifiedAuth) {
      setErrorMsg(t.lobbyErrNeedVerified);
      return;
    }
    setBusyAction('quick');
    setErrorMsg(null);
    try {
      const matchId = await findOrCreateQuickMatch({
        uid: user.uid,
        displayName,
        maxPlayers,
      });
      onEnterMatch(matchId);
    } catch (err) {
      setErrorMsg(formatLobbyError(err, t.lobbyErrFindMatch, t));
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreatePrivate = async () => {
    if (!user || busyAction) return;
    if (!isVerifiedAuth) {
      setErrorMsg(t.lobbyErrNeedVerified);
      return;
    }
    setBusyAction('create');
    setErrorMsg(null);
    try {
      const matchId = await createOnlineMatch({
        uid: user.uid,
        displayName,
        maxPlayers,
        isPublic: false,
      });
      onEnterMatch(matchId);
    } catch (err) {
      setErrorMsg(formatLobbyError(err, t.lobbyErrCreateRoom, t));
    } finally {
      setBusyAction(null);
    }
  };

  const handleJoinCode = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || busyAction) return;
    if (!isVerifiedAuth) {
      setErrorMsg(t.lobbyErrNeedVerified);
      return;
    }
    setBusyAction('join');
    setErrorMsg(null);
    try {
      const res = await joinMatchByCode({
        matchId: joinCode,
        uid: user.uid,
        displayName,
      });
      if (!res.ok) {
        setErrorMsg(res.reason);
      } else {
        setJoinCode('');
        onEnterMatch(res.matchId);
      }
    } catch (err) {
      setErrorMsg(formatLobbyError(err, t.lobbyErrJoinRoom, t));
    } finally {
      setBusyAction(null);
    }
  };

  const handleJoinOpenTable = async (matchId: string) => {
    if (!user || busyAction) return;
    if (!isVerifiedAuth) {
      setErrorMsg(t.lobbyErrNeedVerified);
      return;
    }
    setBusyAction(`table-${matchId}`);
    setErrorMsg(null);
    try {
      const res = await joinMatchByCode({
        matchId,
        uid: user.uid,
        displayName,
      });
      if (!res.ok) {
        setErrorMsg(res.reason);
      } else {
        onEnterMatch(res.matchId);
      }
    } catch (err) {
      setErrorMsg(formatLobbyError(err, t.lobbyErrJoinRoom, t));
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyInvite = async (type: 'code' | 'link') => {
    if (!activeMatch) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(activeMatch.matchId)}`;
    const text = type === 'code' ? activeMatch.matchId : url;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      window.setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleShareInvite = async () => {
    if (!activeMatch) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(activeMatch.matchId)}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: t.shareTitle,
          text: `${t.shareText} (${activeMatch.matchId})`,
          url,
        });
        return;
      }
    } catch {
      // Fallback to copy
    }
    void handleCopyInvite('link');
  };

  const handleLeaveLobby = async () => {
    if (!activeMatch || !user || busyAction) return;
    setBusyAction('leave');
    try {
      await leaveWaitingMatch({
        match: activeMatch,
        uid: user.uid,
        displayName,
      });
      onLeaveMatchCleared();
    } catch {
      onLeaveMatchCleared();
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="online-lobby-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-4"
    >
      <div className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#E5B94C]/40 bg-[#211712] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[#E5B94C]" aria-hidden="true" />
            <h2
              id="online-lobby-title"
              style={{ fontFamily: 'var(--font-display)' }}
              className="text-lg font-bold text-[#FAF4E6]"
            >
              {isWaitingMatch
                ? t.lobbyTitleWaiting
                : initialMode === 'private'
                ? t.lobbyTitlePrivate
                : t.lobbyTitleQuick}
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

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {!authReady ? (
            <p className="py-10 text-center text-xs text-[#C5B193]">{t.connecting}</p>
          ) : !user ? (
            <div className="flex flex-col items-center gap-3.5 py-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5B94C]/35 bg-[#2B1D16]">
                <Users className="h-6 w-6 text-[#E5B94C]" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-[#FAF4E6]">
                {t.lobbySignInTitle}
              </h3>
              <p className="text-xs leading-relaxed text-[#CBB99C]">
                {t.lobbySignInDesc}
              </p>
              {errorMsg && <p className="text-xs text-[#F06A6A]">{errorMsg}</p>}
              <button
                type="button"
                disabled={authBusy}
                onClick={handleSignIn}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#E5B94C] px-4 text-sm font-bold text-[#1A110B] hover:bg-[#EEC662] disabled:opacity-60"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>{authBusy ? t.lobbySigningIn : t.lobbySignInBtn}</span>
              </button>
            </div>
          ) : isWaitingMatch && activeMatch ? (
            /* Waiting Room Lobby */
            <div className="space-y-4">
              <div className="rounded-xl border border-[#E5B94C]/35 bg-[#18100C] p-3.5 text-center">
                <p className="text-[11px] font-medium text-[#C5B193]">
                  {activeMatch.isPublic ? t.lobbyPublicRoomTag : t.lobbyPrivateRoomTag}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tracking-wider text-[#F6D57A]">
                  {activeMatch.matchId}
                </p>
                <p className="mt-1 text-xs text-[#D5C3A5]">
                  {t.lobbyWaitingCount(activeMatch.playerUids.length, activeMatch.maxPlayers)}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyInvite('code')}
                    className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#E5B94C]/35 bg-[#261B15] px-2 text-xs font-semibold text-[#FAF4E6] hover:border-[#E5B94C]"
                  >
                    {copiedType === 'code' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#E5B94C]" />
                        <span>{t.lobbyCodeCopied}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#E5B94C]" />
                        <span>{t.lobbyCopyCode}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShareInvite()}
                    className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#E5B94C] px-2 text-xs font-bold text-[#1A110B] hover:bg-[#EEC662]"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>{copiedType === 'link' ? t.lobbyLinkCopied : t.lobbySendFriend}</span>
                  </button>
                </div>
              </div>

              {/* Auto AI Fallback Countdown Banner for Public Quick Match */}
              {shouldAutoMatchAi && (
                <div className="rounded-xl border border-[#E5B94C]/45 bg-[#2A1D15] px-3 py-2.5 text-left">
                  {!autoAiPaused ? (
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#F6D57A]">
                          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                          <span>{t.lobbySearchingAiCountdown(autoAiCountdown)}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-[#D5C3A5]">
                          {t.lobbyAiFallbackHint}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAutoAiPaused(true)}
                        className="shrink-0 rounded-lg border border-white/20 bg-[#1B120E] px-2.5 py-1.5 text-[11px] font-semibold text-[#EADBC0] hover:border-[#E5B94C]"
                      >
                        {t.lobbyAiWaitMore}
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 flex-1 text-[11px] leading-snug text-[#D5C3A5]">
                        {t.lobbyAiAutoPaused}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setAutoAiCountdown(AUTO_AI_WAIT_SECONDS);
                          setAutoAiPaused(false);
                        }}
                        className="shrink-0 rounded-lg border border-[#E5B94C]/50 bg-[#1B120E] px-2.5 py-1.5 text-[11px] font-bold text-[#F6D57A] hover:border-[#E5B94C]"
                      >
                        {t.lobbyAiResumeAuto}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Seat Roster */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#C5B193]">{t.lobbyJoinedPlayers}</p>
                {activeMatch.seatOrder.map((color) => {
                  const seat = activeMatch.seats[color];
                  const meta = PLAYER_META[color];
                  const filled = Boolean(seat?.active && (seat?.uid || seat?.isBot));
                  const card = filled
                    ? seat.isBot
                      ? getAiAvatarCardByUidOrName(seat.uid, seat.name)
                      : cardsByUid[seat.uid]
                    : null;
                  const genderText = card?.gender ? t.genders[card.gender] : '';
                  return (
                    <div
                      key={color}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                        filled
                          ? 'border-[#E5B94C]/30 bg-[#2B1D17] text-[#FAF4E6]'
                          : 'border-white/10 bg-[#1A120E] text-[#8E7C62]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {filled ? (
                          <PlayerAvatar card={card} borderColor={meta.hex} size="sm" />
                        ) : (
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-[#FAF4E6]/80"
                            style={{ backgroundColor: meta.hex }}
                          />
                        )}
                        <div className="min-w-0">
                          <span className="block truncate font-semibold">
                            {filled ? seat.name : t.lobbyWaitingPlayer}
                          </span>
                          {genderText && (
                            <span className="block text-[10px] text-[#C5B193]">{genderText}</span>
                          )}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] shrink-0">
                        {seat?.uid === activeMatch.hostUid
                          ? t.lobbyRoleHost
                          : filled
                          ? t.lobbyRoleReady
                          : t.lobbyRoleEmpty}
                      </span>
                    </div>
                  );
                })}
              </div>

              {errorMsg && <p className="text-xs text-[#F06A6A]">{errorMsg}</p>}

              {/* Lobby Actions */}
              <div className="space-y-2 pt-1">
                {activeMatch.hostUid === user.uid && (
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => void handleStartWithBots()}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#E5B94C] px-4 text-sm font-bold text-[#1A110B] hover:bg-[#EEC662] disabled:opacity-55"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>
                      {busyAction === 'start-bots'
                        ? t.lobbyStarting
                        : activeMatch.playerUids.length < activeMatch.maxPlayers
                        ? t.lobbyStartWithBots
                        : t.lobbyStartNow}
                    </span>
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onOpenChat}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E5B94C]/35 bg-[#2A1D16] px-3 text-xs font-semibold text-[#F6D57A] hover:border-[#E5B94C]"
                  >
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    <span>{t.lobbyChatVoice}</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => void handleLeaveLobby()}
                    className="flex min-h-[44px] items-center justify-center rounded-xl border border-white/15 bg-[#1B120E] px-3 text-xs font-semibold text-[#EADBC0] hover:border-[#F06A6A]/50 hover:text-[#F7B6B6] disabled:opacity-55"
                  >
                    {t.lobbyLeaveRoom}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Matchmaking & Room Hub */
            <div className="space-y-4">
              {/* Player Count Selector */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#18100C] p-2">
                <span className="pl-2 text-xs font-semibold text-[#D5C3A5]">{t.lobbySelectPlayers}</span>
                <div className="flex items-center gap-1.5">
                  {([2, 4] as const).map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setMaxPlayers(count)}
                      className={`min-h-[38px] rounded-lg px-3.5 text-xs font-bold transition-colors ${
                        maxPlayers === count
                          ? 'bg-[#E5B94C] text-[#1A110B]'
                          : 'bg-[#251913] text-[#C5B193] hover:text-[#FAF4E6]'
                      }`}
                    >
                      {t.lobbyPlayerCountOption(count)}
                    </button>
                  ))}
                </div>
              </div>

              {/* 1. Quick Matchmaking & 2. Create Private Room */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => void handleQuickMatch()}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#E5B94C] px-4 text-sm font-bold text-[#1A110B] hover:bg-[#EEC662] disabled:opacity-55"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {busyAction === 'quick' ? t.lobbySearching : t.lobbyQuickMatchBtn}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => void handleCreatePrivate()}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#E5B94C]/45 bg-[#2A1D16] px-4 text-sm font-bold text-[#F6D57A] hover:border-[#E5B94C] disabled:opacity-55"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {busyAction === 'create' ? t.lobbyCreating : t.lobbyCreatePrivateBtn}
                  </span>
                </button>
              </div>

              {/* 3. Join by Code */}
              <form
                onSubmit={handleJoinCode}
                className="flex flex-col gap-2 rounded-xl border border-white/10 bg-[#18100C] p-3"
              >
                <label
                  htmlFor="join-match-code"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#C5B193]"
                >
                  <Hash className="h-3.5 w-3.5 text-[#E5B94C]" aria-hidden="true" />
                  <span>{t.lobbyJoinByCodeLabel}</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="join-match-code"
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder={t.lobbyJoinCodePlaceholder}
                    maxLength={32}
                    className="h-11 min-w-0 flex-1 rounded-lg border border-white/15 bg-[#120C09] px-3 font-mono text-base sm:text-sm text-[#FAF4E6] placeholder-[#8E7C62] focus:border-[#E5B94C] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={Boolean(busyAction) || !joinCode.trim()}
                    className="h-11 rounded-lg bg-[#E5B94C] px-4 text-xs font-bold text-[#1A110B] hover:bg-[#EEC662] disabled:opacity-45 whitespace-nowrap"
                  >
                    {t.lobbyJoinBtn}
                  </button>
                </div>
              </form>

              {errorMsg && <p className="text-xs text-[#F06A6A]">{errorMsg}</p>}

              {/* 4. Open Public Waiting Matches */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#C5B193]">
                  <span>{t.lobbyOpenMatchesTitle}</span>
                  <span className="font-mono">{openTables.length}</span>
                </div>

                {openTables.length === 0 ? (
                  <p className="rounded-xl border border-white/5 bg-[#18100C]/60 py-4 text-center text-xs text-[#8E7C62]">
                    {t.lobbyNoOpenMatches}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {openTables.map((m) => {
                      const hostSeat = m.seats[m.seatOrder[0]];
                      const hostCard = cardsByUid[m.hostUid];
                      return (
                        <div
                          key={m.matchId}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#E5B94C]/20 bg-[#271B15] px-3 py-2.5"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <PlayerAvatar card={hostCard} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-[#FAF4E6]">
                                {t.lobbyHostMatchTitle(hostSeat?.name || 'Player')}
                              </p>
                              <p className="text-[11px] text-[#C5B193]">
                                {t.lobbyTableMeta(m.playerUids.length, m.maxPlayers, m.matchId)}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => void handleJoinOpenTable(m.matchId)}
                            className="h-9 rounded-lg bg-[#E5B94C] px-3 text-xs font-bold text-[#1A110B] hover:bg-[#EEC662] disabled:opacity-50 whitespace-nowrap shrink-0"
                          >
                            {t.lobbyJoinBtn}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
