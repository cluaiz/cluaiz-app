import type { OpenArtifact } from './useArtifactStore';

/** Who keeps what an answer holds. The chat that asks does not know it, so sending needs nothing of the pages and the Library. */
export interface AnswerKeeper {
    /** What was open beside the chat when the user asked */
    asked: (chatId: string) => OpenArtifact | null;
    ended: (chatId: string, messageId: string, asked: OpenArtifact | null) => Promise<void>;
}

let keeper: AnswerKeeper | null = null;

/** The App sets it once at its start. Gives back what ends it. */
export function keepAnswers(next: AnswerKeeper): () => void {
    keeper = next;
    return () => { if (keeper === next) keeper = null; };
}

export const openWhileAsking = (chatId: string): OpenArtifact | null => keeper?.asked(chatId) ?? null;

/** Who sees an answer end tells it here, never who opens a chat. A failure does not touch the answer. */
export function answerEnded(chatId: string, messageId: string, asked: OpenArtifact | null = null): void {
    void keeper?.ended(chatId, messageId, asked).catch(error => console.warn('[Chat] What the answer holds was not saved:', error));
}
