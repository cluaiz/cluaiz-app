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
export class ChatStorageManager implements IChatStorageDriver {
    private driver: EngineChatStorageDriver;
    private writes: Promise<unknown> = Promise.resolve();
    private generation = 0;
    private deleted = new Set<string>();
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

    async loadSessionMessages(sessionId: string, limit?: number, offset?: number): Promise<ChatMessage[]> {
        await this.writes;
        return this.driver.loadSessionMessages(sessionId, limit, offset);
    }

    async appendMessage(sessionId: string, message: ChatMessage): Promise<void> {
        return this.ordered(() => { this.writable(sessionId); return this.driver.appendMessage(sessionId, message); });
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
        return this.ordered(() => { this.writable(sessionId); return this.driver.deleteMessage(sessionId, messageId); });
    }

    deleteMessages(sessionId: string, messageIds: string[]) {
        return this.ordered(() => { this.writable(sessionId); return this.driver.deleteMessages(sessionId, messageIds); });
    }

    async saveAllMessages(sessionId: string, messages: ChatMessage[]): Promise<void> {
        return this.ordered(() => { this.writable(sessionId); return this.driver.saveAllMessages(sessionId, messages); });
    }

    async deleteSession(sessionId: string, assertCurrent = () => {}): Promise<void> {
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
