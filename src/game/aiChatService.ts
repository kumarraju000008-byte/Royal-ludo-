import { AiPersona } from './aiPersonas';
import { AppLanguage } from './i18n';
import { PlayerColor } from './ludoEngine';

export interface LocalTableMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderColor: PlayerColor | 'spectator';
  text: string;
  messageType: 'text' | 'gift';
  giftId: 'crown' | 'dice' | 'trophy' | 'flower' | 'tea' | 'clap' | 'none';
  createdAtMs: number;
  isAi?: boolean;
}

export type OpponentEventType =
  | 'chat'
  | 'gift'
  | 'match_start'
  | 'rolled_six'
  | 'captured_player'
  | 'got_captured'
  | 'reached_home'
  | 'match_end';

export interface RequestOpponentChatParams {
  persona: AiPersona;
  playerName: string;
  language: AppLanguage;
  eventType: OpponentEventType;
  eventDetail?: string;
  userMessage?: string;
  boardSummary?: string;
  recentMessages?: { sender: string; text: string; isUser: boolean }[];
}

export async function requestOpponentChatReply(
  params: RequestOpponentChatParams
): Promise<{ reply: string } | { error: string }> {
  try {
    const res = await fetch('/api/ai-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personaName: params.persona.displayName,
        personaGender: params.persona.gender,
        personaCity: params.persona.city,
        personaStyle: params.persona.style,
        playerName: params.playerName,
        language: params.language,
        eventType: params.eventType,
        eventDetail: params.eventDetail || '',
        userMessage: params.userMessage || '',
        boardSummary: params.boardSummary || '',
        recentMessages: params.recentMessages || [],
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      reply?: string;
      error?: string;
    };

    if (!res.ok || !data.reply) {
      return { error: data.error || `HTTP ${res.status}` };
    }

    return { reply: data.reply.trim() };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}
