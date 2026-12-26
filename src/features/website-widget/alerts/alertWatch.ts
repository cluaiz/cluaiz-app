import type { ChatRow } from '../data/chatRecords.ts';
import type { Lead } from '../data/leadRecords.ts';
import { NotSupported, type WidgetEvent, type WidgetSource } from '../data/source.ts';
import { visitorName } from '../data/visitorName.ts';
import { isQuiet, type AlertKind, type AlertSettings } from './alertSettings.ts';

/** Where a click on an alert leads */
export type AlertPlace = { to: 'chat'; id: string } | { to: 'lead'; id: string } | /** Of several, the one who waits longest */ { to: 'waiting'; first: string } | { to: 'inbox' } | { to: 'leads'; view: 'new_today' | 'follow_up_due' };
export interface Alert { kind: AlertKind; title: string; text?: string; place: AlertPlace }

export interface AlertHost {
    source: Pick<WidgetSource, 'events' | 'chat' | 'chats' | 'lead' | 'leads'>;
    me: string;
    /** Null: this person wants none on this computer */
    settings(): AlertSettings | null;
    now(): Date;
    /** The Inbox is open and in front, so a message of an own chat is seen anyway */
    inboxInSight(): boolean;
    /** One sound for all of them */
    show(alerts: Alert[], settings: AlertSettings): void;
    /** Nobody waits any more: the alert that says so goes */
    nobodyWaits(): void;
    /** The follow-ups that were told today, so a restart does not tell them again */
    told: { read(): { day: string; ids: string[] } | null; write(told: { day: string; ids: string[] }): void };
    /** For tests */
    wait?(ms: number, signal: AbortSignal): Promise<void>;
}

const MINUTE = 60_000, FOLLOW_UPS_EVERY = 15 * MINUTE, LONGEST_PAUSE = 60_000;
const DONE = new Set(['converted', 'lost']);
export const dayText = (at: Date): string => [at.getFullYear(), at.getMonth() + 1, at.getDate()].map(part => String(part).padStart(2, '0')).join('-');
const pause = (ms: number, signal: AbortSignal) => new Promise<void>(done => {
    const timer = setTimeout(done, ms);
    signal.addEventListener('abort', () => { clearTimeout(timer); done(); }, { once: true });
});

const ofChat = (row: ChatRow) => visitorName({ visitor_id: row.visitor_id, name: row.visitor_name, phone: row.visitor_phone, email: row.visitor_email }).text;
const short = (text: string | undefined) => { const plain = text?.replace(/\s+/g, ' ').trim(); return plain ? (plain.length > 120 ? `${plain.slice(0, 119)}…` : plain) : undefined; };
/** The name and the words only when this person wants them on the screen */
function worded(kind: AlertKind, count: number, settings: AlertSettings, name?: string, text?: string): Pick<Alert, 'title' | 'text'> {
    const one: Record<AlertKind, string> = { waiting: 'A visitor waits for a person', mine: 'New message', lead: 'New lead', followUp: 'A follow-up is due today', newChat: 'New chat' };
    const many: Record<AlertKind, string> = { waiting: `${count} visitors wait for a person`, mine: `New messages in ${count} chats`, lead: `${count} new leads`, followUp: `${count} follow-ups are due today`, newChat: `${count} new chats` };
    if (count > 1) return { title: many[kind] };
    const words = settings.text ? [name, short(text)].filter(Boolean).join(': ') : '';
    return { title: one[kind], ...(words && { text: words }) };
}

/** Follows the news of the server while the App is open, on every page, and says what this person asked for. */
export class AlertWatch {
    private readonly stopping = new AbortController();
    /** Visitors who opened the chat and have not written yet */
    private readonly opened = new Set<string>();
    private rang = 0;
    private readonly host: AlertHost;
    constructor(host: AlertHost) { this.host = host; }

    start(): void { void this.news(); void this.clock(); }
    stop(): void { this.stopping.abort(); }
    private get over() { return this.stopping.signal.aborted; }
    private wait(ms: number) { return (this.host.wait ?? pause)(ms, this.stopping.signal); }

    private async news(): Promise<void> {
        for (let after = 0, first = true, rest = 5_000; !this.over;) {
            try {
                // The first answer holds what happened before the App was opened
                const news = await this.host.source.events(after, first ? 0 : 25_000, this.stopping.signal);
                if (this.over) return;
                after = news.cursor;
                if (!first && !news.reset) await this.hear(news.events);
                first = false;
                rest = 5_000;
            } catch (error) {
                if (this.over || error instanceof NotSupported) return;
                await this.wait(rest);
                rest = Math.min(LONGEST_PAUSE, rest * 2);
            }
        }
    }

    /** Who waits is asked each minute, so a visitor who was there before the App was opened is not forgotten */
    private async clock(): Promise<void> {
        for (let round = 0; !this.over; round++) {
            try {
                // The news may have called a moment ago
                await this.askWaiting(this.host.now().getTime() - this.rang > MINUTE / 2);
                if (round % (FOLLOW_UPS_EVERY / MINUTE) === 0) await this.askFollowUps();
            } catch (error) { if (error instanceof NotSupported) return; /* the next minute asks again */ }
            await this.wait(MINUTE);
        }
    }

    private wants(kind: AlertKind): AlertSettings | null {
        const settings = this.host.settings();
        if (!settings?.tell[kind] || (!settings.notice && settings.sound === 'none')) return null;
        return kind !== 'waiting' && isQuiet(settings.quiet, this.host.now().getHours()) ? null : settings;
    }
    private show(alerts: Alert[]): void {
        const settings = this.host.settings();
        if (settings && alerts.length && !this.over) this.host.show(alerts, settings);
    }

    /** `call` false: only takes the alert away when nobody waits any more */
    async askWaiting(call = true): Promise<void> {
        const settings = this.wants('waiting');
        if (!settings) { this.host.nobodyWaits(); return; }
        const page = await this.host.source.chats({ view: 'needs_person', filters: [], search: '', sort: { field: 'waiting_since', dir: 'asc' }, cursor: null, limit: 1 }, this.stopping.signal);
        const [row] = page.rows, count = page.total ?? page.rows.length;
        if (!row) { this.host.nobodyWaits(); return; }
        if (!call) return;
        this.rang = this.host.now().getTime();
        this.show([{ kind: 'waiting', ...worded('waiting', count, settings, ofChat(row), row.last_message?.text), place: count > 1 ? { to: 'waiting', first: row.session_id } : { to: 'chat', id: row.session_id } }]);
    }

    /** The server keeps a day and no hour, so they are told once on that day, as soon as the quiet time is over */
    async askFollowUps(): Promise<void> {
        const settings = this.wants('followUp');
        if (!settings) return;
        const day = dayText(this.host.now()), before = this.host.told.read(), told = new Set(before?.day === day ? before.ids : []);
        const { rows } = await this.host.source.leads({ view: 'follow_up_due', filters: [{ field: 'next_follow_up', op: 'range', from: day, to: day }], search: '', sort: null, cursor: null, limit: 200 }, this.stopping.signal);
        const due = rows.filter(lead => !told.has(lead.id) && !DONE.has(lead.stage) && (lead.owner_user_id === null || lead.owner_user_id === this.host.me));
        if (!due.length || this.over) return;
        this.show([{ kind: 'followUp', ...worded('followUp', due.length, settings, nameOfLead(due[0])), place: due.length > 1 ? { to: 'leads', view: 'follow_up_due' } : { to: 'lead', id: due[0].id } }]);
        this.host.told.write({ day, ids: [...told, ...due.map(lead => lead.id)] });
    }

    /** Several events of one chat are one alert, and several chats of one kind are one too */
    async hear(events: readonly WidgetEvent[]): Promise<void> {
        const wrote = new Set<string>(), fresh = new Set<string>(), leads = new Set<string>();
        let asked = false, look = false;
        for (const { kind, session_id: chat, lead_id: lead } of events) {
            if (kind === 'visitor.started' && chat) this.opened.add(chat);
            else if (kind === 'visitor.message' && chat) (this.opened.delete(chat) ? fresh : wrote).add(chat);
            else if (kind === 'lead.created' && lead) leads.add(lead);
            else if (kind === 'handoff.requested') asked = true;
            // Somebody took the chat, or the AI did: the alert has to go before the minute is over
            else if (kind === 'handoff.timeout' || kind === 'conversation.claimed' || kind === 'conversation.released') look = true;
        }
        const alerts: Alert[] = [], { source } = this.host, { signal } = this.stopping;
        try {
            const mine = this.host.inboxInSight() ? null : this.wants('mine');
            if (mine && wrote.size) {
                const rows = (await Promise.all([...wrote].slice(0, 20).map(id => source.chat(id, signal).catch(() => null)))).filter((row): row is ChatRow => row?.assignee_user_id === this.host.me && (row.muted_until ?? 0) < this.host.now().getTime());
                if (rows.length) alerts.push({ kind: 'mine', ...worded('mine', rows.length, mine, ofChat(rows[0]), rows[0].last_message?.text), place: rows.length > 1 ? { to: 'inbox' } : { to: 'chat', id: rows[0].session_id } });
            }
            const chats = this.wants('newChat'), [firstChat] = fresh;
            if (chats && firstChat) {
                const row = chats.text && fresh.size === 1 ? await source.chat(firstChat, signal).catch(() => null) : null;
                alerts.push({ kind: 'newChat', ...worded('newChat', fresh.size, chats, row ? ofChat(row) : undefined, row?.last_message?.text), place: fresh.size > 1 ? { to: 'inbox' } : { to: 'chat', id: firstChat } });
            }
            const left = this.wants('lead'), [firstLead] = leads;
            if (left && firstLead) {
                const found = left.text && leads.size === 1 ? await source.lead(firstLead, signal).catch(() => null) : null;
                alerts.push({ kind: 'lead', ...worded('lead', leads.size, left, found ? nameOfLead(found.lead) : undefined), place: leads.size > 1 ? { to: 'leads', view: 'new_today' } : { to: 'lead', id: firstLead } });
            }
        } finally { this.show(alerts); }
        if (asked || look) await this.askWaiting(asked);
    }
}
const nameOfLead = (lead: Lead) => visitorName(lead).text;
