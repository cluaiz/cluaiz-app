import { readAnalyticsAnswer, type AnalyticsLive } from './analyticsRecords.ts';
import type { ChatMessage, ChatRow, MessagePage, Person } from './chatRecords.ts';
import type { FormAttempt, Lead, LeadEvent, LeadForm, LeadNote, Report } from './leadRecords.ts';
import type { ChangeResult, ListQuery, PageAnswer, PageRequest } from './page.ts';
import { NotSupported, type Counts, type WidgetEvent, type WidgetSource } from './source.ts';

/** `callCep` of the App, or a stand-in in a test */
export type CepCall = <T>(method: string, params?: object, options?: { signal?: AbortSignal; timeoutMs?: number }) => Promise<T>;
type Fields = Record<string, unknown>;

const isFields = (value: unknown): value is Fields => value !== null && typeof value === 'object' && !Array.isArray(value);
const METHOD_MISSING = new Set([-32601, -32007]);
/** Work on many chats takes the server longer than a usual question */
const MANY_WAIT_MS = 10 * 60_000;
/** Deleting is slower: the server took 169 to 320 s for 23,000 chats, so 100,000 are up to 23 minutes */
const DELETE_WAIT_MS = 30 * 60_000;
/** The server holds the question for news as long as it was told to. The usual limit of 10 s ended it before that */
const NEWS_SPARE_MS = 10_000;

/** "The server cannot do this" gets its own error. Every other error (no right, conflict, no connection) stays what it is. */
export function readRefusal(method: string, error: unknown): unknown {
    if (!isFields(error)) return error;
    if (METHOD_MISSING.has(error.code as number)) return new NotSupported(method);
    const unknown = error.code === -32602 && /unknown (?:field|variant) `([^`]+)`/.exec(String(error.message));
    return unknown ? new NotSupported(method, unknown[1]) : error;
}

/** Only what the user chose is sent: a server that lacks search can still show the plain list */
function chosen(query: Partial<ListQuery>): Fields {
    return {
        ...(query.view && query.view !== 'all' && { view: query.view }),
        ...(query.filters?.length && { filters: query.filters }),
        ...(query.search?.trim() && { search: query.search.trim() }),
        ...(query.sort && { sort: query.sort }),
        ...(query.form_id && { form_id: query.form_id }),
    };
}

/** The place where the user is decides what "today" and "due" mean */
const zone = () => ({ time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone });

export function createCepSource(call: CepCall): WidgetSource {
    async function ask(method: string, params: object, signal?: AbortSignal, timeoutMs?: number): Promise<Fields> {
        let answer: unknown;
        try { answer = await call<unknown>(method, params, signal || timeoutMs ? { ...(signal && { signal }), ...(timeoutMs && { timeoutMs }) } : undefined); } catch (error) { throw readRefusal(method, error); }
        if (!isFields(answer)) throw new Error(`${method} sent an answer that cannot be read.`);
        return answer;
    }

    /** One part of an answer. When it is not there the server is an older one, and that is said. */
    function part<T>(method: string, answer: Fields, name: string, fits: (value: unknown) => boolean = isFields): T {
        if (!fits(answer[name])) throw new NotSupported(method, name);
        return answer[name] as T;
    }

    function rowsOf<Row>(method: string, answer: Fields, name: string, id?: string): Row[] {
        const rows = part<Row[]>(method, answer, name, Array.isArray);
        for (const row of rows as unknown[]) {
            if (!isFields(row) || (id && typeof row[id] !== 'string')) throw new Error(`${method} sent a row without ${id ?? 'fields'}.`);
            // Without it a late answer cannot be told from a new one
            if (id && typeof row.version !== 'number') throw new NotSupported(method, 'version');
        }
        return rows;
    }

    async function page<Row>(method: string, params: Fields, request: { cursor: string | null; limit?: number }, name: string, id?: string, signal?: AbortSignal): Promise<PageAnswer<Row>> {
        const answer = await ask(method, { ...params, ...(request.cursor !== null && { cursor: request.cursor }), ...(request.limit && { limit: request.limit }) }, signal);
        // No cursor in the answer: the server does not know pages and may have sent a part or all of the rows
        const nextCursor = part<string | null>(method, answer, 'next_cursor', value => value === null || typeof value === 'string');
        return { rows: rowsOf<Row>(method, answer, name, id), nextCursor, total: typeof answer.total === 'number' ? answer.total : null };
    }

    const dated = (request: PageRequest) => request.view === 'new_today' || request.view === 'follow_up_due' ? zone() : {};
    const complete = (value: unknown): ChatRow | null => isFields(value) && typeof value.session_id === 'string' && typeof value.version === 'number' ? value as unknown as ChatRow : null;

    async function counts<By extends string>(method: string, params: Fields, by: By[], signal?: AbortSignal): Promise<Counts<By>> {
        const answer = await ask(method, { ...params, by }, signal);
        return Object.fromEntries(by.map(name => [name, part<Record<string, number>>(method, answer, name)])) as unknown as Counts<By>;
    }

    async function change(method: string, params: Fields): Promise<ChangeResult> {
        const answer = await ask(method, params, undefined, MANY_WAIT_MS);
        return { updated: Number(answer.updated ?? 0), failed: Array.isArray(answer.failed) ? answer.failed : [] };
    }

    return {
        sample: false,
        chats: (request, signal) => page<ChatRow>('widgets.conversations', chosen(request), request, 'conversations', 'session_id', signal),
        chatCounts: (query, by, signal) => counts('widgets.conversation_counts', chosen(query), by, signal),
        chat: async (session_id, signal) => {
            const row = complete((await ask('widgets.conversation', { session_id }, signal)).conversation);
            if (!row) throw new NotSupported('widgets.conversation', 'version');
            return row;
        },
        messages: async (session_id, at, signal) => {
            const answer = await ask('widgets.messages', { session_id, ...at }, signal);
            rowsOf('widgets.messages', answer, 'messages');
            return { older_cursor: null, newer_cursor: null, ...answer } as unknown as MessagePage;
        },
        person: async (session_id, signal) => part<Person>('widgets.person', await ask('widgets.person', { session_id }, signal), 'person'),
        updateChats: (target, wanted) => change('widgets.update', { target, change: wanted }),
        deleteChats: async target => {
            const answer = await ask('widgets.conversations_delete', { target }, undefined, DELETE_WAIT_MS);
            // It may have deleted something, so this is not "the server cannot do it"
            if (typeof answer.deleted !== 'number') throw new Error('The server did not say how many chats it deleted.');
            return { deleted: answer.deleted, failed: Array.isArray(answer.failed) ? answer.failed : [] };
        },
        canDeleteChats: async signal => rowsOf<{ name?: string }>('rpc.discover', await ask('rpc.discover', { group: 'widgets' }, signal), 'methods').some(method => method.name === 'widgets.conversations_delete'),
        claim: async session_id => complete((await ask('widgets.claim', { session_id })).conversation),
        release: async session_id => complete((await ask('widgets.release', { session_id })).conversation),
        reply: async (session_id, content, client_message_id) => complete((await ask('widgets.reply', { session_id, content, client_message_id })).conversation),
        note: async (session_id, text) => part<ChatMessage>('widgets.note', await ask('widgets.note', { session_id, text }), 'message'),
        exportVisitor: async visitor_id => part<Fields | null>('widgets.visitor_export', await ask('widgets.visitor_export', { visitor_id }), 'bundle', value => value === null || isFields(value)),
        deleteVisitor: async visitor_id => part<boolean>('widgets.visitor_delete', await ask('widgets.visitor_delete', { visitor_id }, undefined, MANY_WAIT_MS), 'deleted', value => typeof value === 'boolean'),

        leads: (request, signal) => page<Lead>('widgets.leads', { ...chosen(request), ...dated(request) }, request, 'leads', 'id', signal),
        leadCounts: (query, by, signal) => counts('widgets.lead_counts', { ...chosen(query), ...zone() }, by, signal),
        leadForms: async signal => rowsOf<LeadForm>('widgets.lead_forms', await ask('widgets.lead_forms', {}, signal), 'forms'),
        lead: async (lead_id, signal) => {
            const answer = await ask('widgets.lead', { lead_id }, signal);
            return { lead: part<Lead>('widgets.lead', answer, 'lead'), notes: rowsOf<LeadNote>('widgets.lead', answer, 'notes') };
        },
        leadEvents: (lead_id, cursor, signal) => page<LeadEvent>('widgets.lead_events', { lead_id }, { cursor }, 'events', undefined, signal),
        formAttempts: (request, signal) => page<FormAttempt>('widgets.form_attempts', chosen(request), request, 'attempts', 'id', signal),
        updateLeads: (target, wanted, version) => change('widgets.lead_update', { target, change: wanted, ...(version !== undefined && { version }) }),
        addLeadNote: async (lead_id, text) => part<LeadNote>('widgets.lead_note_add', await ask('widgets.lead_note_add', { lead_id, text }), 'note'),

        report: async (request, signal) => part<Report>('widgets.report', await ask('widgets.report', request, signal), 'report'),
        analytics: async (request, signal) => {
            const answer = readAnalyticsAnswer(await ask('widgets.analytics', { ...request, ...zone() }, signal));
            if (!answer) throw new NotSupported('widgets.analytics', 'level');
            return answer;
        },
        analyticsLive: async signal => {
            const answer = await ask('widgets.analytics_live', {}, signal);
            rowsOf('widgets.analytics_live', answer, 'pages');
            return { ...answer, now: part<number>('widgets.analytics_live', answer, 'now', value => typeof value === 'number') } as unknown as AnalyticsLive;
        },
        events: async (after, wait_ms, signal) => {
            const answer = await ask('widgets.events', { after, wait_ms }, signal, wait_ms + NEWS_SPARE_MS);
            return { events: rowsOf<WidgetEvent>('widgets.events', answer, 'events'), cursor: Number(answer.cursor ?? after), reset: answer.reset === true };
        },
    };
}
