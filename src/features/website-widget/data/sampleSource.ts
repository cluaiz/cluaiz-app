import { USUAL_ANALYTICS } from './analyticsRecords.ts';
import { changedChat, tagsAfter } from './chatChanges.ts';
import type { ChatMessage, ChatRow } from './chatRecords.ts';
import type { FormAttempt, Lead, LeadChange, LeadNote, LeadView } from './leadRecords.ts';
import { sampleAnalytics, sampleLive } from './sampleAnalytics.ts';
import { sampleReport } from './sampleReport.ts';
import { DAY, ME, SAMPLE_FORMS, SAMPLE_NOW, SAMPLE_SIZE, TEAM, attemptAt, chatAt, chatMessageAt, leadAt, messagesOf, numberOf } from './sampleRows.ts';
import { SampleTable } from './sampleTable.ts';
import { CHAT_VIEWS, LEAD_VIEWS, chatInView } from './sampleViews.ts';
import type { Counts, WidgetSource } from './source.ts';

/** For tests and `?widget-sample=1` in a development build. `waitMs` stands for the way to a server. */
export function createSampleSource({ size = SAMPLE_SIZE, waitMs = 0 } = {}): WidgetSource {
    const answerOf = (row: Lead, field: string) => row.answers.find(answer => `answers.${answer.field_id}` === field)?.value;
    const chats = new SampleTable<ChatRow>({ size, at: chatAt, idOf: row => row.session_id, indexOf: numberOf, inView: chatInView, first: row => row.pinned_at !== null,
        value: (row, field) => row[field as keyof ChatRow] as string | null, searched: row => [row.visitor_name, row.visitor_phone, row.visitor_email, row.last_message?.text] });
    const leads = new SampleTable<Lead>({ size, at: leadAt, idOf: row => row.id, indexOf: numberOf, inView: (row, view) => LEAD_VIEWS[view as LeadView](row),
        value: (row, field) => (field.startsWith('answers.') ? answerOf(row, field) : row[field as keyof Lead] as string | null),
        searched: row => [row.name, row.phone, row.email, row.company, ...row.answers.map(answer => String(answer.value ?? ''))] });
    const attempts = new SampleTable<FormAttempt>({ size: Math.ceil(size / 20), at: attemptAt, idOf: row => row.id, indexOf: numberOf, inView: () => true,
        value: (row, field) => row[field as keyof FormAttempt], searched: row => [row.last_field_label] });
    const written = new Map<string, ChatMessage[]>(), notes = new Map<string, LeadNote[]>(), sent = new Set<string>();
    let made = 0, asked = 0, analytics = { ...USUAL_ANALYTICS, level: 'live' as typeof USUAL_ANALYTICS.level };
    const way = async <T>(answer: () => T | Promise<T>, signal?: AbortSignal): Promise<T> => {
        if (waitMs) await new Promise(done => setTimeout(done, waitMs));
        signal?.throwIfAborted();
        return answer();
    };
    /** The rows of one visitor. A lead stays when only the chat was deleted. */
    const ofVisitor = async (id: string) => {
        const found: { chats: ChatRow[]; leads: Lead[] } = { chats: [], leads: [] };
        await chats.scan(row => { if (row.visitor_id === id) found.chats.push(row); });
        await leads.scan(row => { if (row.visitor_id === id) found.leads.push(row); });
        return found;
    };
    const hold = (id: string, mode: ChatRow['mode'], who: string | null) => {
        const row = chats.row(id);
        if (row.assignee_user_id && row.assignee_user_id !== ME) throw new Error(`${row.assignee_name} has this chat.`);
        return chats.set({ ...row, mode, status: 'open', waiting_since: null, assignee_user_id: who, assignee_name: who && TEAM[who] });
    };
    const write = (id: string, message: Pick<ChatMessage, 'kind' | 'text' | 'delivery'>): ChatMessage => {
        const full: ChatMessage = { id: `w-${++made}`, sender: 'operator', sender_user_id: ME, sender_name: TEAM[ME], created_at: SAMPLE_NOW + made * 1000, ...message };
        written.set(id, [...(written.get(id) ?? []), full]);
        return full;
    };

    return {
        sample: true,
        sampleUser: ME,
        chats: (request, signal) => way(async () => {
            const page = await chats.page(request, signal), words = request.search.trim().toLowerCase();
            return !words ? page : { ...page, rows: page.rows.map(row => {
                const text = [row.last_message?.text, row.visitor_name, row.visitor_phone, row.visitor_email].find(one => one?.toLowerCase().includes(words))!, from = text.toLowerCase().indexOf(words);
                return { ...row, match_count: 1, match: { field: 'text', text, ranges: [[from, from + words.length]] as [number, number][] } };
            }) };
        }, signal),
        chatCounts: (query, by, signal) => way(async () => {
            const counts: Counts<'view' | 'tag'> = {}, views = Object.keys(CHAT_VIEWS);
            if (by.includes('view')) {
                const fits = views.map(view => [view, chats.test({ ...query, view })] as const), found: Record<string, number> = Object.fromEntries(views.map(view => [view, 0]));
                await chats.scan(row => { for (const [view, test] of fits) if (test(row)) found[view]++; }, signal);
                counts.view = found;
            }
            if (by.includes('tag')) counts.tag = await chats.count(query, row => row.tags, signal);
            return counts;
        }, signal),
        chat: (id, signal) => way(() => chats.row(id), signal),
        messages: (id, { before, after, limit = 50 }, signal) => way(() => {
            const row = numberOf(id), old = messagesOf(row), more = written.get(id) ?? [], all = old + more.length;
            const end = before ? Number(before) : after ? Math.min(all, Number(after) + limit) : all, start = after ? Number(after) : Math.max(0, end - limit);
            const messages = Array.from({ length: Math.max(0, end - start) }, (_, i) => (start + i < old ? chatMessageAt(row, old - 1 - start - i) : more[start + i - old]));
            return { messages, older_cursor: start > 0 ? String(start) : null, newer_cursor: String(end) };
        }, signal),
        person: (id, signal) => way(() => {
            const chat = chats.row(id), row = numberOf(id);
            return { person_id: `person-${row}`, visitor_ids: [chat.visitor_id], name: chat.visitor_name ?? undefined, phone: chat.visitor_phone ?? undefined, email: chat.visitor_email ?? undefined,
                city: 'Pune', country: 'India', approximate: true, device: 'Phone', os: 'Android', browser: 'Chrome', language: 'hi', first_seen_at: chat.last_activity_at - 3 * DAY,
                last_seen_at: chat.last_seen_at ?? undefined, visit_count: 1 + (row % 6), pages: [{ url: chat.page_url!, at: chat.last_activity_at }], tags: chat.tags, lead_id: chat.lead_id ?? undefined };
        }, signal),
        updateChats: (target, change) => way(() => chats.update(target, row => changedChat(row, change, SAMPLE_NOW))),
        deleteChats: target => way(async () => {
            const { gone, failed } = await chats.remove(target);
            for (const id of gone) written.delete(id);
            return { deleted: gone.length, failed };
        }),
        canDeleteChats: signal => way(() => true, signal),
        claim: id => way(() => hold(id, 'human', ME)),
        release: id => way(() => hold(id, 'ai', null)),
        reply: (id, text, clientMessageId) => way(() => {
            const row = chats.row(id);
            if (row.mode !== 'human' || row.assignee_user_id !== ME) throw new Error('Take over the chat first.');
            if (sent.has(clientMessageId)) return row;
            sent.add(clientMessageId);
            const message = write(id, { kind: 'text', text, delivery: 'sent' });
            return chats.set({ ...row, last_message: message, last_activity_at: message.created_at, unread_operator_count: 0 });
        }),
        note: (id, text) => way(() => write(id, { kind: 'note', text })),
        // As the server: without the chat the visitor is not known any more
        exportVisitor: id => way(async () => { const { chats: conversations, leads: left } = await ofVisitor(id); return conversations.length ? { visitor: { id }, conversations, leads: left } : null; }),
        deleteVisitor: id => way(async () => {
            const found = await ofVisitor(id);
            if (!found.chats.length) return false;
            for (const { session_id } of found.chats) written.delete(session_id);
            await chats.remove({ ids: found.chats.map(row => row.session_id) });
            await leads.remove({ ids: found.leads.map(row => row.id) });
            return true;
        }),

        leads: (request, signal) => way(() => leads.page(request, signal), signal),
        leadCounts: (query, by, signal) => way(async () => {
            const groups = { form: (row: Lead) => (row.form_id ? [row.form_id] : []), stage: (row: Lead) => [row.stage], view: (row: Lead) => Object.keys(LEAD_VIEWS).filter(view => LEAD_VIEWS[view as LeadView](row)) };
            const counts: Counts<'form' | 'view' | 'stage'> = {};
            for (const name of by) counts[name] = await leads.count({ ...query, ...(name === 'view' && { view: 'all' as const }), ...(name === 'form' && { form_id: undefined }) }, groups[name], signal);
            return counts;
        }, signal),
        leadForms: signal => way(() => SAMPLE_FORMS, signal),
        lead: (id, signal) => way(() => ({ lead: leads.row(id), notes: notes.get(id) ?? [] }), signal),
        leadEvents: (id, _cursor, signal) => way(() => {
            const lead = leads.row(id), base = { visitor_id: lead.visitor_id, lead_id: id, by: 'visitor' };
            return { rows: [{ ...base, id: `${id}-2`, at: lead.created_at, kind: lead.form_id ? 'form_sent' as const : 'question' as const, form_id: lead.form_id ?? undefined },
                { ...base, id: `${id}-1`, at: lead.created_at - 60_000, kind: 'page_seen' as const, page_url: '/pricing' }], nextCursor: null, total: 2 };
        }, signal),
        formAttempts: (request, signal) => way(() => attempts.page(request, signal), signal),
        updateLeads: (target, { add_tags, remove_tags, ...plain }: LeadChange, version) => way(() => {
            if (version !== undefined && 'ids' in target && leads.row(target.ids[0]).version !== version) return { updated: 0, failed: [{ id: target.ids[0], reason: 'Somebody else changed this lead.' }] };
            return leads.update(target, row => ({ ...row, ...plain, tags: tagsAfter(row.tags, { add_tags, remove_tags }) }));
        }),
        addLeadNote: (lead_id, text) => way(() => {
            const note = { id: `n-${++made}`, lead_id, text, author_user_id: ME, created_at: SAMPLE_NOW };
            notes.set(lead_id, [note, ...(notes.get(lead_id) ?? [])]);
            return note;
        }),

        report: (request, signal) => way(() => sampleReport(request, chats, leads, signal), signal),
        analytics: (request, signal) => way(async () => {
            const day = (at: number) => new Date(at - new Date(at).getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
            return sampleAnalytics(request, analytics, (await sampleReport({ from: day(request.from_ms), to: day(request.to_ms - 1), time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone }, chats, leads, signal)).numbers);
        }, signal),
        analyticsLive: signal => way(() => sampleLive(analytics, ++asked), signal),
        sampleAnalytics: { read: () => analytics, save: async settings => { analytics = settings; } },
        events: (after, waitFor, signal) => way(() => new Promise((done, stop) => {
            const timer = setTimeout(() => done({ events: [], cursor: after, reset: false }), waitFor);
            signal?.addEventListener('abort', () => { clearTimeout(timer); stop(signal.reason); }, { once: true });
        }), signal),
    };
}
