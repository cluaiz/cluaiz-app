import { IChatStorageDriver, SessionsIndex, SessionMetadata, withoutSession } from './types';
import { EngineChatStorageDriver } from './EngineChatStorageDriver';
import { ChatMessage } from '../../store/chat/useChatStore';
import { useConnectionStore } from '../../store/engine/useConnectionStore';

/**
 * Chat history lives only in the Engine event store, on
 * desktop and in the browser. There is no second copy in browser storage or the App's own data
 * folder: a silent local fallback hid failed Engine reads and writes, so the sidebar showed a
 * different, almost empty list (2026-11-28). An Engine failure is now returned to the caller.
 */
/** How many chats keep their older messages for requests at once. */
const OLDER_CHATS_KEPT = 8;

export class ChatStorageManager implements IChatStorageDriver {
    private driver: EngineChatStorageDriver;
    private writes: Promise<unknown> = Promise.resolve();
    private generation = 0;
    private deleted = new Set<string>();
    /** Per chat: the saved messages before a loaded page's first message (`anchor`), for requests. */
    private older = new Map<string, { anchor: string; prefix: ChatMessage[] }>();
    /** Counts clears of `older`; a read started before a clear does not store its result. */
    private olderClears = 0;

    private forgetOlder(sessionId?: string): void {
        ++this.olderClears;
        if (sessionId === undefined) this.older.clear(); else this.older.delete(sessionId);
    }
    /** Connection generation whose chat index was read successfully; -1 = not read yet. */
    private indexLoadedFor = -1;

    private writable(id: string): void {
        if (this.deleted.has(id)) throw new Error('Chat was deleted; stale save refused');
    }

    private ordered<T>(operation: () => Promise<T>): Promise<T> {
        const started = this.generation;
        const task = this.writes.then(() => {
            if (started !== this.generation) throw new Error('Engine connection changed before queued chat storage operation');
            return operation();
        });
        this.writes = task.catch(() => {});
        return task;
    }

    constructor() {
        useConnectionStore.subscribe((next, previous) => {
            if (next.protocol !== previous.protocol || next.host !== previous.host || next.port !== previous.port) {
                ++this.generation;
                this.deleted.clear();
                this.forgetOlder();
                this.driver = new EngineChatStorageDriver();
            }
        });
        this.driver = new EngineChatStorageDriver();
    }

    public getDriver(): IChatStorageDriver {
        return this.driver;
    }

    async loadSessionsIndex(): Promise<SessionsIndex | null> {
        await this.writes;
        const started = this.generation;
        const index = await this.driver.loadSessionsIndex();
        // A successful read (including "no index file yet") unlocks index saves for this connection.
        if (started === this.generation) this.indexLoadedFor = started;
        if (!index) return null;
        let current = index;
        for (const id of this.deleted) current = withoutSession(current, id);
        return current;
    }

    async saveSessionsIndex(index: SessionsIndex): Promise<void> {
        // Never write the chat list before it was read from this Engine: after a failed startup read
        // the App holds only the chats made since, and saving that list replaced the Engine's index
        // with one entry (2026-11-28). The chat folders survived; the list did not.
        const loadedFor = this.indexLoadedFor;
        if (loadedFor !== this.generation) {
            return Promise.reject(new Error('Chat list not read from the Engine yet; save refused so the saved list is not replaced'));
        }
        return this.ordered(() => {
            let current = index;
            for (const id of this.deleted) current = withoutSession(current, id);
            return this.driver.saveSessionsIndex(current);
        });
    }

    async loadSessionMetadata(sessionId: string): Promise<SessionMetadata | null> {
        await this.writes;
        return this.driver.loadSessionMetadata(sessionId);
    }

    async saveSessionMetadata(sessionId: string, meta: SessionMetadata): Promise<void> {
        return this.ordered(() => { this.writable(sessionId); return this.driver.saveSessionMetadata(sessionId, meta); });
    }

    /**
     * The saved messages before `anchor`, the first message of a chat's loaded page. `loaded` is how
     * many messages the chat holds in memory from the anchor on. `sessions.messages` counts its offset
     * from the newest message, so skipping all loaded messages but the anchor returns the older ones
     * and the anchor. The skip is 2 shorter because the turn being sent (the prompt and the empty
     * answer that is still streaming) may not be saved yet; if the anchor is still missing, everything is read. Kept
     * until a delete, a replacing save or a connection change (a read that started before one of
     * those does not store its result), for the 8 most recent chats; null when the anchor is not saved.
     */
    async olderMessages(sessionId: string, anchor: string, loaded: number): Promise<ChatMessage[] | null> {
        const cached = this.older.get(sessionId);
        if (cached?.anchor === anchor) return cached.prefix;
        const started = this.generation;
        const clears = this.olderClears;
        let saved = await this.loadSessionMessages(sessionId, undefined, Math.max(0, loaded - 3));
        let first = saved.findIndex(message => message.id === anchor);
        if (first < 0 && loaded > 3) {
            saved = await this.loadSessionMessages(sessionId);
            first = saved.findIndex(message => message.id === anchor);
        }
        if (first < 0) return null;
        const prefix = saved.slice(0, first);
        if (started === this.generation && clears === this.olderClears) {
            // Keep the most recent chats only; Map order is insertion order
            this.older.delete(sessionId);
            this.older.set(sessionId, { anchor, prefix });
            if (this.older.size > OLDER_CHATS_KEPT) this.older.delete(this.older.keys().next().value!);
        }
        return prefix;
    }

    /** Resolves when every write queued so far has finished (whether it succeeded or failed). */
    async settled(): Promise<void> {
        await this.writes;
    }

    async loadSessionMessages(sessionId: string, limit?: number, offset?: number): Promise<ChatMessage[]> {
        const started = this.generation;
        await this.writes;
        if (started !== this.generation) throw new Error('Engine connection changed before reading the session');
        const messages = await this.driver.loadSessionMessages(sessionId, limit, offset);
        if (started !== this.generation) throw new Error('Engine connection changed while reading the session');
        return messages;
    }

    async appendMessage(sessionId: string, message: ChatMessage): Promise<void> {
        return this.ordered(() => { this.writable(sessionId); return this.driver.appendMessage(sessionId, message); });
    }

    /**
     * Saves several messages in one queued step, so no other write lands between them. Each is taken from its
     * `pick` when its turn comes (its content at that moment; none: skipped). Every one is tried: a failure is
     * kept in `errors` and the next one goes on. A connection change during the step stops it with an error.
     */
    async appendLatest(sessionId: string, picks: (() => ChatMessage | undefined)[]): Promise<{ saved: boolean[]; errors: unknown[] }> {
        const started = this.generation;
        return this.ordered(async () => {
            this.writable(sessionId);
            const saved: boolean[] = [], errors: unknown[] = [];
            for (const pick of picks) {
                if (started !== this.generation) throw new Error('The Engine connection changed during the retry; retry again.');
                const message = pick();
                try {
                    if (message) await this.driver.appendMessage(sessionId, message);
                    saved.push(Boolean(message));
                } catch (error) { saved.push(false); errors.push(error); }
            }
            return { saved, errors };
        });
    }

    /** Counts Engine connection changes: a value read earlier differs once the connection changed. */
    connection(): number {
        return this.generation;
    }

    async loadSessionPage(sessionId: string, limit: number, offset = 0) {
        const started = this.generation;
        await this.writes;
        if (started !== this.generation) throw new Error('Engine connection changed before reading the session');
        const page = await this.driver.loadSessionPage(sessionId, limit, offset);
        if (started !== this.generation) throw new Error('Engine connection changed while reading the session');
        return page;
    }

    saveMessages(sessionId: string, messages: ChatMessage[]) {
        return this.ordered(() => { this.writable(sessionId); return this.driver.saveMessages(sessionId, messages); });
    }

    deleteMessage(sessionId: string, messageId: string) {
        this.forgetOlder(sessionId);
        return this.ordered(() => { this.writable(sessionId); return this.driver.deleteMessage(sessionId, messageId); });
    }

    deleteMessages(sessionId: string, messageIds: string[]) {
        this.forgetOlder(sessionId);
        return this.ordered(() => { this.writable(sessionId); return this.driver.deleteMessages(sessionId, messageIds); });
    }

    async saveAllMessages(sessionId: string, messages: ChatMessage[]): Promise<void> {
        this.forgetOlder(sessionId);
        return this.ordered(() => { this.writable(sessionId); return this.driver.saveAllMessages(sessionId, messages); });
    }

    async deleteSession(sessionId: string, assertCurrent = () => {}): Promise<void> {
        this.forgetOlder(sessionId);
        return this.ordered(async () => {
            assertCurrent();
            await this.driver.deleteSession(sessionId, assertCurrent);
            assertCurrent();
            this.deleted.add(sessionId);
        });
    }

    async saveAsset(sessionId: string, fileName: string, data: Uint8Array | Blob): Promise<string> {
        return this.ordered(() => { this.writable(sessionId); return this.driver.saveAsset(sessionId, fileName, data); });
    }

    async resolveAssetUrl(sessionId: string, relativePath: string): Promise<string> {
        return this.driver.resolveAssetUrl(sessionId, relativePath);
    }
}

export const chatStorageManager = new ChatStorageManager();
