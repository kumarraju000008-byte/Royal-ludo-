import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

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

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildLanguageInstruction(language: string, userMessage: string): string {
  if (userMessage.trim()) {
    return `Reply in the exact same language and script style the player just used (if they wrote in Hinglish/Roman Hindi, reply in casual Hinglish; if Devanagari Hindi, reply in natural conversational Hindi; if English, reply in casual Indian English; if Marathi/Bengali/Tamil/Telugu/Gujarati, reply in that language). Default app language is "${language}".`;
  }
  switch (language) {
    case 'en':
      return 'Reply in casual, friendly Indian English.';
    case 'hinglish':
      return 'Reply in natural, casual Hinglish (Hindi written in English letters, like WhatsApp chat among Indian friends).';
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
      return 'Reply in natural, friendly conversational Hindi (or light Hinglish feel that Indian Ludo players actually use in chat).';
  }
}

async function generateOpponentReply(body: AiChatRequestBody): Promise<string> {
  const ai = getGeminiClient();

  const personaName = String(body.personaName || 'Priya Verma').slice(0, 40);
  const personaGender = String(body.personaGender || 'female').slice(0, 16);
  const personaCity = String(body.personaCity || 'Jaipur').slice(0, 32);
  const personaStyle = String(
    body.personaStyle || 'friendly, playful, competitive Ludo fan'
  ).slice(0, 120);
  const playerName = String(body.playerName || 'Dost').slice(0, 40);
  const language = String(body.language || 'hi').slice(0, 16);
  const eventType = String(body.eventType || 'chat').slice(0, 32);
  const eventDetail = String(body.eventDetail || '').slice(0, 180);
  const userMessage = String(body.userMessage || '').slice(0, 240);
  const boardSummary = String(body.boardSummary || '').slice(0, 240);
  const recentMessages = Array.isArray(body.recentMessages)
    ? body.recentMessages.slice(-8)
    : [];

  const genderGrammar =
    personaGender === 'female'
      ? 'Use feminine first-person grammar in Hindi/Indian languages (e.g. "main khel rahi hoon", "main jeetungi").'
      : personaGender === 'male'
      ? 'Use masculine first-person grammar in Hindi/Indian languages (e.g. "main khel raha hoon", "main jeetunga").'
      : 'Use natural casual grammar.';

  const systemInstruction = [
    `You are ${personaName}, a real human player from ${personaCity}, India, playing an online Royal Ludo match against ${playerName}.`,
    `Personality: ${personaStyle}. ${genderGrammar}`,
    buildLanguageInstruction(language, userMessage),
    'CRITICAL RULES:',
    '- You are a REAL human opponent in a casual mobile Ludo game. NEVER say or imply you are an AI, bot, assistant, or computer program.',
    '- Write ONLY 1 very short, natural chat message (3 to 14 words max), just like a real person typing quickly on a phone during a Ludo match.',
    '- Sound genuine, playful, warm, and spontaneous. Occasional light emoji (0 or 1 emoji) is great, never spam emojis.',
    '- Never use quotes around your message, never prefix with your name, and never write formal assistant phrases like "How can I help you?".',
    '- If the player asks where you are from, what you do, or makes small talk, answer casually in character and keep the fun Ludo vibe going.',
    '- Keep everything respectful, family-friendly, and lighthearted.',
  ].join('\n');

  const historyLines = recentMessages
    .map((m) => `${String(m.sender || 'Player').slice(0, 32)}: ${String(m.text || '').slice(0, 180)}`)
    .join('\n');

  const promptParts: string[] = [];
  if (boardSummary) {
    promptParts.push(`Current Ludo match status: ${boardSummary}`);
  }
  if (historyLines) {
    promptParts.push(`Recent table chat:\n${historyLines}`);
  }
  if (eventType === 'chat' && userMessage) {
    promptParts.push(`${playerName} just sent you this chat message: "${userMessage}"`);
    promptParts.push('Reply naturally as their Ludo opponent:');
  } else if (eventType === 'gift') {
    promptParts.push(`${playerName} just sent you a fun in-game gift: ${eventDetail}`);
    promptParts.push('React warmly and playfully in 1 short chat message:');
  } else {
    promptParts.push(`Live Ludo moment (${eventType}): ${eventDetail}`);
    promptParts.push('Drop 1 short, natural human reaction in table chat:');
  }

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: promptParts.join('\n\n'),
    config: {
      systemInstruction,
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.LOW,
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Model returned an empty reply.');
  }

  return rawText
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(new RegExp(`^${personaName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:\\s*`, 'i'), '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/ai-chat', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as AiChatRequestBody;
      const reply = await generateOpponentReply(body);
      res.status(200).json({ reply });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to generate chat reply.';
      console.error('[api/ai-chat] Error:', message);
      const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Royal Ludo server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
