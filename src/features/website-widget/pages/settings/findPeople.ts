import type { ChatRow } from '../../data/chatRecords.ts';
import type { Lead } from '../../data/leadRecords.ts';
import type { WidgetSource } from '../../data/source.ts';
import { visitorName } from '../../data/visitorName.ts';

export interface FoundPerson {
    visitorId: string;
    name: string;
    /** Phone and email, when they are not the name already */
    contact: string[];
    seenAt: number;
    /** The words stand in a message, so this may be somebody else than the one who is meant */
    inMessage: boolean;
    /** The chat was deleted and with it the visitor. The server cannot export or delete a lead alone */
    onlyLead: boolean;
}
const AT_MOST = 20;

/** Archived and blocked chats belong to the data of a person too, and "all" leaves them out */
export async function findPeople(source: Pick<WidgetSource, 'chats' | 'leads'>, words: string, signal: AbortSignal): Promise<{ people: FoundPerson[]; more: boolean }> {
    const ask = { filters: [], search: words, sort: null, cursor: null, limit: AT_MOST };
    const [leads, ...chats] = await Promise.all([source.leads({ ...ask, view: 'all' }, signal), ...(['all', 'archived', 'blocked'] as const).map(view => source.chats({ ...ask, view }, signal))]);
    const found = new Map<string, FoundPerson>();
    const add = (row: ChatRow | Lead, named: { name: string | null; phone: string | null; email: string | null }, more: Pick<FoundPerson, 'inMessage' | 'onlyLead'>) => {
        const known = found.get(row.visitor_id), name = visitorName({ visitor_id: row.visitor_id, ...named }).text, contact = [named.phone, named.email].filter((one): one is string => Boolean(one?.trim()) && one !== name);
        if (!known) { found.set(row.visitor_id, { visitorId: row.visitor_id, name, contact, seenAt: row.last_activity_at, ...more }); return; }
        found.set(row.visitor_id, { ...known, contact: [...new Set([...known.contact, ...contact])], seenAt: Math.max(known.seenAt, row.last_activity_at), inMessage: known.inMessage && more.inMessage, onlyLead: known.onlyLead && more.onlyLead });
    };
    const said = words.trim().toLowerCase();
    for (const row of chats.flatMap(page => page.rows)) {
        const named = { name: row.visitor_name, phone: row.visitor_phone, email: row.visitor_email };
        // The server says where it found the words. An own look at the name would miss a number that is written in another way
        add(row, named, { inMessage: row.match?.field === 'text' && !Object.values(named).some(one => one?.toLowerCase().includes(said)), onlyLead: false });
    }
    for (const lead of leads.rows) add(lead, lead, { inMessage: false, onlyLead: lead.session_id === null });
    const people = [...found.values()].sort((a, b) => Number(a.inMessage) - Number(b.inMessage) || b.seenAt - a.seenAt);
    return { people: people.slice(0, AT_MOST), more: people.length > AT_MOST || [leads, ...chats].some(page => page.nextCursor !== null) };
}

export const exportName = (name: string, day: string): string => `visitor-${name.trim().replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 60)}-${day}.json`;
