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
import { ExternalLink, LogIn, Phone, Play, RefreshCw, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../firebase';

interface AuthGateScreenProps {
  onContinueOffline?: () => void;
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

function formatAuthError(err: unknown): {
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
        message: isInIframe
          ? 'ब्राउज़र ने प्रिव्यू बॉक्स के अंदर Google लॉगिन पॉपअप रोक दिया है। नीचे दिए गए बटन से ऐप को पूरे ब्राउज़र टैब में खोलकर लॉगिन करें।'
          : 'ब्राउज़र ने Google पॉपअप रोक दिया है। नीचे "रीडायरेक्ट से लॉगिन करें" दबाएं।',
        showOpenFullTab: isInIframe,
        showRedirectFallback: !isInIframe,
      };
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return {
        code,
        message:
          'Google लॉगिन विंडो पूरी होने से पहले बंद हो गई (या ब्राउज़र ने कनेक्शन काट दिया)। दोबारा प्रयास करें या नए टैब में खोलें।',
        showOpenFullTab: isInIframe,
        showRedirectFallback: !isInIframe,
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        message: `यह डोमेन (${host}) Firebase Authentication के Authorized Domains में जुड़ा नहीं है। Firebase Console → Authentication → Settings → Authorized domains में "${host}" जोड़ें।`,
        showOpenFullTab: false,
        showRedirectFallback: false,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message:
          'फ़ोन OTP लॉगिन अभी Firebase Console में चालू नहीं है। कृपया "Google अकाउंट" टैब से लॉगिन करें या Firebase Console → Authentication → Sign-in method में Phone चालू करें।',
        showOpenFullTab: false,
        showRedirectFallback: false,
      };
    case 'auth/billing-not-enabled':
      return {
        code,
        message:
          'फ़ोन SMS OTP भेजने के लिए Firebase में Blaze प्लान (या Test Phone Number) जरूरी है। तुरंत खेलने के लिए "Google अकाउंट" से लॉगिन करें।',
        showOpenFullTab: false,
        showRedirectFallback: false,
      };
    case 'auth/captcha-check-failed':
    case 'auth/invalid-app-credential':
      return {
        code,
        message:
          'सिक्योरिटी (reCAPTCHA) जांच पूरी नहीं हो सकी। पूरे ब्राउज़र टैब में खोलकर प्रयास करें या Google अकाउंट से लॉगिन करें।',
        showOpenFullTab: true,
        showRedirectFallback: false,
      };
    case 'auth/invalid-phone-number':
      return {
        code,
        message: 'मोबाइल नंबर सही नहीं है — कृपया देश कोड (जैसे +91) और 10 अंकों का सही नंबर जांचें।',
        showOpenFullTab: false,
        showRedirectFallback: false,
      };
    case 'auth/too-many-requests':
      return {
        code,
        message: 'बहुत अधिक प्रयास हो गए हैं। थोड़ी देर बाद कोशिश करें या Google अकाउंट से लॉगिन करें।',
        showOpenFullTab: false,
        showRedirectFallback: false,
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: 'नेटवर्क कनेक्शन नहीं मिल रहा है। इंटरनेट जांचकर दोबारा प्रयास करें।',
        showOpenFullTab: false,
        showRedirectFallback: false,
      };
    case 'auth/invalid-verification-code':
    case 'auth/code-expired':
      return {
        code,
        message: 'OTP गलत है या समय समाप्त हो गया है। कृपया नया OTP मंगाकर डालें।',
        showOpenFullTab: false,
        showRedirectFallback: false,
      };
    default: {
      const fallback = err instanceof Error ? err.message : '';
      return {
        code: code || 'auth/unknown',
        message: fallback || 'लॉगिन में समस्या आ रही है, कृपया दोबारा प्रयास करें।',
        showOpenFullTab: isInIframe,
        showRedirectFallback: !isInIframe,
      };
    }
  }
}

export function AuthGateScreen({ onContinueOffline }: AuthGateScreenProps) {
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
      const formatted = formatAuthError(err);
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
  }, []);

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
        isInIframe
          ? 'Google लॉगिन पॉपअप का जवाब नहीं मिला। कृपया नीचे दिए गए बटन से पूरे ब्राउज़र टैब में खोलकर लॉगिन करें।'
          : 'Google पॉपअप का जवाब नहीं मिला। कृपया नीचे "रीडायरेक्ट से लॉगिन करें" बटन दबाएं।'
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
          const formatted = formatAuthError(redirectErr);
          setErrorMsg(formatted.message);
          setErrorCode(formatted.code);
          setShowOpenFullTab(formatted.showOpenFullTab);
          setShowRedirectFallback(formatted.showRedirectFallback);
          return;
        }
      }
      const formatted = formatAuthError(err);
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
      const formatted = formatAuthError(err);
      setErrorMsg(formatted.message);
      setErrorCode(formatted.code);
      setBusy(false);
    }
  };

  const handleSendOtp = async (e: FormEvent) => {
    e.preventDefault();
    const digits = phoneInput.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 13) {
      setErrorMsg('सही मोबाइल नंबर डालें (जैसे 10 अंकों का नंबर)।');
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
      const formatted = formatAuthError(err);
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
      setErrorMsg('6 अंकों का OTP कोड डालें।');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setErrorCode(null);
    setShowOpenFullTab(false);
    try {
      await confirmation.confirm(otpInput.trim());
    } catch (err) {
      const formatted = formatAuthError(err);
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
            alt="रॉयल लूडो की मुस्कुराती हुई मेज़बान नमस्ते करके आपका स्वागत कर रही हैं"
            referrerPolicy="no-referrer"
            className="h-44 w-full object-cover object-top md:h-full"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#160F0B] via-[#160F0B]/20 to-transparent"
          />
          <div className="relative z-10 p-3.5 text-center md:text-left">
            <p className="text-xs font-bold text-[#F6D57A]">
              नमस्ते! आइए खेलें रॉयल लूडो
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-[#EADBC0]">
              लॉगिन करें, अपनी प्रोफाइल सजाएं और दोस्तों के साथ पासा फेंकें!
            </p>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {/* Crest & Heading */}
          <div className="flex flex-col items-center text-center md:items-start md:text-left">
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
                रॉयल लूडो
              </h1>
            </div>
            <p className="mt-2 text-sm font-semibold text-[#F6D57A]">
              अपने दोस्तों के साथ खेलो लूडो और एन्जॉय करो वॉइस चैट के साथ!
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#D7C7AE]">
              खेल शुरू करने और अपनी प्रोफाइल (नाम, फोटो, इमोजी) बनाने के लिए Google या फ़ोन नंबर से लॉगिन करें।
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
            Google अकाउंट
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
            फ़ोन नंबर (OTP)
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
              <span>{busy ? 'लॉगिन हो रहा है...' : 'Google से तुरंत लॉगिन करें'}</span>
            </button>

            {isInIframe && (
              <a
                href={currentPageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5B94C]/35 bg-[#18100C] px-3 text-xs font-semibold text-[#F6D57A] hover:border-[#E5B94C]"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>पॉपअप ब्लॉक हो तो पूरे ब्राउज़र में खोलें</span>
              </a>
            )}

            <p className="text-center text-[11px] text-[#C5B193]">
              एक क्लिक में सुरक्षित लॉगिन — फिर अपना नाम, जेंडर व फोटो सेट करें।
            </p>
          </div>
        ) : !confirmation ? (
          <form onSubmit={handleSendOtp} className="mt-5 space-y-3">
            <div>
              <label
                htmlFor="phone-login-input"
                className="mb-1.5 block text-xs font-semibold text-[#C5B193]"
              >
                मोबाइल नंबर डालें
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
              <span>{busy ? 'OTP भेजा जा रहा है...' : 'OTP भेजें'}</span>
            </button>

            <p className="text-center text-[11px] leading-relaxed text-[#C5B193]">
              फ़ोन OTP के लिए Firebase Console में Phone Sign-in चालू होना जरूरी है। तुरंत खेलने के लिए Google से लॉगिन करें।
            </p>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="mt-5 space-y-3">
            <div>
              <label
                htmlFor="otp-login-input"
                className="mb-1.5 block text-xs font-semibold text-[#C5B193]"
              >
                SMS से आया 6 अंकों का OTP डालें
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
                नंबर बदलें
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#E5B94C] px-3 text-xs font-bold text-[#1A110B] hover:bg-[#EEC662] disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>{busy ? 'जांच हो रही...' : 'वेरिफाई करें'}</span>
              </button>
            </div>
          </form>
        )}

        {errorMsg && (
          <div className="mt-3 space-y-2 rounded-lg border border-[#F06A6A]/35 bg-[#3B1B1B]/60 px-3 py-2.5 text-xs leading-relaxed text-[#F7B6B6]">
            <p>{errorMsg}</p>
            {errorCode && (
              <p className="font-mono text-[10px] text-[#F7B6B6]/75">
                कोड: {errorCode}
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
                <span>नए टैब में खोलकर लॉगिन करें</span>
              </a>
            )}
            {showRedirectFallback && (
              <button
                type="button"
                onClick={() => void handleGoogleRedirect()}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#E5B94C] px-3 text-xs font-bold text-[#1A110B] hover:bg-[#EEC662]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>रीडायरेक्ट से लॉगिन करें</span>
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
              <span>लॉबी में वापस जाएं (बिना लॉगिन ऑफ़लाइन खेलें)</span>
            </button>
          </div>
        )}

        <div id="ludo-phone-recaptcha" ref={recaptchaContainerRef} />
        </div>
      </div>
    </div>
  );
}
