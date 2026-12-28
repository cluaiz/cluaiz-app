import { chatStorageManager } from '../../services/storage/ChatStorageManager';
import { dropTyped, dropTypedOf } from './typedMessages';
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

// Writes are kept across an Engine connection change: the same Engine often comes back on another address (another
// port, 0.0.0.0 -> 127.0.0.1). A retry on an Engine without the chat fails with its error and keeps them.

/** Saves and deletes still on their way, with their outcome handlers: a retry waits for them first. */
const inflight = new Map<string, Set<Promise<unknown>>>();

/** Registers a running write (its promise ends after the write's outcome was recorded). */
export function track<T>(sessionId: string, write: Promise<T>): Promise<T> {
    let set = inflight.get(sessionId);
    if (!set) inflight.set(sessionId, set = new Set());
    set.add(write);
    const done = () => { set!.delete(write); if (!set!.size && inflight.get(sessionId) === set) inflight.delete(sessionId); };
    write.then(done, done);
    return write;
}

/** The writes of this chat on their way are over, and what failed is remembered. */
export async function writesOver(sessionId: string): Promise<void> {
    await chatStorageManager.settled(sessionId);
    while (inflight.get(sessionId)?.size) await Promise.allSettled([...inflight.get(sessionId)!]);
}

/** A message's save went through. */
export function markSaved(sessionId: string, id: string): void {
    dropTyped(id);
    writes.get(sessionId)?.unsaved.delete(id);
    prune(sessionId);
}

/** The message's last save failed and no later save went through. */
export const isUnsaved = (sessionId: string, id: string) => Boolean(writes.get(sessionId)?.unsaved.has(id));

/** The messages whose save failed, as that save had them: a chat that was read again has them nowhere else. */
export const unsavedMessages = (sessionId: string): ChatMessage[] => [...writes.get(sessionId)?.unsaved.values() ?? []];

/** A message's save failed: a retry saves it again (its current content when it is still loaded). */
export function markUnsaved(sessionId: string, message: ChatMessage): void {
    if (writes.get(sessionId)?.deleting.has(message.id)) return;
    entry(sessionId).unsaved.set(message.id, message);
}

/** The user deleted these messages; until the Engine confirms, they are left out of loaded pages and requests. */
export function markDeleting(sessionId: string, ids: string[]): void {
    const found = entry(sessionId);
    for (const id of ids) { found.deleting.set(id, 'running'); found.unsaved.delete(id); dropTyped(id); }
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

/** Ids of the messages whose delete is running or failed, as a copy (a delete that finishes later still counts) */
export const deletingIds = (sessionId: string): Set<string> => new Set(writes.get(sessionId)?.deleting.keys() ?? []);

/** `messages` without the ones the user deleted (running or failed deletes). Read at call time. */
export function withoutDeleted(sessionId: string, messages: ChatMessage[]): ChatMessage[] {
    const deleting = writes.get(sessionId)?.deleting;
    return deleting?.size ? messages.filter(message => !deleting.has(message.id)) : messages;
}

/** Drops a chat's remembered writes (the chat was deleted). */
export function forgetWrites(sessionId: string): void {
    dropTypedOf(sessionId);
    writes.delete(sessionId);
}

const running = new Map<string, Promise<void>>();

/**
 * Redoes a chat's failed writes. A second call while one runs joins it. It waits for the writes on their
 * way, then in the storage manager's queue saves each unsaved message with its content when its step
 * runs (the loaded message, else the content of the failed attempt; the same id updates, a new id is
 * added at the end by the Engine), then deletes the failed ids. Every write is tried; only the ones
 * that went through are forgotten, and the first failure is thrown. A connection change during the
 * retry stops it with an error.
 */
export function retryWrites(sessionId: string, loaded: () => ChatMessage[]): Promise<void> {
    const now = running.get(sessionId);
    if (now) return now;
    const job = redo(sessionId, loaded).finally(() => running.delete(sessionId));
    running.set(sessionId, job);
    return job;
}

async function redo(sessionId: string, loaded: () => ChatMessage[]): Promise<void> {
    await writesOver(sessionId);
    const found = writes.get(sessionId);
    if (!found) return;
    const connection = chatStorageManager.connection();
    const errors: unknown[] = [];
    const attempt = async (write: () => Promise<void>) => {
        if (chatStorageManager.connection() !== connection) throw new Error('The Engine connection changed during the retry; retry again.');
        try { await write(); } catch (error) { errors.push(error); }
    };
    const current = loaded();
    // The order the writes are sent in: messages no longer loaded first, then the loaded ones in chat order
    const ids = [...[...found.unsaved.keys()].filter(id => !current.some(m => m.id === id)),
        ...current.map(m => m.id).filter(id => found.unsaved.has(id))];
    // One queued step: a message sent during the retry is saved after all of them, never between them
    if (ids.length) await attempt(async () => {
        const latest = (id: string) => () => found.unsaved.has(id) ? loaded().find(m => m.id === id) ?? found.unsaved.get(id) : undefined;
        const result = await chatStorageManager.appendLatest(sessionId, ids.map(latest));
        ids.forEach((id, at) => { if (result.saved[at]) markSaved(sessionId, id); });
        errors.push(...result.errors);
    });
    const failed = [...found.deleting].filter(([, state]) => state === 'failed').map(([id]) => id);
    if (failed.length) await attempt(async () => {
        for (const id of failed) found.deleting.set(id, 'running');
        try { await chatStorageManager.deleteMessages(sessionId, failed); } catch (error) { markDeleteFailed(sessionId, failed); throw error; }
        markDeleted(sessionId, failed);
    });
    if (errors.length) throw errors[0];
}
