import type { BadgeTone, BarListItem } from '@cluaiz/ui/display';
import type { Report, ReportNumber, ReportRequest } from '../../data/leadRecords.ts';
import { pageName } from '../inbox/inboxText.ts';
import { dayAfter } from '../leads/leadsQuery.ts';

type Step = NonNullable<Report['steps']>[number];

/** The last `days` calendar days where the user is; today is one of them */
export const lastDays = (now: number, days: number): ReportRequest => ({ from: dayAfter(now, 1 - days), to: dayAfter(now, 0), time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone });

export const share = (part: number, whole: number): string => {
    const percent = whole > 0 ? (part / whole) * 100 : 0;
    return percent > 0 && percent < 1 ? 'under 1%' : `${Math.round(percent)}%`;
};

/** Against as many days before. Nothing is said when there is nothing to compare with. */
export function changeText({ value, before }: ReportNumber): { text: string; tone: BadgeTone } | null {
    if (!before) return null;
    const percent = Math.round(((value - before) / before) * 100);
    return percent === 0 ? { text: 'Same as before', tone: 'neutral' } : percent > 0 ? { text: `Up ${percent}%`, tone: 'success' } : { text: `Down ${-percent}%`, tone: 'danger' };
}

const STEP: Record<Step['id'], { label: string; of: string; before: string }> = {
    visited: { label: 'Visited', of: '', before: '' },
    chat_opened: { label: 'Opened the chat', of: '', before: 'they open the chat' },
    form_started: { label: 'Started a form', of: ' of chats', before: 'they start a form' },
    form_sent: { label: 'Sent the form', of: ' of started', before: 'they send the form' },
    won: { label: 'Won', of: ' of leads', before: 'you win them' },
};
const knownSteps = (steps: readonly Step[]) => steps.filter(step => STEP[step.id]);

export const stepRows = (steps: readonly Step[]): BarListItem[] => knownSteps(steps).map(({ id, count }, at, all) => ({
    id, label: STEP[id].label, value: count, ...(at > 0 && { text: `${count.toLocaleString()}, ${share(count, all[at - 1].count)}${STEP[id].of}` }),
}));

/** Names the step where the largest number of people is lost */
export function stepsTitle(steps: readonly Step[]): string {
    const all = knownSteps(steps), lost = all.slice(1).map((step, at) => ({ step, count: all[at].count - step.count })), worst = lost.reduce((a, b) => (b.count > a.count ? b : a), lost[0]);
    if (!worst || worst.count <= 0) return 'The way of a visitor';
    return worst.count * 2 > lost.reduce((sum, one) => sum + Math.max(0, one.count), 0) ? `Most people stop before ${STEP[worst.step.id].before}` : `The most people stop before ${STEP[worst.step.id].before}`;
}

export function teamRows({ solved_by_ai, handed_over }: NonNullable<Report['team']>): BarListItem[] {
    const all = solved_by_ai + handed_over;
    return [['ai', 'Solved by the AI alone', solved_by_ai], ['team', 'Handed to a person', handed_over]].map(([id, label, value]) => ({ id: String(id), label, value: Number(value), text: `${value.toLocaleString()}, ${share(Number(value), all)}` }));
}

const plural = (count: number, one: string) => `${count.toLocaleString()} ${one}${count === 1 ? '' : 's'}`;
export function longText(ms: number): string {
    const seconds = Math.max(1, Math.round(ms / 1000)), minutes = Math.round(seconds / 60);
    return seconds < 60 ? plural(seconds, 'second') : minutes < 60 ? plural(minutes, 'minute') : plural(Math.round(minutes / 60), 'hour');
}

/** `2026-12-13` is a day and has no time zone, so it must not move by one */
export const shortDay = (day: string): string => new Date(`${day}T00:00:00`).toLocaleDateString([], { day: 'numeric', month: 'short' });
export const hourText = (hour: number): string => new Date(2026, 0, 1, hour).toLocaleTimeString([], { hour: 'numeric' });

/** Places when the server knows them, else the pages the leads were on */
export const fromRows = ({ places, pages }: Report): BarListItem[] =>
    places ? places.map(({ place, leads }) => ({ id: place, label: place, value: leads })) : (pages ?? []).map(({ page_url, leads }) => ({ id: page_url, label: pageName(page_url), value: leads }));

/** Where people leave a form, the most frequent field first */
export function formLoss({ opened, sent, left_at }: NonNullable<Report['forms']>[number]): string {
    const worst = [...left_at].sort((a, b) => b.count - a.count)[0];
    return `${sent.toLocaleString()} of ${opened.toLocaleString()} sent${worst ? `, most leave at “${worst.label}”` : ''}`;
}
