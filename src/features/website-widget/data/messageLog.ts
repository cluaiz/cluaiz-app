import type { ChatMessage, MessagePage } from './chatRecords.ts';
import { NotSupported } from './source.ts';

/** A message of ours that the server has not confirmed yet */
export interface Outgoing { id: string; text: string; note: boolean; at: number; state: 'sending' | 'sent' | 'failed'; reason?: string }

export interface LogState {
    phase: 'loading' | 'ready' | 'error' | 'unsupported';
    error?: Error;
    messages: readonly ChatMessage[];
    outgoing: readonly Outgoing[];
    /** There are older messages that were not read yet */
    more: boolean;
    loadingOlder: boolean;
    olderError?: Error;
}

export interface LogOptions {
    read: (page: { before?: string; after?: string; limit: number }, signal: AbortSignal) => Promise<MessagePage>;
    /** `id` stays the same for a second try, so nothing is sent twice */
    send: (message: Pick<Outgoing, 'id' | 'text' | 'note'>) => Promise<unknown>;
    limit?: number;
    now?: () => number;
}

const asError = (error: unknown): Error => error instanceof Error ? error : new Error(String(error));
let made = 0;

/** The messages of one open chat: the newest first page, older ones on demand, news behind them, and our own while they are on their way. */
export class MessageLog {
    private now: LogState = { phase: 'loading', messages: [], outgoing: [], more: false, loadingOlder: false };
    private older: string | null = null;
    private newest: string | null = null;
    private stopped = new AbortController();
    private updating: Promise<void> | undefined;
    private again = false;
    private listeners = new Set<() => void>();
    private readonly options: LogOptions;
    private readonly limit: number;

    constructor(options: LogOptions) { this.options = options; this.limit = options.limit ?? 100; }

    subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
    state = (): LogState => this.now;
    private show(next: Partial<LogState>): void { this.now = { ...this.now, ...next }; for (const listener of [...this.listeners]) listener(); }

    async start(): Promise<void> {
        this.stop();
        const { signal } = this.stopped = new AbortController();
        this.show({ phase: 'loading', error: undefined });
        try {
            const page = await this.options.read({ limit: this.limit }, signal);
            if (signal.aborted) return;
            this.older = page.older_cursor;
            this.newest = page.newer_cursor;
            this.show({ phase: 'ready', messages: page.messages, more: page.older_cursor !== null });
        } catch (error) {
            if (!signal.aborted) this.show({ phase: error instanceof NotSupported ? 'unsupported' : 'error', error: asError(error) });
        }
    }

    async loadOlder(): Promise<void> {
        if (this.now.phase !== 'ready' || this.now.loadingOlder || this.older === null) return;
        const { signal } = this.stopped;
        this.show({ loadingOlder: true, olderError: undefined });
        try {
            const page = await this.options.read({ before: this.older, limit: this.limit }, signal);
            if (signal.aborted) return;
            this.older = page.older_cursor;
            this.show({ messages: this.join(page.messages, this.now.messages), more: page.older_cursor !== null, loadingOlder: false });
        } catch (error) {
            if (!signal.aborted) this.show({ loadingOlder: false, olderError: asError(error) });
        }
    }

    /** News came: reads what is behind the last message. A call during another one runs once more after it. */
    loadNewer(): Promise<void> {
        if (this.updating) { this.again = true; return this.updating; }
        const run = this.readNewer().finally(() => {
            this.updating = undefined;
            if (this.again) { this.again = false; return this.loadNewer(); }
        });
        return this.updating = run;
    }

    private async readNewer(): Promise<void> {
        if (this.now.phase !== 'ready') return;
        const { signal } = this.stopped, done = new Set(this.now.outgoing.filter(one => one.state === 'sent').map(one => one.id));
        try {
            // Without a place to go on from, the last page is read again and joined by the ids
            for (let more = true; more;) {
                const page = await this.options.read({ ...(this.newest !== null && { after: this.newest }), limit: this.limit }, signal);
                if (signal.aborted) return;
                more = this.newest !== null && page.messages.length === this.limit && page.newer_cursor !== this.newest;
                this.newest = page.newer_cursor ?? this.newest;
                this.show({ messages: this.join(this.now.messages, page.messages), outgoing: more ? this.now.outgoing : this.now.outgoing.filter(one => !done.has(one.id)) });
            }
        } catch { /* The messages stay; the next news reads again */ }
    }

    /** Joins two parts by id; the newer copy of a message, such as one that was read now, takes the place of the old one */
    private join(first: readonly ChatMessage[], second: readonly ChatMessage[]): ChatMessage[] {
        const newer = new Map(second.map(message => [message.id, message])), kept = new Set(first.map(message => message.id));
        return [...first.map(message => newer.get(message.id) ?? message), ...second.filter(message => !kept.has(message.id))];
    }

    send(text: string, note: boolean): Promise<void> {
        const message: Outgoing = { id: `own-${Date.now().toString(36)}-${++made}-${Math.random().toString(36).slice(2, 8)}`, text, note, at: this.options.now?.() ?? Date.now(), state: 'sending' };
        this.show({ outgoing: [...this.now.outgoing, message] });
        return this.push(message);
    }
    retry(id: string): Promise<void> {
        const message = this.now.outgoing.find(one => one.id === id && one.state === 'failed');
        return message ? this.push(message) : Promise.resolve();
    }

    private async push(message: Outgoing): Promise<void> {
        const mark = (state: Outgoing['state'], reason?: string) => this.show({ outgoing: this.now.outgoing.map(one => (one.id === message.id ? { ...one, state, reason } : one)) });
        mark('sending');
        try { await this.options.send(message); } catch (error) { mark('failed', asError(error).message); return; }
        mark('sent');
        // A reading that began before this was sent does not have it
        if (this.updating) await this.updating;
        await this.loadNewer();
    }

    stop(): void { this.stopped.abort(); }
}
