import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import { User as FirebaseUser, signOut } from 'firebase/auth';
import { Camera, Check, LogOut, Smile, X } from 'lucide-react';
import { auth } from '../firebase';
import {
  AvatarType,
  GENDER_OPTIONS,
  PROFILE_EMOJIS,
  PlayerCardData,
  PlayerGender,
  compressProfileImage,
  savePlayerProfile,
} from '../game/playerProfileService';
import { PlayerAvatar } from './PlayerAvatar';

interface ProfileSetupModalProps {
  isOpen: boolean;
  onClose?: () => void;
  user: FirebaseUser;
  existingCard: PlayerCardData | null;
  requireCompletion?: boolean;
  onSaved: (card: PlayerCardData) => void;
}

export function ProfileSetupModal({
  isOpen,
  onClose,
  user,
  existingCard,
  requireCompletion = false,
  onSaved,
}: ProfileSetupModalProps) {
  const [displayName, setDisplayName] = useState(
    existingCard?.displayName || user.displayName || 'खिलाड़ी'
  );
  const [gender, setGender] = useState<PlayerGender>(existingCard?.gender || 'male');
  const [avatarType, setAvatarType] = useState<AvatarType>(
    existingCard?.avatarType || 'emoji'
  );
  const [avatarEmoji, setAvatarEmoji] = useState(existingCard?.avatarEmoji || '👑');
  const [avatarPhoto, setAvatarPhoto] = useState(existingCard?.avatarPhoto || '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const previewCard: PlayerCardData = {
    uid: user.uid,
    displayName: displayName || 'खिलाड़ी',
    gender,
    avatarType,
    avatarEmoji,
    avatarPhoto,
  };

  const handlePhotoSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const compressed = await compressProfileImage(file);
      setAvatarPhoto(compressed);
      setAvatarType('photo');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'फोटो अपलोड नहीं हो सकी, दूसरी फोटो चुनें।'
      );
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = displayName.trim();
    if (!cleanName) {
      setErrorMsg('कृपया अपना नाम लिखें।');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const saved = await savePlayerProfile({
        user,
        displayName: cleanName,
        gender,
        avatarType,
        avatarEmoji,
        avatarPhoto,
      });
      onSaved(saved);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
        setErrorMsg(
          'प्रोफाइल सेव करने की अनुमति नहीं मिली (आपका ईमेल या फ़ोन नंबर वेरिफाइड नहीं है या कनेक्शन बाधित है)।'
        );
      } else {
        setErrorMsg('प्रोफाइल सेव नहीं हो सकी, कृपया इंटरनेट जांचकर दोबारा कोशिश करें।');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-setup-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4"
    >
      <div className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#E5B94C]/40 bg-[#211712] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
          <h2
            id="profile-setup-title"
            style={{ fontFamily: 'var(--font-display)' }}
            className="text-lg font-bold text-[#FAF4E6]"
          >
            अपनी खिलाड़ी प्रोफाइल बनाएं
          </h2>
          {!requireCompletion && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="प्रोफाइल बंद करें"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-[#C5B193] hover:bg-white/10 hover:text-[#FAF4E6]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto p-4">
          {/* Avatar Live Preview + Photo Upload */}
          <div className="flex items-center gap-4 rounded-xl border border-[#E5B94C]/25 bg-[#18100C] p-3.5">
            <PlayerAvatar card={previewCard} size="lg" />
            <div className="min-w-0 flex-1 space-y-2">
              <p className="truncate text-sm font-bold text-[#FAF4E6]">
                {displayName.trim() || 'खिलाड़ी'}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#E5B94C] px-3 text-xs font-bold text-[#1A110B] hover:bg-[#EEC662]"
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>फोटो लगाएं</span>
                </button>
                {avatarType === 'photo' && (
                  <button
                    type="button"
                    onClick={() => setAvatarType('emoji')}
                    className="flex min-h-[38px] items-center gap-1 rounded-lg border border-white/15 bg-[#2A1D16] px-2.5 text-xs font-semibold text-[#EADBC0]"
                  >
                    <Smile className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>इमोजी चुनें</span>
                  </button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handlePhotoSelect(e)}
                className="hidden"
              />
            </div>
          </div>

          {/* Display Name */}
          <div>
            <label
              htmlFor="profile-name-input"
              className="mb-1.5 block text-xs font-semibold text-[#C5B193]"
            >
              आपका नाम (जो सभी खिलाड़ियों को दिखेगा)
            </label>
            <input
              id="profile-name-input"
              type="text"
              value={displayName}
              maxLength={30}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="अपना नाम लिखें"
              className="h-11 w-full rounded-xl border border-white/15 bg-[#160F0B] px-3 text-base sm:text-sm text-[#FAF4E6] placeholder-[#8E7C62] focus:border-[#E5B94C] focus:outline-none"
            />
          </div>

          {/* Gender */}
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-[#C5B193]">
              जेंडर चुनें
            </span>
            <div className="grid grid-cols-3 gap-2">
              {GENDER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGender(opt.id)}
                  className={`min-h-[44px] rounded-xl border text-xs font-bold transition-colors ${
                    gender === opt.id
                      ? 'border-[#E5B94C] bg-[#E5B94C] text-[#1A110B]'
                      : 'border-[#E5B94C]/20 bg-[#18100C] text-[#EADBC0] hover:border-[#E5B94C]/50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Emoji Picker */}
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-[#C5B193]">
              पसंदीदा इमोजी चुनें
            </span>
            <div className="grid grid-cols-6 gap-2">
              {PROFILE_EMOJIS.map((emoji) => {
                const selected = avatarType === 'emoji' && avatarEmoji === emoji;
                return (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      setAvatarEmoji(emoji);
                      setAvatarType('emoji');
                    }}
                    className={`flex h-11 items-center justify-center rounded-xl border text-xl transition-transform active:scale-95 ${
                      selected
                        ? 'border-[#E5B94C] bg-[#3A2719] ring-1 ring-[#E5B94C]'
                        : 'border-white/10 bg-[#18100C] hover:border-[#E5B94C]/45'
                    }`}
                  >
                    {emoji}
                  </button>
                );
              })}
            </div>
          </div>

          {errorMsg && <p className="text-xs text-[#F06A6A]">{errorMsg}</p>}

          {/* Save & Logout Actions */}
          <div className="space-y-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#E5B94C] px-4 text-sm font-bold text-[#1A110B] hover:bg-[#EEC662] disabled:opacity-60"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? 'सेव हो रहा है...' : 'प्रोफाइल सेव करें और खेलें'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#18100C] text-xs font-semibold text-[#C5B193] hover:text-[#FAF4E6]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>दूसरा नंबर / अकाउंट बदलें (लॉगआउट)</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
