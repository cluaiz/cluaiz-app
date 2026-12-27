import { useMemo, useRef, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { EmptyState } from '@cluaiz/ui/feedback';
import { History } from '@cluaiz/ui/icon';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import { DataTable, PeriodFilter } from '@cluaiz/ui/table';
import type { FlowRun, FlowSummary } from '../../../api/engine/automation';
import type { Filters } from '../automationRoute';
import { FiltersInUse, LoadProblem, NARROW, NothingFound, SearchBox, WIDE, useWidth, type UsedFilter } from '../listParts';
import { TRIGGER_KINDS } from '../model/kinds';
import { placeName, type Place } from '../places/places';
import { ActivityTab } from './ActivityTab';
import { RunDetail } from './RunDetail';
import { SidePane } from './SidePane';
import { narrowRunColumns, runColumns } from './runColumns';
import { STATUS_FILTERS, autoOf, autoParam, coverage, filterRuns, inApp, periodOf, periodParam, startedBy, timeText } from './runFilters';

export interface RunsPageProps {
    runs: FlowRun[] | null; error: string; flows: FlowSummary[]; places: Place[];
    /** Every place is shown: rows and choices name their place */
    all: boolean; home: string | null; placeOf?: (flow: FlowSummary) => string;
    busy: string | null; filters: Filters; onFilter: (change: Filters) => void;
    onAgain: () => void; onMore?: () => void; loadingMore: boolean;
    onRerun: (record: FlowRun, step: string) => void; onStop: (record: FlowRun) => void; onOpenAutomation: (record: FlowRun) => void;
    onSeeAutomations: () => void;
    /** What a run asks the person now */
    asksOf?: (record: FlowRun) => React.ReactNode;
}

/** Runs of the automations, and Activity: everything the AI did, day by day */
export function RunsPage(props: RunsPageProps) {
    const { filters, onFilter } = props, tab = filters.tab === 'activity' ? 'activity' : 'runs';
    return <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="shrink-0 border-b border-[var(--border-color)] px-md pt-xs">
            {/* Each tab has its own filters */}
            <Tabs variant="underline" size="sm" aria-label="Show" value={tab} items={[{ id: 'runs', label: 'Runs' }, { id: 'activity', label: 'Activity' }]}
                onChange={next => onFilter({ q: undefined, status: undefined, trigger: undefined, auto: undefined, time: undefined, what: undefined, run: undefined, tab: next === 'activity' ? next : undefined })} />
        </div>
        {tab === 'activity' ? <ActivityTab places={props.places} all={props.all} home={props.home} filters={filters} onFilter={onFilter} /> : <Runs {...props} />}
    </div>;
}

function Runs({ runs, error, flows, places, all, placeOf, busy, filters, onFilter, onAgain, onMore, loadingMore, onRerun, onStop, onOpenAutomation, onSeeAutomations, asksOf }: RunsPageProps) {
    const box = useRef<HTMLDivElement>(null), width = useWidth(box), narrow = width > 0 && width < NARROW, [now] = useState(() => Date.now());
    const app = inApp(filters, now), auto = autoOf(filters.auto);
    const shown = useMemo(() => filterRuns(runs ?? [], filters, now, run => placeName(run, places)), [runs, filters, now, places]);
    const columns = useMemo(() => (narrow ? narrowRunColumns : runColumns)(all ? places : null), [narrow, all, places]);
    const autos = useMemo(() => [{ value: '', label: 'Any automation' }, ...[...flows].sort((a, b) => a.name.localeCompare(b.name)).map(flow => ({ value: autoParam(flow), label: flow.name, ...(placeOf && { description: placeOf(flow) }) }))], [flows, placeOf]);
    const triggers = useMemo(() => [{ value: '', label: 'Any start' }, ...Object.keys(TRIGGER_KINDS).map(kind => ({ value: kind, label: startedBy(kind) }))], []);
    const status = STATUS_FILTERS.find(item => item.value === filters.status);
    const used: UsedFilter[] = [
        ...(filters.q ? [{ label: `Search: ${filters.q}`, onRemove: () => onFilter({ q: undefined }) }] : []),
        ...(auto ? [{ label: auto.name, onRemove: () => onFilter({ auto: undefined }) }] : []),
        ...(status ? [{ label: status.label, onRemove: () => onFilter({ status: undefined }) }] : []),
        ...(filters.trigger ? [{ label: `Started by: ${startedBy(filters.trigger)}`, onRemove: () => onFilter({ trigger: undefined }) }] : []),
        ...(periodOf(filters.time).kind !== 'any' ? [{ label: timeText(filters), onRemove: () => onFilter({ time: undefined }) }] : []),
    ];
    const clear = () => onFilter({ q: undefined, auto: undefined, status: undefined, trigger: undefined, time: undefined });
    const listed = runs?.find(run => run.run_id === filters.run), title = listed?.automation ?? 'Run';
    const more = onMore && <Button size="sm" variant="outline" disabled={loadingMore} onClick={onMore}>{loadingMore ? 'Reading…' : app ? 'Search older runs' : 'Show older runs'}</Button>;

    return <div ref={box} className="flex min-h-0 min-w-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="shrink-0 space-y-sm border-b border-[var(--border-color)] px-md py-sm">
                <div className="flex flex-wrap items-center gap-sm">
                    <SearchBox value={filters.q ?? ''} onChange={q => onFilter({ q: q || undefined })} placeholder={narrow ? 'Search runs' : 'Search name, place, step or error'} />
                    <Dropdown trigger="chip" size="sm" select="single" label="Automation" aria-label="Automation" badge={auto ? 1 : 0} value={filters.auto ?? ''} options={autos} onChange={value => onFilter({ auto: value || undefined })} />
                    <Dropdown trigger="chip" size="sm" select="single" label="Status" aria-label="Status" badge={status ? 1 : 0} value={filters.status ?? ''} searchable={false}
                        options={[{ value: '', label: 'Any status' }, ...STATUS_FILTERS.map(({ value, label }) => ({ value, label }))]} onChange={value => onFilter({ status: value || undefined })} />
                    <Dropdown trigger="chip" size="sm" select="single" label="Started by" aria-label="Started by" badge={filters.trigger ? 1 : 0} value={filters.trigger ?? ''} searchable={false} options={triggers} onChange={value => onFilter({ trigger: value || undefined })} />
                    <PeriodFilter label="Started" value={periodOf(filters.time)} onChange={period => onFilter({ time: periodParam(period) })} now={now} />
                </div>
                <FiltersInUse filters={used} onClear={clear} />
                {error && runs && <LoadProblem small text={`The newest runs could not be read: ${error}`} onAgain={onAgain} />}
            </div>
            <DataTable<FlowRun> aria-label="Runs" className="min-h-0 flex-1" columns={columns} layout={narrow ? 'list' : 'table'} rowCount={shown.length} total={onMore ? null : shown.length}
                getRow={at => shown[at]} rowKey={run => run.run_id} activeKey={filters.run} listKey={JSON.stringify({ ...filters, run: undefined })} onRowOpen={run => onFilter({ run: run.run_id })}
                loading={!runs && !error} error={error && !runs && <LoadProblem text={error} onAgain={onAgain} />}
                empty={used.length ? <NothingFound what="runs" filters={used} onClear={clear} />
                    : <EmptyState icon={<History />} title="No runs yet" description="Each time an automation runs, it is listed here with its steps, how long it took and what went wrong." action={<Button size="sm" variant="outline" onClick={onSeeAutomations}>See automations</Button>} />} />
            {runs && (runs.length > 0 || onMore) && <div className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-sm border-t border-[var(--border-color)] px-md py-xs">
                <span role="status" className="text-sm tabular-nums text-[var(--text-muted)]">{coverage(shown.length, runs.length, Boolean(onMore), app)}</span>{more}
            </div>}
        </div>
        {filters.run && <SidePane wide={width >= WIDE} title={title} onClose={() => onFilter({ run: undefined })}>
            <RunDetail runId={filters.run} listed={listed} placeText={run => placeName(run, places)} busy={Boolean(busy)} onRerun={onRerun} onStop={onStop} onOpenAutomation={onOpenAutomation} actions={listed && asksOf?.(listed)} />
        </SidePane>}
    </div>;
}
