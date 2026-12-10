import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  ConfirmationResult,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
} from 'firebase/auth';
import { LogIn, Phone, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../firebase';

export function AuthGateScreen() {
  const [tab, setTab] = useState<'google' | 'phone'>('google');
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    return () => {
      if (recaptchaRef.current) {
        recaptchaRef.current.clear();
        recaptchaRef.current = null;
      }
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Google लॉगिन रद्द या ब्लॉक हो गया, दोबारा प्रयास करें।'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = async (e: FormEvent) => {
    e.preventDefault();
    const digits = phoneInput.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 13) {
      setErrorMsg('सही मोबाइल नंबर डालें (जैसे 10 अंकों का नंबर)।');
      return;
    }

    const fullNumber = `${countryCode.startsWith('+') ? countryCode : `+${countryCode}`}${digits}`;
    setBusy(true);
    setErrorMsg(null);

    try {
      if (!recaptchaRef.current) {
        recaptchaRef.current = new RecaptchaVerifier(auth, 'ludo-phone-recaptcha', {
          size: 'invisible',
        });
      }
      const result = await signInWithPhoneNumber(auth, fullNumber, recaptchaRef.current);
      setConfirmation(result);
    } catch (err) {
      if (recaptchaRef.current) {
        recaptchaRef.current.clear();
        recaptchaRef.current = null;
      }
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('operation-not-allowed')) {
        setErrorMsg(
          'फ़ोन OTP अभी Firebase Console में चालू नहीं है — कृपया Google से लॉगिन करें या Firebase Auth में Phone Sign-in चालू करें।'
        );
      } else {
        setErrorMsg(msg || 'OTP भेजने में समस्या आई, नंबर जांचकर दोबारा प्रयास करें।');
      }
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
    try {
      await confirmation.confirm(otpInput.trim());
    } catch {
      setErrorMsg('गलत या पुराना OTP है, कृपया दोबारा जांचें।');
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

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-[#E5B94C]/40 bg-[#211712]/95 p-5 sm:p-6 shadow-2xl">
        {/* Crest & Heading */}
        <div className="flex flex-col items-center text-center">
          <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0" aria-hidden="true">
            <rect x="4" y="4" width="56" height="56" rx="12" fill="#2A1C15" stroke="#E5B94C" strokeWidth="2.5" />
            <polygon points="14,14 32,32 14,50" fill="#C83232" />
            <polygon points="14,14 50,14 32,32" fill="#1F8A4C" />
            <polygon points="50,14 50,50 32,32" fill="#D99B16" />
            <polygon points="14,50 50,50 32,32" fill="#2463B8" />
            <circle cx="32" cy="32" r="7" fill="#FAF4E6" stroke="#8B6A3A" strokeWidth="2" />
          </svg>

          <h1
            style={{ fontFamily: 'var(--font-display)' }}
            className="mt-3 text-3xl font-bold text-[#FAF4E6]"
          >
            रॉयल लूडो
          </h1>
          <p className="mt-1.5 text-sm font-semibold text-[#F6D57A]">
            अपने दोस्तों के साथ खेलो लूडो और एन्जॉय करो वॉइस चैट के साथ!
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#D7C7AE]">
            खेलने और अपनी प्रोफाइल (नाम, फोटो, इमोजी) बनाने के लिए Google या फ़ोन नंबर से लॉगिन करें।
          </p>
        </div>

        {/* Auth Method Tabs */}
        <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl border border-[#E5B94C]/25 bg-[#160F0B] p-1">
          <button
            type="button"
            onClick={() => {
              setTab('google');
              setErrorMsg(null);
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
          <p className="mt-3 rounded-lg border border-[#F06A6A]/35 bg-[#3B1B1B]/60 px-3 py-2 text-xs leading-relaxed text-[#F7B6B6]">
            {errorMsg}
          </p>
        )}

        <div id="ludo-phone-recaptcha" />
      </div>
    </div>
  );
}
