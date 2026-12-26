import type { BadgeTone } from '@cluaiz/ui/display';
import type { Lead, LeadEvent, LeadForm, Stage } from '../../data/leadRecords.ts';
import { stageOf, stagesOf } from '../../data/leadStages.ts';
import { clock, dayName, dayText, pageName } from '../inbox/inboxText.ts';
import { daysTo } from './leadsQuery.ts';

/** Won and lost have their colour, the first stage is news, the others are on their way */
export function stageTone(stage: Stage, form: LeadForm | null): BadgeTone {
    if (stage.outcome) return stage.outcome === 'won' ? 'success' : 'danger';
    return stagesOf(form)[0]?.id === stage.id ? 'info' : 'neutral';
}

/** The name of a form. A form that is not in the list was removed, but only when the list is known. */
export const formName = (forms: readonly LeadForm[], id: string, known: boolean): string => forms.find(form => form.id === id)?.name ?? (known ? 'Removed form' : 'Form');

/** The server sends ids of the team, not names yet */
export const ownerText = (id: string | null, me: string | null): string => (id === null ? 'Nobody' : id === me ? 'You' : 'Somebody else');

export function followText(day: string, now: number): { text: string; tone?: BadgeTone } {
    const left = daysTo(day, now);
    if (Number.isNaN(left)) return { text: day };
    if (left < 0) return { text: left === -1 ? '1 day late' : `${-left} days late`, tone: 'danger' };
    return left === 0 ? { text: 'Today', tone: 'warning' } : { text: left === 1 ? 'Tomorrow' : dayText(day) };
}

export const WON_BY: Record<NonNullable<Lead['won_by']>, string> = { ai: 'The AI alone', person: 'A person', form: 'A form' };
export const whenText = (at: number, now: number): string => `${dayName(at, now)}, ${clock(at)}`;

const byWhom = (by: string, me: string | null): string => (by === 'ai' ? 'The AI' : by === 'visitor' ? 'The visitor' : by === 'system' ? 'The system' : ownerText(by, me));

/** One step of a lead as a sentence. A step this App does not know is shown with its own words, never left out. */
export function eventText(event: LeadEvent, forms: readonly LeadForm[], me: string | null): { text: string; detail?: string; tone?: 'success' | 'danger' } {
    const form = forms.find(one => one.id === event.form_id), named = form ? ` “${form.name}”` : '', who = byWhom(event.by, me);
    const stage = (id?: string) => (id ? stageOf(id, forms.find(one => one.stages?.some(two => two.id === id))).label : '');
    const reason = event.reason ? { detail: event.reason } : {};
    switch (event.kind) {
        case 'came_from': return { text: `Came from ${event.text || (event.page_url ? pageName(event.page_url) : 'an unknown place')}` };
        case 'page_seen': return { text: `Looked at ${event.page_url ? pageName(event.page_url) : event.text || 'a page'}` };
        case 'question': return { text: event.text ? `Asked “${event.text}”` : 'Wrote in the chat' };
        case 'form_opened': return { text: `Opened the form${named}` };
        case 'form_started': return { text: `Started the form${named}`, ...(event.field_label && { detail: `Last field: ${event.field_label}` }) };
        case 'form_sent': return { text: `Sent the form${named}` };
        case 'handed_over': return { text: 'Was handed to a person', ...reason };
        case 'stage_changed': return { text: `${who} moved it to “${stage(event.to_stage)}”`, ...reason };
        case 'owner_changed': return { text: `${who} changed the owner` };
        case 'follow_up_changed': return { text: `${who} changed the follow-up${event.text ? ` to ${dayText(event.text)}` : ''}` };
        case 'won': return { text: `Won by ${who === 'You' ? 'you' : who.toLowerCase().replace('the ai', 'the AI')}`, tone: 'success', ...reason };
        case 'lost': return { text: 'Lost', tone: 'danger', ...reason };
        default: return { text: event.text || String(event.kind).replace(/_/g, ' ') };
    }
}

/** The number as a WhatsApp link wants it: digits with the country code. null when the number was given without one, because a guess would open the chat of somebody else. */
export function chatNumber(phone: string): string | null {
    const digits = phone.replace(/\D/g, ''), full = phone.trim().startsWith('+') ? digits : digits.startsWith('00') ? digits.slice(2) : '';
    return full.length >= 8 && full.length <= 15 ? full : null;
}
