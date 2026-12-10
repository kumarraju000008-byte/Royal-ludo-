import { User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';

export type PlayerGender = 'male' | 'female' | 'other' | 'unspecified';
export type AvatarType = 'emoji' | 'photo';

export interface PlayerCardData {
  uid: string;
  displayName: string;
  gender: PlayerGender;
  avatarType: AvatarType;
  avatarEmoji: string;
  avatarPhoto: string;
}

export const PROFILE_EMOJIS = [
  '👑',
  '🦁',
  '🐯',
  '🦊',
  '🐼',
  '🦚',
  '🦅',
  '🔥',
  '💎',
  '🎲',
  '🏆',
  '😎',
] as const;

export const GENDER_OPTIONS: { id: PlayerGender; label: string }[] = [
  { id: 'male', label: 'पुरुष' },
  { id: 'female', label: 'महिला' },
  { id: 'other', label: 'अन्य' },
];

export function getGenderLabel(gender?: PlayerGender): string {
  if (gender === 'male') return 'पुरुष';
  if (gender === 'female') return 'महिला';
  if (gender === 'other') return 'अन्य';
  return '';
}

const cardCache = new Map<string, PlayerCardData>();

export async function fetchPlayerCard(uid: string): Promise<PlayerCardData | null> {
  if (!uid) return null;
  const cached = cardCache.get(uid);
  if (cached) return cached;

  try {
    const snap = await Promise.race([
      getDoc(doc(db, 'playerCards', uid)),
      new Promise<never>((_, reject) =>
        window.setTimeout(() => reject(new Error('profile-fetch-timeout')), 5000)
      ),
    ]);
    if (!snap.exists()) return null;
    const raw = snap.data();
    const card: PlayerCardData = {
      uid: String(raw.uid || uid),
      displayName: String(raw.displayName || 'Player'),
      gender: (raw.gender as PlayerGender) || 'unspecified',
      avatarType: raw.avatarType === 'photo' ? 'photo' : 'emoji',
      avatarEmoji: String(raw.avatarEmoji || '👑'),
      avatarPhoto: String(raw.avatarPhoto || ''),
    };
    cardCache.set(uid, card);
    return card;
  } catch (err) {
    if (err instanceof Error && err.message === 'profile-fetch-timeout') {
      return null;
    }
    handleFirestoreError(err, OperationType.GET, `playerCards/${uid}`);
  }
}

export async function fetchPlayerCardsBatch(
  uids: string[]
): Promise<Record<string, PlayerCardData>> {
  const unique = Array.from(new Set(uids.filter((id) => Boolean(id))));
  const missing = unique.filter((id) => !cardCache.has(id));

  await Promise.all(
    missing.map(async (id) => {
      try {
        await fetchPlayerCard(id);
      } catch {
        // Ignore single missing/denied card lookup
      }
    })
  );

  const result: Record<string, PlayerCardData> = {};
  for (const id of unique) {
    const card = cardCache.get(id);
    if (card) {
      result[id] = card;
    }
  }
  return result;
}

export async function ensurePrivateUserRecord(
  user: FirebaseUser,
  displayName: string
): Promise<void> {
  const uid = user.uid;
  const safeName = displayName.trim().slice(0, 40) || 'Player';
  const email = (user.email || '').trim().slice(0, 120);
  const phoneNumber = (user.phoneNumber || '').trim().slice(0, 24);

  if (email.length < 3 && phoneNumber.length < 6) return;

  const profileRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(profileRef);
    if (!snap.exists()) {
      await setDoc(profileRef, {
        uid,
        displayName: safeName,
        email,
        phoneNumber,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = snap.data();
      const missingPhoneField = typeof existingData.phoneNumber !== 'string';
      if (existingData.displayName !== safeName || missingPhoneField) {
        await setDoc(
          profileRef,
          {
            displayName: safeName,
            ...(missingPhoneField ? { phoneNumber: '' } : {}),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

export async function savePlayerProfile(options: {
  user: FirebaseUser;
  displayName: string;
  gender: PlayerGender;
  avatarType: AvatarType;
  avatarEmoji: string;
  avatarPhoto: string;
}): Promise<PlayerCardData> {
  const safeName = options.displayName.trim().slice(0, 40) || 'Player';
  const safeEmoji = options.avatarEmoji.trim().slice(0, 16) || '👑';
  const safePhoto =
    options.avatarType === 'photo' && options.avatarPhoto.length <= 58000
      ? options.avatarPhoto
      : '';
  const finalType: AvatarType = safePhoto ? 'photo' : 'emoji';

  const card: PlayerCardData = {
    uid: options.user.uid,
    displayName: safeName,
    gender: options.gender,
    avatarType: finalType,
    avatarEmoji: safeEmoji,
    avatarPhoto: safePhoto,
  };

  try {
    try {
      await ensurePrivateUserRecord(options.user, safeName);
    } catch {
      // Do not block public player card creation if legacy /users doc differs
    }
    await setDoc(doc(db, 'playerCards', options.user.uid), {
      ...card,
      updatedAt: serverTimestamp(),
    });
    cardCache.set(options.user.uid, card);
    return card;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `playerCards/${options.user.uid}`);
  }
}

export async function compressProfileImage(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('फोटो पढ़ने में समस्या आई।'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('सही इमेज फ़ाइल चुनें।'));
    el.src = dataUrl;
  });

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('ब्राउज़र में फोटो प्रोसेस नहीं हो सकी।');

  const minSide = Math.min(img.width, img.height);
  const sx = (img.width - minSide) / 2;
  const sy = (img.height - minSide) / 2;
  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

  let compressed = canvas.toDataURL('image/jpeg', 0.72);
  if (compressed.length > 55000) {
    compressed = canvas.toDataURL('image/jpeg', 0.5);
  }
  if (compressed.length > 55000) {
    compressed = canvas.toDataURL('image/jpeg', 0.3);
  }
  if (compressed.length > 58000) {
    throw new Error('फोटो बहुत बड़ी है, कृपया कोई छोटी फोटो चुनें।');
  }
  return compressed;
}
