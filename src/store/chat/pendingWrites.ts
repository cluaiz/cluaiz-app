import { chatStorageManager } from '../../services/storage/ChatStorageManager';
import { useConnectionStore } from '../engine/useConnectionStore';
import type { ChatMessage } from './types';

/** Per chat, writes the Engine has not confirmed: messages whose save failed (with that attempt's content) and
 * deleted ids whose delete runs or failed. A retry redoes exactly these; nothing builds a whole chat from memory. */
interface ChatWrites {
    unsaved: Map<string, ChatMessage>;
    deleting: Map<string, 'running' | 'failed'>;
}

const writes = new Map<string, ChatWrites>();

function entry(sessionId: string): ChatWrites {
    let found = writes.get(sessionId);
    if (!found) writes.set(sessionId, found = { unsaved: new Map(), deleting: new Map() });
    return found;
}

const prune = (sessionId: string) => { const f = writes.get(sessionId); if (f && !f.unsaved.size && !f.deleting.size) writes.delete(sessionId); };

// Writes belong to the Engine they were sent to; after a connection change they are dropped, as the
// storage manager drops its queued writes (the chat ids name another Engine's chats, or none).
useConnectionStore.subscribe((next, previous) => {
    if (next.protocol !== previous.protocol || next.host !== previous.host || next.port !== previous.port) writes.clear();
});

/** A message's save went through. */
export function markSaved(sessionId: string, id: string): void {
    writes.get(sessionId)?.unsaved.delete(id);
    prune(sessionId);
}

/** The message's last save failed and no later save went through. */
export const isUnsaved = (sessionId: string, id: string) => Boolean(writes.get(sessionId)?.unsaved.has(id));

/** A message's save failed: a retry saves it again (its current content when it is still loaded). */
export function markUnsaved(sessionId: string, message: ChatMessage): void {
    if (writes.get(sessionId)?.deleting.has(message.id)) return;
    entry(sessionId).unsaved.set(message.id, message);
}

/** The user deleted these messages; until the Engine confirms, they are left out of loaded pages and requests. */
export function markDeleting(sessionId: string, ids: string[]): void {
    const found = entry(sessionId);
    for (const id of ids) { found.deleting.set(id, 'running'); found.unsaved.delete(id); }
}

/** The delete went through. */
export function markDeleted(sessionId: string, ids: string[]): void {
    const found = writes.get(sessionId);
    for (const id of ids) found?.deleting.delete(id);
    prune(sessionId);
}

/** The delete failed: a retry deletes them again. */
export function markDeleteFailed(sessionId: string, ids: string[]): void {
    const found = entry(sessionId);
    for (const id of ids) if (found.deleting.has(id)) found.deleting.set(id, 'failed');
}

/** Whether a failed write waits for a retry; the save banner stays while one does. */
export function hasFailedWrites(sessionId: string): boolean {
    const found = writes.get(sessionId);
    return Boolean(found && (found.unsaved.size || [...found.deleting.values()].includes('failed')));
}

/** `messages` without the ones the user deleted (running or failed deletes). Read at call time. */
export function withoutDeleted(sessionId: string, messages: ChatMessage[]): ChatMessage[] {
    const deleting = writes.get(sessionId)?.deleting;
    return deleting?.size ? messages.filter(message => !deleting.has(message.id)) : messages;
}

/** Drops a chat's remembered writes (the chat was deleted). */
export function forgetWrites(sessionId: string): void {
    writes.delete(sessionId);
}

/**
 * Redoes a chat's failed writes in the storage manager's write queue, after the writes already
 * queued have finished: saves each unsaved message (its loaded content if still loaded, else the
 * content of the failed attempt; the same id updates, never duplicates), in chat order, then
 * deletes the failed ids. Only writes that went through are forgotten. Throws the first failure.
 */
export async function retryWrites(sessionId: string, loaded: () => ChatMessage[]): Promise<void> {
    await chatStorageManager.settled();
    const found = writes.get(sessionId);
    if (!found) return;
    const current = loaded();
    // Loaded ones in chat order; ones no longer loaded (insertion order) first
    const ids = [...[...found.unsaved.keys()].filter(id => !current.some(m => m.id === id)),
        ...current.map(m => m.id).filter(id => found.unsaved.has(id))];
    for (const id of ids) {
        const message = current.find(m => m.id === id) ?? found.unsaved.get(id);
        if (!message || !found.unsaved.has(id)) continue;
        await chatStorageManager.appendMessage(sessionId, message);
        markSaved(sessionId, id);
    }
    const failed = [...found.deleting].filter(([, state]) => state === 'failed').map(([id]) => id);
    if (failed.length) {
        for (const id of failed) found.deleting.set(id, 'running');
        try {
            await chatStorageManager.deleteMessages(sessionId, failed);
        } catch (error) {
            markDeleteFailed(sessionId, failed);
            throw error;
        }
        markDeleted(sessionId, failed);
    }
}
