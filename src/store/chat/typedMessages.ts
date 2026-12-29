import type { ChatSendExtra } from '@cluaiz/ui/chat';
import { chatStorageManager } from '../../services/storage/ChatStorageManager';
import { useProfileAccess } from '../../features/profile/ProfileAccessState';
import { useConnectionStore } from '../engine/useConnectionStore';
import { useUnsentMessages } from './useUnsentMessages';
import { CepError } from '../../api/client/cep';
import type { ChatMessage, ChatSession } from './types';

/**
 * Messages the user has sent and the Engine has not confirmed as saved, in the browser's storage. A new chat and its
 * first saves take the Engine a moment; an App that is closed or loaded again then lost the words, and an empty chat stayed.
 */
interface Typed {
    text: string; engine: string; user?: string; page: string;
    /** The chat it stands in; without one the Engine had not answered with a chat yet */
    chat?: Pick<ChatSession, 'id' | 'widget' | 'section' | 'extensionId' | 'createdAt' | 'updatedAt'>;
    message?: ChatMessage;
}

const PREFIX = 'cluaiz-typed:', page = crypto.randomUUID();
const storage = () => { try { return typeof localStorage === 'undefined' ? undefined : localStorage; } catch { return undefined; } };
const engineNow = () => { const { protocol, host, port } = useConnectionStore.getState(); return `${protocol}://${host}:${port}`; };
const userNow = () => useProfileAccess.getState().identity?.user.id;

let marked = false;
/** While this page lives it holds a lock with its name, so another window leaves its messages alone */
function markPage() {
    if (marked) return;
    marked = true;
    if (typeof navigator !== 'undefined') void navigator.locks?.request(PREFIX + page, () => new Promise(() => undefined)).catch(() => undefined);
}

function keep(id: string, typed: Pick<Typed, 'text' | 'chat' | 'message'>) {
    markPage();
    const whole: Typed = { ...typed, engine: engineNow(), user: userNow(), page };
    try { storage()?.setItem(PREFIX + id, JSON.stringify(whole)); }
    catch {
        // Too large with its files: the words alone
        const words = whole.message && { ...whole.message, attachments: undefined, parts: undefined };
        try { storage()?.setItem(PREFIX + id, JSON.stringify({ ...whole, message: words })); } catch { /* the storage is full: as before, only the Engine has it */ }
    }
}

export const dropTyped = (id: string) => { try { storage()?.removeItem(PREFIX + id); } catch { /* no storage */ } };

/** A message of a chat that is made only now. Returns what ends this: the message is in its chat, or back in its box. */
export function keepBeforeChat(text: string): () => void {
    const id = crypto.randomUUID();
    if (text.trim()) keep(id, { text });
    return () => dropTyped(id);
}

/** Until its save is confirmed (`markSaved`) or it is deleted */
export const keepUntilSaved = ({ id, widget, section, extensionId, createdAt, updatedAt }: ChatSession, message: ChatMessage) =>
    keep(message.id, { text: message.text, message, chat: { id, widget, section, extensionId, createdAt, updatedAt } });

function read(): [string, Typed][] {
    const from = storage(), found: [string, Typed][] = [];
    for (let at = 0; from && at < from.length; at++) {
        const key = from.key(at);
        if (!key?.startsWith(PREFIX)) continue;
        try { found.push([key.slice(PREFIX.length), JSON.parse(from.getItem(key) ?? '')]); } catch { /* not ours */ }
    }
    return found;
}

export function dropTypedOf(sessionId: string) { for (const [id, typed] of read()) if (typed.chat?.id === sessionId) dropTyped(id); }

async function save({ chat, message }: Required<Pick<Typed, 'chat' | 'message'>>) {
    const header = await chatStorageManager.loadSessionMetadata(chat.id);
    // Deleted since
    if (!header) return;
    if ((['widget', 'section', 'extensionId'] as const).some(mark => chat[mark] && !header[mark])) await chatStorageManager.saveSessionMetadata(chat.id, { ...chat, title: '' });
    const last = (await chatStorageManager.loadSessionMessages(chat.id)).filter(row => row.sender === 'user' || row.id === message.id);
    // The request had arrived: the Engine wrote the question into its own log
    const newest = last[last.length - 1]; // Not .at(): the SDK build, which reads this file too, is ES2020
    const logged = newest?.id.startsWith('engine-message:') && newest.text.includes(message.text.trim());
    if (!logged && !last.some(row => row.id === message.id)) await chatStorageManager.appendMessage(chat.id, message);
}

/** At the start, before the list of chats is read: what a page that is gone could not save goes into its chat, or into the next message box. Returns the last words by chat, for its row in the list. */
export async function restoreTyped(): Promise<Map<string, string>> {
    const words = new Map<string, string>();
    const all = read().filter(([, typed]) => typed.engine === engineNow() && typed.page !== page);
    if (!all.length) return words;
    const held = new Set((typeof navigator !== 'undefined' ? await navigator.locks?.query() : undefined)?.held?.map(lock => lock.name));
    const mine = all.filter(([, typed]) => !held.has(PREFIX + typed.page)).sort((one, two) => (one[1].message?.date ?? 0) - (two[1].message?.date ?? 0));
    for (const [id, { chat, message }] of mine) if (chat && message) {
        try { await save({ chat, message }); words.set(chat.id, message.text); dropTyped(id); }
        // One chat may be refused; an Engine that is not there refuses all, and the next start tries again
        catch (error) { if (!(error instanceof CepError)) break; }
    }
    const boxes = mine.filter(([, typed]) => !typed.chat);
    // Only for the person who wrote it. The list of chats does not wait for this
    const give = () => {
        for (const box of [...boxes]) if (box[1].user === userNow()) {
            boxes.splice(boxes.indexOf(box), 1);
            useUnsentMessages.getState().add({ text: box[1].text, extra: { attachments: [], skills: [], files: [] } satisfies ChatSendExtra });
            dropTyped(box[0]);
        }
    };
    give();
    if (boxes.length) { const stop = useProfileAccess.subscribe(() => { give(); if (!boxes.length) stop(); }); }
    return words;
}
