import type { Answer, ChatMessage, ChatRow, LastMessage } from './chatRecords.ts';
import type { FormAttempt, FormField, Lead, LeadForm } from './leadRecords.ts';

/** Made-up records, each computed from its number, so 100,000 of them need no memory. Row 0 is the newest. */
export const SAMPLE_SIZE = 100_000;
export const SAMPLE_NOW = Date.UTC(2026, 11, 25, 9, 0);
export const MINUTE = 60_000;
export const DAY = 1440 * MINUTE;
export const ME = 'user-1';
export const TEAM: Record<string, string> = { 'user-1': 'Asha', 'user-2': 'Dev' };

const FIRST = ['Riya', 'Aman', 'सुनीता', 'Farhan', 'Meera', 'राजेश', 'Kabir', 'Neha', 'अनन्या', 'John', 'Venkatasubramanian', 'Zoya'];
const LAST = ['Sharma', 'Khan', 'वर्मा', 'Iyer', 'Das', 'गुप्ता', 'Patel', 'Smith', 'Raghunathan', 'Ali', 'Mehta'];
const TEXTS = ['What does the yearly plan cost?', 'क्या आप रविवार को खुले हैं?', 'Can I change my order?', 'Thank you, that helps.', 'I want to see the 2BHK flat on Saturday.',
    'Do you deliver to Pune?', 'मुझे किसी से बात करनी है', 'Please call me back.'];
const PAGES = ['/pricing', '/flats/2bhk', '/contact', '/', '/delivery'];
const TAGS = ['VIP', 'Refund', 'Site visit', 'Wholesale'];

/** A fixed number for a row and a purpose; the same on every machine */
export function pick(row: number, purpose: number, below: number): number {
    let n = Math.imul(row + 1, 0x9e3779b1) ^ Math.imul(purpose + 1, 0x85ebca6b);
    n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
    n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
    return ((n ^ (n >>> 15)) >>> 0) % below;
}
const iso = (at: number): string => new Date(at).toISOString().slice(0, 10);
export const numberOf = (id: string): number => { const row = /-(\d+)$/.exec(id); return row ? Number(row[1]) : -1; };
const visitorId = (row: number): string => `visitor-${(0xa000 + row).toString(16)}`;

const usualContact: FormField[] = [{ id: 'name', kind: 'text', label: 'Your name' }, { id: 'phone', kind: 'phone', label: 'Phone' }];
export const SAMPLE_FORMS: LeadForm[] = [
    { id: 'form-visit', name: 'Site visit', removed: false, name_field_id: 'name',
        fields: [...usualContact, { id: 'flat', kind: 'select', label: 'Flat size', options: ['1BHK', '2BHK', '3BHK'] }, { id: 'day', kind: 'date', label: 'Visit day' }, { id: 'loan', kind: 'checkbox', label: 'Needs a loan' }],
        earlier_fields: [{ id: 'budget', kind: 'text', label: 'Budget' }],
        stages: [{ id: 'new', label: 'New' }, { id: 'visit', label: 'Visit booked' }, { id: 'sold', label: 'Sold', outcome: 'won' }, { id: 'lost', label: 'Lost', outcome: 'lost' }] },
    { id: 'form-order', name: 'Order question', removed: false, fields: [{ id: 'order', kind: 'text', label: 'Order number' }, { id: 'about', kind: 'textarea', label: 'What happened' }] },
];

function contact(row: number): { name: string | null; phone: string | null; email: string | null } {
    const has = pick(row, 1, 10), first = FIRST[pick(row, 2, FIRST.length)], last = LAST[pick(row, 3, LAST.length)];
    return {
        name: has < 7 ? `${first} ${last}` : null,
        // A number after +91 never starts with 0, so nobody owns these
        phone: has < 5 || has === 7 ? `+91 00${String(row).padStart(8, '0')}` : null,
        email: has < 3 || has === 8 ? `visitor${row}@example.com` : null,
    };
}

export function messageAt(row: number, back: number): LastMessage {
    const sender = (['visitor', 'ai', 'operator'] as const)[back % 2 ? 0 : pick(row, 20 + back, 3)];
    return {
        id: `m-${row}-${back}`, sender, kind: 'text', text: TEXTS[pick(row, 40 + back, TEXTS.length)], created_at: SAMPLE_NOW - row * 5 * MINUTE - back * 3 * MINUTE,
        ...(sender === 'operator' && { sender_user_id: ME, sender_name: TEAM[ME] }),
        ...(sender === 'ai' && { sender_name: 'AI' }),
        ...(sender !== 'visitor' && { delivery: (['sent', 'delivered', 'read'] as const)[pick(row, 60 + back, 3)] }),
    };
}
export const messagesOf = (row: number): number => 4 + pick(row, 5, 200);
export function chatMessageAt(row: number, back: number): ChatMessage {
    const { id, created_at } = messageAt(row, back);
    if (back === 5 && row % 3 === 0) return { id, created_at, sender: 'system', kind: 'system', event: 'claimed', sender_name: TEAM[ME], text: '' };
    if (back === 7 && row % 4 === 0) return { id, created_at, sender: 'visitor', kind: 'form', text: '', form: { form_id: 'form-visit', title: 'Site visit', answers: answersOf(row, SAMPLE_FORMS[0]) } };
    return messageAt(row, back);
}

export function chatAt(row: number): ChatRow {
    const last = messageAt(row, 0), mode = (['ai', 'ai', 'human', 'handoff'] as const)[pick(row, 6, 4)], who = contact(row);
    const assignee = mode === 'human' ? (pick(row, 7, 2) ? ME : 'user-2') : null;
    return {
        session_id: `chat-${row}`, org_id: 'org-sample', widget_id: 'widget-sample', visitor_id: visitorId(row), version: 1,
        mode, status: mode === 'handoff' ? 'waiting' : 'open', assignee_user_id: assignee, assignee_name: assignee && TEAM[assignee],
        visitor_name: who.name, visitor_phone: who.phone, visitor_email: who.email, last_message: last, last_activity_at: last.created_at,
        unread_operator_count: last.sender === 'visitor' ? 1 + pick(row, 8, 4) : 0, waiting_since: mode === 'handoff' ? last.created_at - 4 * MINUTE : null,
        last_seen_at: row < 12 && row % 3 === 0 ? SAMPLE_NOW : last.created_at, page_url: `https://shop.example${PAGES[pick(row, 9, PAGES.length)]}`,
        pinned_at: row === 3 || row === 8 ? SAMPLE_NOW - DAY : null, favourite: pick(row, 10, 12) === 0,
        archived_at: pick(row, 11, 15) === 0 ? last.created_at : null, blocked_at: pick(row, 12, 400) === 0 ? last.created_at : null, muted_until: null,
        tags: pick(row, 13, 3) === 0 ? [TAGS[pick(row, 14, TAGS.length)]] : [], lead_id: who.name || who.phone ? `lead-${row}` : null, lead_stage: null,
    };
}

function answersOf(row: number, form: LeadForm): Answer[] {
    const who = contact(row);
    const value = (field: FormField): Answer['value'] => {
        if (field.id === 'name') return who.name;
        if (field.id === 'phone') return who.phone;
        if (field.kind === 'select') return field.options![pick(row, 15, field.options!.length)];
        if (field.kind === 'date') return iso(SAMPLE_NOW + pick(row, 16, 30) * DAY);
        if (field.kind === 'checkbox') return pick(row, 17, 2) === 1;
        if (field.id === 'budget') return `${20 + pick(row, 18, 80)} lakh`;
        return field.id === 'order' ? `A-${10_000 + row}` : pick(row, 19, 3) ? TEXTS[pick(row, 19, TEXTS.length)] : null;
    };
    // Old leads were asked a question that is not in the form any more
    const fields = row > SAMPLE_SIZE / 2 ? [...form.fields, ...(form.earlier_fields ?? [])] : form.fields;
    return fields.map(field => ({ field_id: field.id, label: field.label, kind: field.kind, value: value(field) }));
}

export function leadAt(row: number): Lead {
    const from = pick(row, 30, 3), form = from < 2 ? SAMPLE_FORMS[from] : null, at = SAMPLE_NOW - row * 5 * MINUTE;
    const ids = form?.stages?.map(stage => stage.id) ?? ['new', 'contacted', 'discussion', 'converted', 'lost', 'on_hold'];
    const stage = ids[pick(row, 31, ids.length)], won = stage === 'sold' || stage === 'converted';
    return {
        id: `lead-${row}`, version: 1, org_id: 'org-sample', widget_id: 'widget-sample', visitor_id: visitorId(row), person_id: `person-${row}`, session_id: `chat-${row}`, ...contact(row),
        company: pick(row, 32, 5) ? null : `${LAST[pick(row, 33, LAST.length)]} Traders`, form_id: form?.id ?? null, answers: form ? answersOf(row, form) : [],
        stage, stage_reason: stage === 'lost' ? 'Price' : null, won_by: won ? (['ai', 'person', 'form'] as const)[pick(row, 34, 3)] : null,
        owner_user_id: [ME, 'user-2', null][pick(row, 35, 3)], next_follow_up: pick(row, 36, 3) ? null : iso(SAMPLE_NOW + (pick(row, 37, 20) - 8) * DAY),
        tags: pick(row, 13, 3) === 0 ? [TAGS[pick(row, 14, TAGS.length)]] : [], source: form ? 'form' : 'chat', score: null, score_reason: null,
        created_at: at - pick(row, 38, 90) * MINUTE, updated_at: at, last_activity_at: at, first_answered_at: pick(row, 39, 5) ? at : null,
    };
}

export function attemptAt(row: number): FormAttempt {
    const form = SAMPLE_FORMS[row % 2], field = form.fields[pick(row, 50, form.fields.length)], started = pick(row, 51, 3) > 0, at = SAMPLE_NOW - row * 40 * MINUTE;
    return { id: `attempt-${row}`, version: 1, visitor_id: visitorId(row), session_id: `chat-${row}`, form_id: form.id, state: started ? 'started' : 'opened',
        last_field_id: started ? field.id : null, last_field_label: started ? field.label : null, opened_at: at - 2 * MINUTE, updated_at: at };
}
