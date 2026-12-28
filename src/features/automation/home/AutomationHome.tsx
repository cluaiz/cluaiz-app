import { useMemo, type ReactNode } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Card, CardStat } from '@cluaiz/ui/display';
import { EmptyState } from '@cluaiz/ui/feedback';
import { CheckCircle2, CircleAlert, Plus, ShieldCheck, Workflow, XCircle } from '@cluaiz/ui/icon';
import type { FlowRun, FlowSummary } from '../../../api/engine/automation';
import type { Filters, Section } from '../automationRoute';
import { ApprovalCard } from '../approvals/ApprovalCard';
import type { Ask } from '../approvals/asks';
import { PlaceLabel } from '../places/PlaceChooser';
import { placeName, placeOfRun, type Place } from '../places/places';
import { shortWhen, statusWord } from '../RunStatusBadge';
import { startedBy } from '../runs/runFilters';
import { flowId, homeOfFlow, moving } from '../useFlows';
import { FlowCard } from './FlowCard';
import { ago, sortFlows } from './homeText';
import { blocked, failingToday, todayCounts, upcoming } from './overview';

/** Rows of a part before "See all" */
const FEW = 5;
const ASKS = 3;
/** Each card reads its automation's file for the picture of its steps */
const CARDS = 6;

const DOT: Record<string, string> = { succeeded: 'bg-[var(--status-success)]', failed: 'bg-[var(--status-error)]' };
/** The last results as small bars, oldest first; the words are in its label */
function Strip({ runs }: { runs: FlowRun[] }) {
    const text = `Last ${runs.length === 1 ? 'result' : `${runs.length} results`} in 24 hours, oldest first: ${runs.map(run => statusWord(run.status)).join(', ')}`;
    return <span role="img" aria-label={text} title={text} className="hidden shrink-0 items-end gap-0.5 sm:flex">
        {runs.map(run => <span key={run.run_id} className={`w-1 rounded-full ${run.status === 'failed' ? 'h-4' : 'h-2.5'} ${DOT[run.status] ?? 'bg-[var(--text-muted)]'}`} />)}</span>;
}

function Part({ title, more, children }: { title: string; more?: { text: string; onClick: () => void }; children: ReactNode }) {
    return <section aria-label={title} className="min-w-0 space-y-sm">
        <div className="flex min-h-8 items-center justify-between gap-sm"><h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>{more && <Button size="sm" variant="ghost" onClick={more.onClick}>{more.text}</Button>}</div>
        {children}
    </section>;
}
const Rows = ({ children }: { children: ReactNode }) => <ul className="divide-y divide-[var(--border-color)] rounded-[var(--radius-lg)] border border-[var(--border-color)]">{children}</ul>;
function Row({ icon, title, text, place, end, onOpen, action }: { icon?: ReactNode; title: string; text: ReactNode; place?: ReactNode; end?: ReactNode; onOpen: () => void; action?: ReactNode }) {
    return <li className="flex items-center gap-sm p-xs pr-sm">
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-md rounded-[calc(var(--radius-lg)-var(--space-xs))] px-sm py-1.5 text-left hover:bg-[var(--state-hover)] cursor-pointer">
            {icon}
            <span className="min-w-0 flex-1"><span className="flex min-w-0 items-center gap-sm"><span className="truncate text-sm font-medium text-[var(--text-primary)]">{title}</span>{place}</span>
                <span className="block truncate text-sm text-[var(--text-secondary)]">{text}</span></span>
            {end}
        </button>{action}
    </li>;
}

/**
 * Overview: first what needs the person (requests, automations that failed last, automations that cannot start), then today's numbers, what runs
 * now and what runs next, and a few automations. Every number names its time and opens the list behind it.
 */
export function AutomationHome({ flows, runs, capped, live, asks, waiting, places, all, busy, keyOf, placeOf, onDecide, onGo, onOpen, onToggle, onNew }: {
    flows: FlowSummary[]; /** The runs of the last 24 hours */ runs: FlowRun[]; /** There were more than the ones in `runs` */ capped: boolean;
    live: FlowRun[]; asks: Ask[]; /** Everything that waits for a yes */ waiting: number; places: Place[]; all: boolean; busy: string | null;
    keyOf: (run: FlowRun) => string; /** The name of an automation's place, when the list holds several */ placeOf?: (flow: FlowSummary) => string;
    onDecide: (ask: Ask, approved: boolean) => void; onGo: (section: Section, filters?: Filters) => void; onOpen: (flow: FlowSummary) => void;
    onToggle: (flow: FlowSummary, on: boolean) => void; onNew: () => void;
}) {
    const counts = useMemo(() => todayCounts(runs), [runs]), failing = useMemo(() => failingToday(runs, keyOf), [runs, keyOf]);
    const stopped = useMemo(() => blocked(flows), [flows]), next = useMemo(() => upcoming(flows), [flows]), recent = useMemo(() => sortFlows(flows, 'updated').slice(0, CARDS), [flows]);
    const running = live.filter(moving), more = capped ? '+' : '';
    const stats: { label: string; value: string; go: () => void }[] = [
        { label: 'Waiting for you now', value: String(waiting), go: () => onGo('approvals') },
        { label: 'Failed today', value: counts.failed + more, go: () => onGo('runs', { status: 'failed', time: '1d' }) },
        { label: 'Running now', value: String(running.length), go: () => onGo('runs', { status: 'running' }) },
        { label: 'Worked today', value: counts.worked + more, go: () => onGo('runs', { status: 'succeeded', time: '1d' }) },
    ];
    const runPlace = (run: FlowRun) => all && <PlaceLabel name={placeName(run, places)} personal={placeOfRun(run, places)?.home === null} className="max-w-40 shrink-0 text-xs" />;
    const flowPlace = (flow: FlowSummary) => placeOf && <PlaceLabel name={placeOf(flow)} personal={homeOfFlow(flow, null) === null} className="max-w-40 shrink-0 text-xs" />;

    if (!flows.length && !runs.length && !waiting) return <EmptyState icon={<Workflow />} title={all ? 'No automations yet' : 'No automations here yet'}
        description="An automation does its steps by itself: on a schedule, when something happens, or when a chat asks for it. This page then shows what needs you and how it goes."
        action={<Button size="sm" onClick={onNew}><Plus className="h-4 w-4" />New automation</Button>} />;

    return <div className="space-y-xl">
        <div className="grid grid-cols-2 gap-md lg:grid-cols-4">
            {stats.map(stat => <Card key={stat.label} interactive onClick={stat.go} aria-label={`${stat.label}: ${stat.value}`}><CardStat label={stat.label} value={stat.value} /></Card>)}
        </div>

        <Part title="Needs you">
            {waiting === 0 && failing.length === 0 && stopped.length === 0
                ? <p className="flex items-center gap-sm text-sm text-[var(--text-secondary)]"><CheckCircle2 className="h-4 w-4 shrink-0" color="var(--status-success)" aria-hidden="true" />Nothing needs you. No request waits, and no automation failed at its last run today.</p>
                : <div className="space-y-md">
                    {asks.slice(0, ASKS).map(ask => <ApprovalCard key={ask.item.id} ask={ask} place={all && ask.home !== undefined ? places.find(place => place.home === ask.home)?.name : undefined} onDecide={approved => onDecide(ask, approved)} />)}
                    {waiting > Math.min(asks.length, ASKS) && <Button size="sm" variant="ghost" onClick={() => onGo('approvals')}><ShieldCheck className="h-4 w-4" />See all {waiting} that wait</Button>}
                    {failing.length > 0 && <Rows>{failing.slice(0, FEW).map(({ key, last, failed, strip }) => <Row key={key} title={last.automation} place={runPlace(last)} onOpen={() => onGo('runs', { status: 'failed', time: '1d', run: last.run_id })}
                        icon={<XCircle className="h-4 w-4 shrink-0" color="var(--status-error)" aria-label="Failed" />}
                        text={<>{last.error?.step && <b className="font-medium">{last.error.step}: </b>}{last.error?.message ?? 'It failed without a reason'}</>}
                        end={<span className="flex shrink-0 items-center gap-md"><Strip runs={strip} /><span className="text-sm tabular-nums text-[var(--text-muted)]">{failed > 1 ? `${failed} times today` : shortWhen(last.created_at)}</span></span>} />)}</Rows>}
                    {failing.length > FEW && <Button size="sm" variant="ghost" onClick={() => onGo('runs', { status: 'failed', time: '1d' })}>See all failed runs of today</Button>}
                    {stopped.length > 0 && <Rows>{stopped.slice(0, FEW).map(({ flow, reason, needsYes }) => <Row key={flowId(flow)} title={flow.name} text={reason} place={flowPlace(flow)} onOpen={() => onOpen(flow)}
                        icon={<CircleAlert className="h-4 w-4 shrink-0" color="var(--status-warning)" aria-label="Cannot start" />}
                        action={needsYes && <Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => onToggle(flow, true)}>Review</Button>} />)}</Rows>}
                    {stopped.length > FEW && <Button size="sm" variant="ghost" onClick={() => onGo('workflows', { status: 'problems' })}>See all that need attention</Button>}
                </div>}
        </Part>

        <div className="grid grid-cols-1 gap-xl xl:grid-cols-2">
            <Part title="Running now" more={running.length > FEW ? { text: `See all ${running.length}`, onClick: () => onGo('runs', { status: 'running' }) } : undefined}>
                {running.length ? <Rows>{running.slice(0, FEW).map(run => <Row key={run.run_id} title={run.automation} place={runPlace(run)} text={`${statusWord(run.status)}, started by: ${startedBy(run.trigger?.kind)}`} onOpen={() => onGo('runs', { status: 'running', run: run.run_id })}
                    end={<span className="shrink-0 text-sm tabular-nums text-[var(--text-muted)]">{shortWhen(run.started_at ?? run.created_at)}</span>} />)}</Rows> : <p className="text-sm text-[var(--text-muted)]">Nothing runs at the moment.</p>}
            </Part>
            <Part title="Next by schedule">
                {next.length ? <Rows>{next.slice(0, FEW).map(({ flow, at }) => <Row key={flowId(flow)} title={flow.name} place={flowPlace(flow)} text={flow.description || 'No description'} onOpen={() => onOpen(flow)}
                    end={<span className="shrink-0 text-sm tabular-nums text-[var(--text-muted)]" title={new Date(at).toLocaleString()}>{ago(at)}</span>} />)}</Rows> : <p className="text-sm text-[var(--text-muted)]">No automation with a schedule is on.</p>}
            </Part>
        </div>

        {flows.length > 0 && <Part title="Automations" more={{ text: `See all ${flows.length}`, onClick: () => onGo('workflows') }}>
            <div className="grid grid-cols-1 gap-md md:grid-cols-2 xl:grid-cols-3">{recent.map(flow => <FlowCard key={flowId(flow)} flow={flow} place={placeOf?.(flow)} busy={busy} onOpen={onOpen} onToggle={onToggle} />)}</div>
        </Part>}
    </div>;
}
