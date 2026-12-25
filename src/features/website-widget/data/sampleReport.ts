import type { ChatRow } from './chatRecords.ts';
import type { Lead, Report, ReportRequest } from './leadRecords.ts';
import { DAY } from './sampleRows.ts';
import type { SampleTable } from './sampleTable.ts';
import { LEAD_VIEWS, chatInView } from './sampleViews.ts';

const add = <Key>(counts: Map<Key, number>, key: Key) => counts.set(key, (counts.get(key) ?? 0) + 1);

/** Visitors, form steps, places and open questions are not in the sample rows, so they are made up from the number of chats and leads (one lead in ten counts as a sent form, for a likely picture). A real server leaves out what it does not count. */
const QUESTIONS = ['Is the project approved by my bank?', 'What is the maintenance per month?', 'Are pets allowed?'], PLACES: [string, number][] = [['Google', 0.38], ['Instagram', 0.24], ['Direct', 0.17], ['WhatsApp link', 0.13], ['Facebook ad', 0.08]];

/** Chats and leads are counted from the sample rows. Days are UTC. */
export async function sampleReport(request: ReportRequest, chats: SampleTable<ChatRow>, leads: SampleTable<Lead>, signal?: AbortSignal): Promise<Report> {
    const from = Date.parse(request.from), to = Date.parse(request.to) + DAY, earlier = 2 * from - to;
    const chatsIn = { value: 0, before: 0 }, leadsIn = { value: 0, before: 0 }, wonIn = { value: 0, before: 0 }, form = { sent: 0, won: 0 };
    const days = new Map<number, number>(), hours = new Map<number, number>(), pages = new Map<string, number>(), pageOf = new Map<string, string>();
    let solved = 0, handed = 0, waiting = 0;
    await chats.scan(row => {
        if (row.waiting_since !== null && chatInView(row, 'needs_person')) waiting++;
        if (row.last_activity_at >= earlier && row.last_activity_at < from) chatsIn.before++;
        if (row.last_activity_at < from || row.last_activity_at >= to) return;
        const page = row.page_url ? new URL(row.page_url).pathname : '';
        if (request.page_url && !page.startsWith(request.page_url)) return;
        chatsIn.value++;
        pageOf.set(row.session_id, page);
        add(days, Math.floor(row.last_activity_at / DAY));
        add(hours, new Date(row.last_activity_at).getUTCHours());
        if (row.mode === 'ai') solved++; else handed++;
    }, signal);
    await leads.scan(row => {
        const time = row.created_at >= from && row.created_at < to ? 'value' : row.created_at >= earlier && row.created_at < from ? 'before' : null;
        if (time) { leadsIn[time]++; if (LEAD_VIEWS.won(row)) wonIn[time]++; }
        if (time === 'value' && row.form_id && row.id.endsWith('1')) { form.sent++; if (LEAD_VIEWS.won(row)) form.won++; }
        const page = row.session_id && pageOf.get(row.session_id);
        if (page && (!request.form_id || row.form_id === request.form_id)) add(pages, page);
    }, signal);
    const visitors = { value: Math.round(chatsIn.value * 6.2), before: Math.round(chatsIn.before * 5.6) };
    return {
        numbers: { visitors, chats: chatsIn, leads: leadsIn, won: wonIn },
        steps: [{ id: 'visited', count: visitors.value }, { id: 'chat_opened', count: chatsIn.value }, { id: 'form_started', count: Math.round(form.sent * 1.6) }, { id: 'form_sent', count: form.sent }, { id: 'won', count: form.won }],
        places: PLACES.map(([place, part]) => ({ place, leads: Math.round(leadsIn.value * part) })),
        unanswered: QUESTIONS.map((question, at) => ({ question, count: Math.ceil(chatsIn.value / (40 * (at + 1))), last_at: to })),
        pages: [...pages].map(([page_url, count]) => ({ page_url, leads: count })).sort((a, b) => b.leads - a.leads),
        chats_per_day: Array.from({ length: Math.round((to - from) / DAY) }, (_, i) => ({ day: new Date(from + i * DAY).toISOString().slice(0, 10), count: days.get(from / DAY + i) ?? 0 })),
        busy_hours: Array.from({ length: 24 }, (_, hour) => ({ hour, count: hours.get(hour) ?? 0 })),
        team: { solved_by_ai: solved, handed_over: handed, first_answer_ms: null, waiting_now: waiting },
    };
}
