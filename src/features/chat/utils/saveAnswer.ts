import { answerArtifacts, type ArtifactKind, type ChatArtifact } from '@cluaiz/ui/chat';
import { artifactsOfferedAtLast, findChatArtifacts, saveArtifact, savedArtifact, useArtifactItems } from '../../../store/library/useArtifactItems';
import type { ArtifactItem } from '../../../api/engine/artifacts/artifacts.api';
import { useArtifactStore, type OpenArtifact } from '../../../store/chat/useArtifactStore';
import { keepAnswers } from '../../../store/chat/answerEnd';
import { rowOf } from '../../../store/chat/temporaryRow';
import { useChatStore } from '../../../store/chat/useChatStore';

const EXTENSION: Record<ArtifactKind, string> = { page: 'html', drawing: 'svg', document: 'md' };
const bytes = (text: string) => new TextEncoder().encode(text).length;

/** The message a block stands in, by the place on its card. A spoken answer keeps its first row after it got its own id. */
export function messageAt(chatId: string, place: string): string | undefined {
    const row = place.slice(0, place.lastIndexOf(':'));
    return useChatStore.getState().sessions[chatId]?.messages.find(({ id }) => (rowOf(id) ?? id) === row)?.id;
}

/** The item a block of a message was saved as. With `chatId` only one of that chat: a message id of the Engine is its place in the chat. */
export const itemOf = (state: Parameters<typeof savedArtifact>[0], messageId: string | undefined, { kind, text }: Pick<ChatArtifact, 'kind' | 'text'>, chatId?: string | null): ArtifactItem | undefined =>
    messageId ? savedArtifact(state, messageId, EXTENSION[kind], bytes(text), chatId) : undefined;

/** The page, drawing or document that is open beside this chat while the user asks. */
const openBeside = (chatId: string): OpenArtifact | null => {
    const { open } = useArtifactStore.getState();
    return open?.chatId === chatId ? open : null;
};

/** Saves one block. `line` is its place in the message, so the same block has the same key in every window. */
export function saveBlock(chatId: string, messageId: string, line: number, { kind, title, text }: Pick<ChatArtifact, 'kind' | 'title' | 'text'>, id?: string): Promise<void> {
    return saveArtifact(`${rowOf(messageId) ?? messageId}:${line}`, {
        session_id: chatId, message_id: messageId, key: `${messageId}:${line}`, title, type: kind, extension: EXTENSION[kind], text, id,
    });
}

/**
 * Saves the pages, drawings and documents of an answer that has just ended. Only who sees an answer end calls this, never
 * who opens a chat. `asked`: what was open when the user asked; the first block of its kind becomes a version of it.
 */
export async function saveAnswer(chatId: string, messageId: string, asked?: OpenArtifact | null): Promise<void> {
    const chat = useChatStore.getState().sessions[chatId], answer = chat?.messages.find(message => message.id === messageId);
    if (!chat || chat.isIncognito || !answer?.text) return;
    const found = answerArtifacts(answer.text, answer.finishReason === 'stop');
    if (!found.length || !await artifactsOfferedAtLast()) return;
    let from: ArtifactItem | undefined;
    if (asked) {
        await findChatArtifacts(chatId);
        from = itemOf(useArtifactItems.getState(), messageAt(chatId, asked.id), asked.artifact, chatId);
    }
    const same = found.filter(({ kind }) => kind === asked?.artifact.kind), next = same.find(({ title }) => title === asked?.artifact.title) ?? same[0];
    // One after the other: two with one title are versions in the order of the answer
    for (const block of found) await saveBlock(chatId, messageId, block.line, block, block === next && from && !from.deleted ? from.id : undefined);
}

/** From now on every answer that ends is saved. */
export const startSavingAnswers = (): () => void => keepAnswers({ asked: openBeside, ended: saveAnswer });
