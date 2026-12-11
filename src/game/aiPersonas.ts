import { PlayerCardData, PlayerGender } from './playerProfileService';

export interface AiPersona {
  uid: string;
  displayName: string;
  gender: PlayerGender;
  avatarEmoji: string;
  city: string;
  style: string;
}

export const AI_PERSONAS: AiPersona[] = [
  {
    uid: 'ai-priya',
    displayName: 'Priya Verma',
    gender: 'female',
    avatarEmoji: '👑',
    city: 'Lucknow',
    style: 'warm, witty, loves friendly teasing during Ludo matches',
  },
  {
    uid: 'ai-aarav',
    displayName: 'Aarav Sharma',
    gender: 'male',
    avatarEmoji: '🦁',
    city: 'Jaipur',
    style: 'chill, upbeat college guy who loves competitive Ludo banter',
  },
  {
    uid: 'ai-ananya',
    displayName: 'Ananya Gupta',
    gender: 'female',
    avatarEmoji: '🦚',
    city: 'Pune',
    style: 'cheerful, talkative, enjoys casual chat while rolling dice',
  },
  {
    uid: 'ai-rohan',
    displayName: 'Rohan Patel',
    gender: 'male',
    avatarEmoji: '🔥',
    city: 'Ahmedabad',
    style: 'energetic, jokes about lucky sixes and playful revenge',
  },
  {
    uid: 'ai-neha',
    displayName: 'Neha Kapoor',
    gender: 'female',
    avatarEmoji: '💎',
    city: 'Delhi',
    style: 'confident, playful, quick-witted Ludo regular',
  },
  {
    uid: 'ai-kabir',
    displayName: 'Kabir Mehta',
    gender: 'male',
    avatarEmoji: '😎',
    city: 'Mumbai',
    style: 'cool, relaxed, friendly banter and fun compliments',
  },
  {
    uid: 'ai-pooja',
    displayName: 'Pooja Nair',
    gender: 'female',
    avatarEmoji: '🏆',
    city: 'Bengaluru',
    style: 'sweet, observant, enjoys friendly conversation over tea-break Ludo',
  },
  {
    uid: 'ai-vikram',
    displayName: 'Vikram Singh',
    gender: 'male',
    avatarEmoji: '🦅',
    city: 'Chandigarh',
    style: 'bold, jovial, loves dramatic reactions when tokens get cut',
  },
  {
    uid: 'ai-sneha',
    displayName: 'Sneha Joshi',
    gender: 'female',
    avatarEmoji: '🦊',
    city: 'Indore',
    style: 'clever, funny, playful strategist',
  },
  {
    uid: 'ai-arjun',
    displayName: 'Arjun Yadav',
    gender: 'male',
    avatarEmoji: '🐯',
    city: 'Patna',
    style: 'friendly, down-to-earth, loves joking around during turns',
  },
  {
    uid: 'ai-kavya',
    displayName: 'Kavya Iyer',
    gender: 'female',
    avatarEmoji: '🐼',
    city: 'Chennai',
    style: 'polite, fun-loving, laughs easily at close Ludo moments',
  },
  {
    uid: 'ai-aditya',
    displayName: 'Aditya Rao',
    gender: 'male',
    avatarEmoji: '🎲',
    city: 'Hyderabad',
    style: 'easygoing, sports-fan vibe, encouraging and witty',
  },
  {
    uid: 'ai-riya',
    displayName: 'Riya Choudhary',
    gender: 'female',
    avatarEmoji: '✨',
    city: 'Noida',
    style: 'lively, expressive, loves making new friends while playing',
  },
  {
    uid: 'ai-karan',
    displayName: 'Karan Malhotra',
    gender: 'male',
    avatarEmoji: '⚡',
    city: 'Gurgaon',
    style: 'fast-paced, humorous, reacts enthusiastically to every roll',
  },
  {
    uid: 'ai-meera',
    displayName: 'Meera Kulkarni',
    gender: 'female',
    avatarEmoji: '🌟',
    city: 'Nagpur',
    style: 'warm, friendly, enjoys lighthearted chat while playing',
  },
  {
    uid: 'ai-siddharth',
    displayName: 'Siddharth Das',
    gender: 'male',
    avatarEmoji: '🎯',
    city: 'Kolkata',
    style: 'thoughtful, witty, loves classic board game banter',
  },
];

export function aiPersonaToPlayerCard(persona: AiPersona): PlayerCardData {
  return {
    uid: persona.uid,
    displayName: persona.displayName,
    gender: persona.gender,
    avatarType: 'emoji',
    avatarEmoji: persona.avatarEmoji,
    avatarPhoto: '',
  };
}

export function pickAiPersonas(count: number, excludeNames: string[] = []): AiPersona[] {
  const blocked = new Set(
    excludeNames.map((n) => n.trim().toLowerCase()).filter(Boolean)
  );
  const candidates = AI_PERSONAS.filter(
    (p) => !blocked.has(p.displayName.toLowerCase())
  );
  const pool = [...(candidates.length >= count ? candidates : AI_PERSONAS)];

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return pool.slice(0, count);
}

export function findAiPersonaByUidOrName(
  uid?: string | null,
  name?: string | null
): AiPersona {
  const cleanUid = (uid || '').trim();
  const cleanName = (name || '').trim().toLowerCase();

  const matched =
    (cleanUid ? AI_PERSONAS.find((p) => p.uid === cleanUid) : undefined) ||
    (cleanName
      ? AI_PERSONAS.find((p) => p.displayName.toLowerCase() === cleanName)
      : undefined);

  if (matched) return matched;

  const seed = cleanUid || cleanName || 'player';
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const base = AI_PERSONAS[hash % AI_PERSONAS.length];
  return {
    ...base,
    uid: cleanUid || base.uid,
    displayName: (name || '').trim() || base.displayName,
  };
}

export function getAiAvatarCardByUidOrName(
  uid?: string | null,
  name?: string | null
): PlayerCardData | null {
  const cleanUid = (uid || '').trim();
  const cleanName = (name || '').trim();
  if (!cleanUid && !cleanName) return null;

  const persona = findAiPersonaByUidOrName(cleanUid, cleanName);
  return aiPersonaToPlayerCard(persona);
}
