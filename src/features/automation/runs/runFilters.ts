import { ANY_TIME, periodRange, periodText, type Period } from '@cluaiz/ui/table';
import type { FlowRun, FlowSummary, Home, RunStatus } from '../../../api/engine/automation';
import type { Filters } from '../automationRoute';
import { TRIGGER_KINDS } from '../model/kinds';
import { homeOfFlow, type RunsAsk } from '../useFlows';
import { RUNS_PER_PAGE } from '../runPages';

/** What the Status filter offers, each with the Engine's words for it */
export const STATUS_FILTERS: { value: string; label: string; of: RunStatus[] }[] = [
    { value: 'failed', label: 'Failed', of: ['failed'] },
    { value: 'running', label: 'Running', of: ['queued', 'running'] },
    { value: 'waiting', label: 'Waiting', of: ['waiting'] },
    { value: 'succeeded', label: 'Worked', of: ['succeeded'] },
    { value: 'cancelled', label: 'Stopped', of: ['cancelled'] },
];
/** Runs read at once while a filter of the App is on: the Engine's largest page */
const SEARCH_STEP = 200;

/** A time in the address: `7d`, `2026-12`, `2026-12-01_2026-12-05` */
export function periodOf(value?: string): Period {
    const days = /^(\d{1,3})d$/.exec(value ?? '');
    if (days && Number(days[1]) > 0) return { kind: 'days', days: Number(days[1]) };
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(value ?? '')) return { kind: 'month', month: value! };
    const dates = /^(\d{4}-\d\d-\d\d)_(\d{4}-\d\d-\d\d)$/.exec(value ?? '');
    return dates && !Number.isNaN(Date.parse(dates[1])) && !Number.isNaN(Date.parse(dates[2])) ? { kind: 'dates', from: dates[1], to: dates[2] } : ANY_TIME;
}
export const periodParam = (period: Period) =>
    period.kind === 'days' ? `${period.days}d` : period.kind === 'month' ? period.month : period.kind === 'dates' ? `${period.from}_${period.to}` : undefined;

/** One automation in the address: its place and its name, since two places can hold the same name; `any` when its project is gone */
export const autoParam = (flow: FlowSummary) => `${homeOfFlow(flow, null) ?? 'personal'}:${flow.name}`;
export function autoOf(value?: string): { home?: Home; name: string } | null {
    const at = value?.indexOf(':') ?? -1;
    return value && at > 0 && at < value.length - 1 ? { ...(value.slice(0, at) !== 'any' && { home: value.slice(0, at) === 'personal' ? null : value.slice(0, at) }), name: value.slice(at + 1) } : null;
}

/** The part of the filters that the Engine does, over every run it has: automation, place, status and the first day */
export function engineAsk(filters: Filters, now: number): RunsAsk {
    const auto = autoOf(filters.auto), status = STATUS_FILTERS.find(item => item.value === filters.status)?.of, range = periodRange(periodOf(filters.time), now);
    return { ...(auto && { name: auto.name, home: auto.home }), ...(status && { status }), ...(range && { since: new Date(range.from).toISOString() }),
        page: inApp(filters, now) ? SEARCH_STEP : RUNS_PER_PAGE };
}
/** Whether a filter is on that only the App can do, over the runs it has read: the words, the trigger, the last day */
export const inApp = (filters: Filters, now: number) => Boolean(filters.q?.trim() || filters.trigger || periodRange(periodOf(filters.time), now)?.to);

/** What started a run, in words */
export const startedBy = (kind?: string) => kind === 'tool' ? 'A chat' : TRIGGER_KINDS[kind ?? 'manual']?.label ?? kind!;

/** Who called the run as a tool (`trigger.caller`, which only the whole run holds), and the chat it was */
export function callerOf(trigger?: Record<string, unknown>): { text: string; chatId?: string } | undefined {
    const caller = trigger?.caller as { kind?: string; chat_id?: unknown } | undefined;
    if (caller?.kind === 'chat') return { text: 'A chat', ...(typeof caller.chat_id === 'string' && caller.chat_id && { chatId: caller.chat_id }) };
    return caller?.kind === 'mcp' ? { text: 'An MCP client' } : caller?.kind === 'agent' ? { text: 'The coding agent' } : undefined;
}

/** The runs that the App's own filters leave */
export function filterRuns(runs: FlowRun[], filters: Filters, now: number, placeName: (run: FlowRun) => string): FlowRun[] {
    const words = (filters.q ?? '').toLowerCase().split(/\s+/).filter(Boolean), end = periodRange(periodOf(filters.time), now)?.to;
    return runs.filter(run => (!filters.trigger || (run.trigger?.kind ?? 'manual') === filters.trigger)
        && (end === undefined || Date.parse(run.created_at) <= end)
        && (!words.length || (text => words.every(word => text.includes(word)))(`${run.automation} ${placeName(run)} ${run.error?.step ?? ''} ${run.error?.message ?? ''} ${run.waiting_for?.question ?? ''}`.toLowerCase())));
}

/** What the list covers, so that a filter over the runs read so far never looks like one over all of them */
export function coverage(shown: number, read: number, more: boolean, app: boolean): string {
    const runs = (count: number) => `${count.toLocaleString()} ${count === 1 ? 'run' : 'runs'}`;
    if (!app) return more ? `The newest ${runs(read)}` : runs(read);
    return more ? `${shown.toLocaleString()} of the newest ${runs(read)} match. Older runs are not searched yet.` : `${shown.toLocaleString()} of ${runs(read)} match`;
}

export const timeText = (filters: Filters) => periodText(periodOf(filters.time));
