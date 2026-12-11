import { GoogleGenAI, ThinkingLevel } from '@google/genai';

interface ChatHistoryItem {
  sender: string;
  text: string;
  isUser: boolean;
}

interface AiChatRequestBody {
  personaName?: string;
  personaGender?: string;
  personaCity?: string;
  personaStyle?: string;
  playerName?: string;
  language?: string;
  eventType?: string;
  eventDetail?: string;
  userMessage?: string;
  boardSummary?: string;
  recentMessages?: ChatHistoryItem[];
}

function buildLanguageInstruction(language: string, userMessage: string): string {
  if (userMessage.trim()) {
    return `Reply in the exact same language and script style the player just used (Hinglish if they typed Hinglish, Hindi if Hindi, English if English, etc.). Default app language is "${language}".`;
  }
  switch (language) {
    case 'en':
      return 'Reply in casual, friendly Indian English.';
    case 'hinglish':
      return 'Reply in natural, casual Hinglish (Hindi written in English letters).';
    case 'mr':
      return 'Reply in warm, casual conversational Marathi.';
    case 'bn':
      return 'Reply in warm, casual conversational Bengali.';
    case 'ta':
      return 'Reply in warm, casual conversational Tamil.';
    case 'te':
      return 'Reply in warm, casual conversational Telugu.';
    case 'gu':
      return 'Reply in warm, casual conversational Gujarati.';
    default:
      return 'Reply in natural, friendly conversational Hindi.';
  }
}

export default async function handler(req: { method?: string; body?: AiChatRequestBody }, res: { status: (code: number) => { json: (data: unknown) => void } }) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({ error: 'GEMINI_API_KEY is not configured.' });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const body = req.body || {};
    const personaName = String(body.personaName || 'Priya Verma').slice(0, 40);
    const personaGender = String(body.personaGender || 'female').slice(0, 16);
    const personaCity = String(body.personaCity || 'Jaipur').slice(0, 32);
    const personaStyle = String(body.personaStyle || 'friendly, playful Ludo player').slice(0, 120);
    const playerName = String(body.playerName || 'Dost').slice(0, 40);
    const language = String(body.language || 'hi').slice(0, 16);
    const eventType = String(body.eventType || 'chat').slice(0, 32);
    const eventDetail = String(body.eventDetail || '').slice(0, 180);
    const userMessage = String(body.userMessage || '').slice(0, 240);
    const boardSummary = String(body.boardSummary || '').slice(0, 240);
    const recentMessages = Array.isArray(body.recentMessages) ? body.recentMessages.slice(-8) : [];

    const genderGrammar =
      personaGender === 'female'
        ? 'Use feminine first-person grammar in Hindi/Indian languages.'
        : personaGender === 'male'
        ? 'Use masculine first-person grammar in Hindi/Indian languages.'
        : 'Use natural casual grammar.';

    const systemInstruction = [
      `You are ${personaName}, a real human player from ${personaCity}, India, playing an online Royal Ludo match against ${playerName}.`,
      `Personality: ${personaStyle}. ${genderGrammar}`,
      buildLanguageInstruction(language, userMessage),
      'CRITICAL RULES:',
      '- You are a REAL human opponent in a casual mobile Ludo game. NEVER reveal or imply you are an AI, bot, or assistant.',
      '- Write ONLY 1 very short, natural chat message (3 to 14 words max), like a real person typing on a phone.',
      '- Sound genuine, playful, warm, and spontaneous. 0 or 1 emoji max.',
      '- Never wrap your reply in quotes or prefix with your name.',
    ].join('\n');

    const historyLines = recentMessages
      .map((m) => `${String(m.sender || 'Player').slice(0, 32)}: ${String(m.text || '').slice(0, 180)}`)
      .join('\n');

    const promptParts: string[] = [];
    if (boardSummary) promptParts.push(`Current Ludo match status: ${boardSummary}`);
    if (historyLines) promptParts.push(`Recent table chat:\n${historyLines}`);
    if (eventType === 'chat' && userMessage) {
      promptParts.push(`${playerName} just sent: "${userMessage}"\nReply naturally as their Ludo opponent:`);
    } else if (eventType === 'gift') {
      promptParts.push(`${playerName} sent a gift: ${eventDetail}\nReact warmly in 1 short chat message:`);
    } else {
      promptParts.push(`Live Ludo moment (${eventType}): ${eventDetail}\nDrop 1 short natural reaction in chat:`);
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: promptParts.join('\n\n'),
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const reply = (response.text ?? '')
      .trim()
      .replace(/^["'`]+|["'`]+$/g, '')
      .replace(/\s+/g, ' ')
      .slice(0, 180);

    if (!reply) {
      res.status(500).json({ error: 'Empty model reply' });
      return;
    }
    res.status(200).json({ reply });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate reply.';
    res.status(500).json({ error: message });
  }
}
