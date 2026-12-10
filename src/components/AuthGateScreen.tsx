import { FormEvent, useEffect, useRef, useState } from 'react';
import { FirebaseError } from 'firebase/app';
import {
  ConfirmationResult,
  RecaptchaVerifier,
  getRedirectResult,
  signInWithPhoneNumber,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';
import { ExternalLink, Languages, LogIn, Phone, Play, RefreshCw, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { TranslationPack, useLanguage } from '../game/i18n';

interface AuthGateScreenProps {
  onContinueOffline?: () => void;
  onOpenLanguage?: () => void;
}

function getAuthErrorCode(err: unknown): string {
  if (err instanceof FirebaseError) return err.code;
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code?: unknown }).code || '');
  }
  const msg = err instanceof Error ? err.message : String(err || '');
  const match = msg.match(/\((auth\/[a-z0-9-]+)\)/i);
  return match ? match[1].toLowerCase() : '';
}

function formatAuthError(
  err: unknown,
  t: TranslationPack
): {
  code: string;
  message: string;
  showOpenFullTab: boolean;
  showRedirectFallback: boolean;
} {
  const code = getAuthErrorCode(err);
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

  switch (code) {
    case 'auth/popup-blocked':
      return {
        code,
        message: isInIframe ? t.authErrPopupBlockedIframe : t.authErrPopupBlocked,
        showOpenFullTab: isInIframe,
        showRedirectFallback: !isInIframe,
      };
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return {
        code,
        message: t.authErrPopupClosed,
        showOpenFullTab: isInIframe,
        showRedirectFallback: !isInIframe,
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        message: t.authErrUnauthorizedDomain(host),
        showOpenFullTab: false,
        showRedirectFallback: false,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message: t.authErrPhoneNotAllowed,
        showOpenFullTab: false,
        showRedirectFallback: false,
      };
    case 'auth/billing-not-enabled':
      return {
        code,
        message: t.authErrBillingNotEnabled,
        showOpenFullTab: false,
        showRedirectFallback: false,
      };
    case 'auth/captcha-check-failed':
    case 'auth/invalid-app-credential':
      return {
        code,
        message: t.authErrCaptchaFailed,
        showOpenFullTab: true,
        showRedirectFallback: false,
      };
    case 'auth/invalid-phone-number':
      return {
        code,
        message: t.authErrBadPhone,
        showOpenFullTab: false,
        showRedirectFallback: false,
      };
    case 'auth/too-many-requests':
      return {
        code,
        message: t.authErrTooMany,
        showOpenFullTab: false,
        showRedirectFallback: false,
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: t.authErrNetwork,
        showOpenFullTab: false,
        showRedirectFallback: false,
      };
    case 'auth/invalid-verification-code':
    case 'auth/code-expired':
      return {
        code,
        message: t.authErrBadCode,
        showOpenFullTab: false,
        showRedirectFallback: false,
      };
    default: {
      const fallback = err instanceof Error ? err.message : '';
      return {
        code: code || 'auth/unknown',
        message: fallback || t.authErrGeneric,
        showOpenFullTab: isInIframe,
        showRedirectFallback: !isInIframe,
      };
    }
  }
}

export function AuthGateScreen({ onContinueOffline, onOpenLanguage }: AuthGateScreenProps) {
  const { t, activeOption } = useLanguage();
  const [tab, setTab] = useState<'google' | 'phone'>('google');
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [showOpenFullTab, setShowOpenFullTab] = useState(false);
  const [showRedirectFallback, setShowRedirectFallback] = useState(false);

  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const popupWatchdogRef = useRef<number | null>(null);

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const currentPageUrl = typeof window !== 'undefined' ? window.location.href : '/';

  const clearWatchdog = () => {
    if (popupWatchdogRef.current !== null) {
      window.clearTimeout(popupWatchdogRef.current);
      popupWatchdogRef.current = null;
    }
  };

  const clearRecaptcha = () => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // Ignore clear errors if widget was already torn down
      }
      recaptchaRef.current = null;
    }
    if (recaptchaContainerRef.current) {
      recaptchaContainerRef.current.innerHTML = '';
    }
  };

  useEffect(() => {
    let active = true;
    getRedirectResult(auth).catch((err) => {
      if (!active) return;
      const formatted = formatAuthError(err, t);
      setErrorMsg(formatted.message);
      setErrorCode(formatted.code);
      setShowOpenFullTab(formatted.showOpenFullTab);
      setShowRedirectFallback(formatted.showRedirectFallback);
    });
    return () => {
      active = false;
      clearWatchdog();
      clearRecaptcha();
    };
  }, [t]);

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMsg(null);
    setErrorCode(null);
    setShowOpenFullTab(false);
    setShowRedirectFallback(false);

    clearWatchdog();
    popupWatchdogRef.current = window.setTimeout(() => {
      setBusy(false);
      setErrorMsg(
        isInIframe ? t.authErrNoPopupResponseIframe : t.authErrNoPopupResponse
      );
      setShowOpenFullTab(isInIframe);
      setShowRedirectFallback(!isInIframe);
    }, 8000);

    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      clearWatchdog();
      const code = getAuthErrorCode(err);
      if (
        !isInIframe &&
        (code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment')
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          const formatted = formatAuthError(redirectErr, t);
          setErrorMsg(formatted.message);
          setErrorCode(formatted.code);
          setShowOpenFullTab(formatted.showOpenFullTab);
          setShowRedirectFallback(formatted.showRedirectFallback);
          return;
        }
      }
      const formatted = formatAuthError(err, t);
      setErrorMsg(formatted.message);
      setErrorCode(formatted.code);
      setShowOpenFullTab(formatted.showOpenFullTab || isInIframe);
      setShowRedirectFallback(formatted.showRedirectFallback);
    } finally {
      clearWatchdog();
      setBusy(false);
    }
  };

  const handleGoogleRedirect = async () => {
    setBusy(true);
    setErrorMsg(null);
    setErrorCode(null);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      const formatted = formatAuthError(err, t);
      setErrorMsg(formatted.message);
      setErrorCode(formatted.code);
      setBusy(false);
    }
  };

  const handleSendOtp = async (e: FormEvent) => {
    e.preventDefault();
    const digits = phoneInput.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 13) {
      setErrorMsg(t.authErrInvalidPhone);
      setErrorCode(null);
      return;
    }

    const cleanCode = countryCode.trim();
    const fullNumber = `${cleanCode.startsWith('+') ? cleanCode : `+${cleanCode}`}${digits}`;
    setBusy(true);
    setErrorMsg(null);
    setErrorCode(null);
    setShowOpenFullTab(false);
    setShowRedirectFallback(false);

    try {
      clearRecaptcha();
      const verifier = new RecaptchaVerifier(auth, 'ludo-phone-recaptcha', {
        size: 'invisible',
      });
      recaptchaRef.current = verifier;
      await verifier.render();
      const result = await signInWithPhoneNumber(auth, fullNumber, verifier);
      setConfirmation(result);
    } catch (err) {
      clearRecaptcha();
      const formatted = formatAuthError(err, t);
      setErrorMsg(formatted.message);
      setErrorCode(formatted.code);
      setShowOpenFullTab(formatted.showOpenFullTab);
      setShowRedirectFallback(formatted.showRedirectFallback);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (!confirmation || otpInput.trim().length < 6) {
      setErrorMsg(t.authErrInvalidOtp);
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setErrorCode(null);
    setShowOpenFullTab(false);
    try {
      await confirmation.confirm(otpInput.trim());
    } catch (err) {
      const formatted = formatAuthError(err, t);
      setErrorMsg(formatted.message);
      setErrorCode(formatted.code);
      setShowOpenFullTab(formatted.showOpenFullTab);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh w-full items-center justify-center overflow-x-hidden bg-[#160F0B] p-4">
      <img
        src="/src/assets/images/ludo_tabletop_wood_1796784511310.jpg"
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#140D09]/92 via-[#1A110C]/85 to-[#140D09]/90"
      />

      <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-[#E5B94C]/40 bg-[#211712]/95 shadow-2xl md:grid md:grid-cols-[240px_minmax(0,1fr)]">
        {/* Welcoming Royal Hostess */}
        <div className="relative flex flex-col justify-end overflow-hidden border-b border-[#E5B94C]/25 bg-[#160F0B] md:border-r md:border-b-0">
          <img
            src="/src/assets/images/royal_blue_namaste_hostess_1796889131211.jpg"
            alt={t.hostessAlt}
            referrerPolicy="no-referrer"
            className="h-44 w-full object-cover object-top md:h-full"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#160F0B] via-[#160F0B]/20 to-transparent"
          />
          <div className="relative z-10 p-3.5 text-center md:text-left">
            <p className="text-xs font-bold text-[#F6D57A]">
              {t.authHostessTitle}
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-[#EADBC0]">
              {t.authHostessSub}
            </p>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {/* Crest & Heading */}
          <div className="flex flex-col items-center text-center md:items-start md:text-left">
            <div className="flex w-full items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <svg viewBox="0 0 64 64" className="h-10 w-10 shrink-0" aria-hidden="true">
                  <rect x="4" y="4" width="56" height="56" rx="12" fill="#2A1C15" stroke="#E5B94C" strokeWidth="2.5" />
                  <polygon points="14,14 32,32 14,50" fill="#C83232" />
                  <polygon points="14,14 50,14 32,32" fill="#1F8A4C" />
                  <polygon points="50,14 50,50 32,32" fill="#D99B16" />
                  <polygon points="14,50 50,50 32,32" fill="#2463B8" />
                  <circle cx="32" cy="32" r="7" fill="#FAF4E6" stroke="#8B6A3A" strokeWidth="2" />
                </svg>
                <h1
                  style={{ fontFamily: 'var(--font-display)' }}
                  className="text-2xl sm:text-3xl font-bold text-[#FAF4E6]"
                >
                  {t.appName}
                </h1>
              </div>

              {onOpenLanguage && (
                <button
                  type="button"
                  onClick={onOpenLanguage}
                  aria-label={t.chooseLanguageTitle}
                  className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#E5B94C]/45 bg-[#160F0B] px-2.5 text-xs font-bold text-[#F6D57A] hover:border-[#E5B94C]"
                >
                  <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{activeOption.nativeName}</span>
                </button>
              )}
            </div>
            <p className="mt-2 text-sm font-semibold text-[#F6D57A]">
              {t.authHeroHeadline}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#D7C7AE]">
              {t.authHeroSub}
            </p>
          </div>

        {/* Auth Method Tabs */}
        <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl border border-[#E5B94C]/25 bg-[#160F0B] p-1">
          <button
            type="button"
            onClick={() => {
              setTab('google');
              setErrorMsg(null);
              setErrorCode(null);
              setShowOpenFullTab(false);
              setShowRedirectFallback(false);
            }}
            className={`min-h-[44px] rounded-lg px-3 text-xs font-bold transition-colors ${
              tab === 'google'
                ? 'bg-[#E5B94C] text-[#1A110B]'
                : 'text-[#D7C7AE] hover:text-[#FAF4E6]'
            }`}
          >
            {t.authTabGoogle}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('phone');
              setErrorMsg(null);
              setErrorCode(null);
              setShowOpenFullTab(false);
              setShowRedirectFallback(false);
            }}
            className={`min-h-[44px] rounded-lg px-3 text-xs font-bold transition-colors ${
              tab === 'phone'
                ? 'bg-[#E5B94C] text-[#1A110B]'
                : 'text-[#D7C7AE] hover:text-[#FAF4E6]'
            }`}
          >
            {t.authTabPhone}
          </button>
        </div>

        {tab === 'google' ? (
          <div className="mt-5 space-y-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGoogleSignIn()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#E5B94C] px-4 text-sm font-bold text-[#1A110B] shadow-lg transition-colors hover:bg-[#EEC662] disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>{busy ? t.authGoogleBusy : t.authGoogleBtn}</span>
            </button>

            {isInIframe && (
              <a
                href={currentPageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5B94C]/35 bg-[#18100C] px-3 text-xs font-semibold text-[#F6D57A] hover:border-[#E5B94C]"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.authOpenFullTab}</span>
              </a>
            )}

            <p className="text-center text-[11px] text-[#C5B193]">
              {t.authGoogleFootnote}
            </p>
          </div>
        ) : !confirmation ? (
          <form onSubmit={handleSendOtp} className="mt-5 space-y-3">
            <div>
              <label
                htmlFor="phone-login-input"
                className="mb-1.5 block text-xs font-semibold text-[#C5B193]"
              >
                {t.authPhoneLabel}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  aria-label="Country code"
                  maxLength={5}
                  className="h-12 w-16 shrink-0 rounded-xl border border-white/15 bg-[#160F0B] px-2 text-center font-mono text-base sm:text-sm text-[#FAF4E6] focus:border-[#E5B94C] focus:outline-none"
                />
                <input
                  id="phone-login-input"
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="9876543210"
                  maxLength={14}
                  className="h-12 min-w-0 flex-1 rounded-xl border border-white/15 bg-[#160F0B] px-3 text-base sm:text-sm text-[#FAF4E6] placeholder-[#8E7C62] focus:border-[#E5B94C] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#E5B94C] px-4 text-sm font-bold text-[#1A110B] transition-colors hover:bg-[#EEC662] disabled:opacity-60"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span>{busy ? t.authSendingOtp : t.authSendOtp}</span>
            </button>

            <p className="text-center text-[11px] leading-relaxed text-[#C5B193]">
              {t.authPhoneFootnote}
            </p>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="mt-5 space-y-3">
            <div>
              <label
                htmlFor="otp-login-input"
                className="mb-1.5 block text-xs font-semibold text-[#C5B193]"
              >
                {t.authOtpLabel}
              </label>
              <input
                id="otp-login-input"
                type="text"
                inputMode="numeric"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder="123456"
                maxLength={8}
                className="h-12 w-full rounded-xl border border-white/15 bg-[#160F0B] px-3 text-center font-mono text-lg tracking-widest text-[#FAF4E6] placeholder-[#8E7C62] focus:border-[#E5B94C] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmation(null);
                  setOtpInput('');
                  setErrorMsg(null);
                  setErrorCode(null);
                  setShowOpenFullTab(false);
                }}
                className="min-h-[46px] rounded-xl border border-white/15 bg-[#18100C] px-3 text-xs font-semibold text-[#D5C3A5]"
              >
                {t.authChangeNumber}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#E5B94C] px-3 text-xs font-bold text-[#1A110B] hover:bg-[#EEC662] disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>{busy ? t.authVerifyingOtp : t.authVerifyOtp}</span>
              </button>
            </div>
          </form>
        )}

        {errorMsg && (
          <div className="mt-3 space-y-2 rounded-lg border border-[#F06A6A]/35 bg-[#3B1B1B]/60 px-3 py-2.5 text-xs leading-relaxed text-[#F7B6B6]">
            <p>{errorMsg}</p>
            {errorCode && (
              <p className="font-mono text-[10px] text-[#F7B6B6]/75">
                {t.authCodePrefix}: {errorCode}
              </p>
            )}
            {showOpenFullTab && (
              <a
                href={currentPageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#E5B94C] px-3 text-xs font-bold text-[#1A110B] hover:bg-[#EEC662]"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.authOpenNewTabBtn}</span>
              </a>
            )}
            {showRedirectFallback && (
              <button
                type="button"
                onClick={() => void handleGoogleRedirect()}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#E5B94C] px-3 text-xs font-bold text-[#1A110B] hover:bg-[#EEC662]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.authRedirectBtn}</span>
              </button>
            )}
          </div>
        )}

        {onContinueOffline && (
          <div className="mt-4 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={onContinueOffline}
              className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#18100C] px-3 text-xs font-semibold text-[#EADCC4] hover:border-[#E5B94C]/45 hover:text-[#FAF4E6]"
            >
              <Play className="h-3.5 w-3.5 text-[#E5B94C]" aria-hidden="true" />
              <span>{t.authContinueOffline}</span>
            </button>
          </div>
        )}

        <div id="ludo-phone-recaptcha" ref={recaptchaContainerRef} />
        </div>
      </div>
    </div>
  );
}
