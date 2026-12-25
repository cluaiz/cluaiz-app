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
/** A whole chat is read by its first save and by a request. A long one on a busy computer can need more than the 10 s of other requests; the other saves wait behind the first one, so it has an end. */
const WHOLE_READ_MS = 30_000;

/** What is known of a chat until its first save has gone through. */
interface FirstSave {
    rows: (known: ChatMessage[]) => ChatMessage[];
    /** Every message of the chat that was read or sent, also those that are not in memory. */
    known: ChatMessage[];
    asked: { at: number; content: unknown }[];
    /** What the user deleted: a history that was read before the delete does not bring it back. */
    gone: Set<string>;
}

/** Both lists, each message once. */
const joined = (one: ChatMessage[], two: ChatMessage[]) => {
    const ids = new Set(one.map(item => item.id));
    return [...one, ...two.filter(item => !ids.has(item.id))];
};

export class ChatStorageManager implements IChatStorageDriver {
    private driver: EngineChatStorageDriver;
    private writes: Promise<unknown> = Promise.resolve();
    /** The newest queued write of each chat. A read of a chat waits for this one only: a slow write of another chat changes nothing in it. */
    private chatWrites = new Map<string, Promise<unknown>>();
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
    /** Chats whose view may still be the Engine's own log, because the App has saved no message of them yet. */
    private first = new Map<string, FirstSave>();

    /** Connection generation whose chat index was read successfully; -1 = not read yet. */
    private indexLoadedFor = -1;

    private writable(id: string): void {
        if (this.deleted.has(id)) throw new Error('Chat was deleted; stale save refused');
    }

    /** All writes run one after another. `sessionId`: the chat whose messages this one can change. */
    private ordered<T>(operation: () => Promise<T>, sessionId?: string): Promise<T> {
        const started = this.generation;
        const task = this.writes.then(() => {
            if (started !== this.generation) throw new Error('Engine connection changed before queued chat storage operation');
            return operation();
        });
        const over = this.writes = task.catch(() => {});
        if (sessionId !== undefined) {
            this.chatWrites.set(sessionId, over);
            void over.then(() => { if (this.chatWrites.get(sessionId) === over) this.chatWrites.delete(sessionId); });
        }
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

    /**
     * The App has saved no message of this chat yet, as far as it knows: it is new, or only a call wrote in it. The Engine
     * writes each question into its own log when the request arrives, and the first save of the App takes over what
     * stands there, so the question could be in the chat twice. Until one save has gone through, `append` looks for such
     * copies. `rows`: the messages of a chat as the App would save them, from the known ones and those in memory.
     */
    begins(sessionId: string, rows: (known: ChatMessage[]) => ChatMessage[]): void {
        this.first.set(sessionId, { rows, known: [], asked: [], gone: new Set() });
    }

    /** The first save of this chat has not gone through yet. */
    isFresh(sessionId: string): boolean {
        return this.first.has(sessionId);
    }

    /**
     * A request goes out now: from here on the log may hold a copy of its question. `history`: the whole chat, also what
     * is not in memory. `at` and `content`: the place of the question in the request, and what is sent there.
     */
    asks(sessionId: string, history: ChatMessage[], at: number, content: unknown): void {
        const first = this.first.get(sessionId);
        if (!first) return;
        first.known = joined(first.known, history).filter(item => !first.gone.has(item.id));
        first.asked.push({ at, content });
    }

    /** The whole chat, when a request went out and the first save has not gone through: the log has moved since, so it is not read again. */
    knownMessages(sessionId: string): ChatMessage[] | undefined {
        const first = this.first.get(sessionId);
        return first?.asked.length ? first.known : undefined;
    }

    /** The same chat as its rows: as the first save would write it. */
    knownRows(sessionId: string): ChatMessage[] | undefined {
        const first = this.first.get(sessionId);
        return first?.asked.length ? first.rows(first.known) : undefined;
    }

    /**
     * The rows to put in the place of the saved ones, or nothing when no copy is there. A request writes its messages at
     * the first positions of the log and takes back the ones behind them, so when its question stands at its place, the
     * rows up to the answer behind it are its own. Only those that the App does not know are left out, and every row
     * that the App knows is in the list: a row of the chat is never missing from it.
     */
    private withoutCopies(saved: ChatMessage[], first: FirstSave, own: ChatMessage[]): ChatMessage[] | undefined {
        const known = new Map(own.map(item => [item.id, item]));
        const place = (item: ChatMessage) => item.id.startsWith('engine-message:') ? Number(item.id.slice('engine-message:'.length)) : Infinity;
        const isQuestion = (item: ChatMessage, content: unknown) => item.sender === 'user' && (Array.isArray(content)
            ? content.every(part => part?.type !== 'text' || item.text.includes(String(part.text).trim())) : item.text.trim() === String(content).trim());
        const request = [...first.asked].reverse().find(({ at, content }) => saved.some(item => place(item) === at && isQuestion(item, content)));
        if (!request) return undefined;
        // A later row under the id of a known one is other text: it gets an id of its own
        const others = saved.filter(item => place(item) > request.at + 1 && (!known.has(item.id) || place(item) < Infinity && known.get(item.id)!.text !== item.text))
            .map(item => known.has(item.id) ? { ...item, id: crypto.randomUUID() } : item);
        return [...others, ...own];
    }

    /** One step of the queue. */
    private async append(sessionId: string, message: ChatMessage, leaving = false): Promise<void> {
        const first = this.first.get(sessionId);
        if (!first) return this.driver.appendMessage(sessionId, message, leaving);
        const rows = () => { const own = first.rows(first.known); return own.some(item => item.id === message.id) ? own : [...own, message]; };
        // A page that closes has no time to read. The known rows are the whole chat once a request went out
        if (leaving) await (first.asked.length ? this.driver.saveAllMessages(sessionId, rows(), true) : this.driver.appendMessage(sessionId, message, true));
        else {
            const saved = await this.wholeChat(sessionId).catch(error => {
                // A request went out: its question may stand there already, and only the read tells
                if (first.asked.length) throw error;
            });
            // Before a request every saved row belongs to the chat. A request takes the ones back that it does not send
            if (saved && !first.asked.length) first.known = saved;
            if (!saved || !await this.replaceCopies(sessionId, first, saved, rows())) {
                // Not read and nothing asked: no copy is there, so the message is saved without a look at the others. Else nothing to leave out, so nothing is replaced. All rows that are not saved go in one step, so they stand in their order
                const ids = new Set(saved?.map(item => item.id));
                const unsaved = !saved ? [message] : rows().filter(item => item.id === message.id || !ids.has(item.id) && !item.id.startsWith('engine-message:'));
                await (unsaved.length > 1 ? this.driver.saveMessages(sessionId, unsaved) : this.driver.appendMessage(sessionId, message));
                // The request can have come before this save, which then took its copies over
                if (first.asked.length) await this.replaceCopies(sessionId, first, await this.wholeChat(sessionId), rows());
            }
        }
        this.first.delete(sessionId);
    }

    private wholeChat(sessionId: string): Promise<ChatMessage[]> {
        return this.driver.loadSessionMessages(sessionId, undefined, undefined, WHOLE_READ_MS);
    }

    /** Puts the App's rows in the place of the saved ones when a copy is among them. False: there is none. */
    private async replaceCopies(sessionId: string, first: FirstSave, saved: ChatMessage[], own: ChatMessage[]): Promise<boolean> {
        const wanted = this.withoutCopies(saved, first, own);
        if (wanted) await this.driver.saveAllMessages(sessionId, wanted);
        return Boolean(wanted);
    }

    /** Resolves when every write queued so far, or every one of this chat, has finished (whether it succeeded or failed). */
    async settled(sessionId?: string): Promise<void> {
        await (sessionId === undefined ? this.writes : this.chatWrites.get(sessionId));
    }

    async loadSessionMessages(sessionId: string, limit?: number, offset?: number): Promise<ChatMessage[]> {
        const started = this.generation;
        await this.settled(sessionId);
        if (started !== this.generation) throw new Error('Engine connection changed before reading the session');
        const messages = await this.driver.loadSessionMessages(sessionId, limit, offset, limit === undefined ? WHOLE_READ_MS : undefined);
        if (started !== this.generation) throw new Error('Engine connection changed while reading the session');
        return messages;
    }

    async appendMessage(sessionId: string, message: ChatMessage): Promise<void> {
        return this.ordered(() => { this.writable(sessionId); return this.append(sessionId, message); }, sessionId);
    }

    /** While the page closes: sent at once and not behind the queue, whose next step would never run. */
    async appendLeaving(sessionId: string, message: ChatMessage): Promise<void> {
        this.writable(sessionId);
        await this.append(sessionId, message, true);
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
                    if (message) await this.append(sessionId, message);
                    saved.push(Boolean(message));
                } catch (error) { saved.push(false); errors.push(error); }
            }
            return { saved, errors };
        }, sessionId);
    }

    /** Counts Engine connection changes: a value read earlier differs once the connection changed. */
    connection(): number {
        return this.generation;
    }

    async loadSessionPage(sessionId: string, limit: number, offset = 0) {
        const started = this.generation;
        await this.settled(sessionId);
        if (started !== this.generation) throw new Error('Engine connection changed before reading the session');
        const page = await this.driver.loadSessionPage(sessionId, limit, offset);
        if (started !== this.generation) throw new Error('Engine connection changed while reading the session');
        return page;
    }

    saveMessages(sessionId: string, messages: ChatMessage[]) {
        return this.ordered(() => { this.writable(sessionId); return this.driver.saveMessages(sessionId, messages); }, sessionId);
    }

    deleteMessage(sessionId: string, messageId: string) {
        this.forgetOlder(sessionId);
        return this.ordered(() => { this.writable(sessionId); return this.driver.deleteMessage(sessionId, messageId); }, sessionId);
    }

    deleteMessages(sessionId: string, messageIds: string[]) {
        this.forgetOlder(sessionId);
        const first = this.first.get(sessionId), kept = (rows: ChatMessage[]) => rows.filter(item => !messageIds.includes(item.id));
        if (first) { first.known = kept(first.known); messageIds.forEach(id => first.gone.add(id)); }
        return this.ordered(async () => {
            this.writable(sessionId);
            // The ids of the log have moved with the request: the row is found by what the App knows
            if (!first?.asked.length || !this.first.has(sessionId) || !await this.replaceCopies(sessionId, first, await this.wholeChat(sessionId), kept(first.rows(first.known)))) return this.driver.deleteMessages(sessionId, messageIds);
            this.first.delete(sessionId);
        }, sessionId);
    }

    async saveAllMessages(sessionId: string, messages: ChatMessage[]): Promise<void> {
        this.forgetOlder(sessionId);
        return this.ordered(() => { this.writable(sessionId); return this.driver.saveAllMessages(sessionId, messages); }, sessionId);
    }

    async deleteSession(sessionId: string, assertCurrent = () => {}): Promise<void> {
        this.forgetOlder(sessionId);
        return this.ordered(async () => {
            assertCurrent();
            await this.driver.deleteSession(sessionId, assertCurrent);
            assertCurrent();
            this.deleted.add(sessionId);
            this.first.delete(sessionId);
        }, sessionId);
    }

    async saveAsset(sessionId: string, fileName: string, data: Uint8Array | Blob): Promise<string> {
        return this.ordered(() => { this.writable(sessionId); return this.driver.saveAsset(sessionId, fileName, data); });
    }

    async resolveAssetUrl(sessionId: string, relativePath: string): Promise<string> {
        return this.driver.resolveAssetUrl(sessionId, relativePath);
    }
}

export const chatStorageManager = new ChatStorageManager();
