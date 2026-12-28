import { useMemo, useRef, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import { EmptyState } from '@cluaiz/ui/feedback';
import { Clock3, History, ShieldCheck } from '@cluaiz/ui/icon';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import { DataTable, PeriodFilter, periodRange, type DataColumn } from '@cluaiz/ui/table';
import type { FlowRun } from '../../../api/engine/automation';
import type { Filters } from '../automationRoute';
import { FiltersInUse, LoadProblem, NARROW, NothingFound, SearchBox, TABLE, useWidth, type UsedFilter } from '../listParts';
import { PlaceLabel } from '../places/PlaceChooser';
import { placeName, placeOfRun, type Place } from '../places/places';
import { shortWhen, when } from '../RunStatusBadge';
import { waitText } from '../runs/runColumns';
import { periodOf, periodParam, timeText } from '../runs/runFilters';
import { ApprovalCard } from './ApprovalCard';
import { ANSWERS, refusalOf, type Answer, type Ask, type Refusal } from './asks';

export interface ApprovalsPageProps {
    asks: Ask[]; /** Requests that wait in other places than the one on the page */ elsewhere: number;
    /** Runs at an approval step without a request in the Engine */ stuck: FlowRun[]; /** Runs that wait for a time or an event, not for the person */ others: number;
    asksError: string; onDecide: (ask: Ask, approved: boolean) => void;
    /** Failed runs, for History */
    failed: FlowRun[] | null; error: string; onAgain: () => void; onMore?: () => void; loadingMore: boolean;
    places: Place[]; all: boolean; filters: Filters; onFilter: (change: Filters) => void;
    onOpenRun: (runId: string) => void; onShowAll: () => void; onShowWaiting: () => void;
}

export function ApprovalsPage(props: ApprovalsPageProps) {
    const { filters, onFilter, asks, stuck } = props, tab = filters.tab === 'history' ? 'history' : 'waiting';
    return <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="shrink-0 border-b border-[var(--border-color)] px-md pt-xs">
            <Tabs variant="underline" size="sm" aria-label="Show" value={tab} items={[{ id: 'waiting', label: 'Waiting', badge: asks.length + stuck.length || undefined }, { id: 'history', label: 'History' }]}
                onChange={next => onFilter({ q: undefined, status: undefined, time: undefined, tab: next === 'history' ? next : undefined })} />
        </div>
        {tab === 'history' ? <Past {...props} /> : <Waiting {...props} />}
    </div>;
}

function Waiting({ asks, elsewhere, stuck, others, asksError, onDecide, places, all, onAgain, onOpenRun, onShowAll, onShowWaiting }: ApprovalsPageProps) {
    const nameOf = (ask: Ask) => ask.home === undefined ? undefined : places.find(place => place.home === ask.home)?.name;
    return <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl space-y-md p-md">
            {asksError && <LoadProblem small text={`The requests could not be read: ${asksError}`} onAgain={onAgain} />}
            {asks.map(ask => <ApprovalCard key={ask.item.id} ask={ask} place={all ? nameOf(ask) : undefined} onDecide={approved => onDecide(ask, approved)} onOpenRun={ask.run && (() => onOpenRun(ask.run!.run_id))} />)}
            {stuck.map(run => <article key={run.run_id} className="flex flex-wrap items-center gap-md rounded-[var(--radius-lg)] border border-[var(--border-color)] p-md">
                <div className="min-w-0 flex-1"><p className="font-medium text-[var(--text-primary)]">{run.automation}</p><p className="text-sm text-[var(--text-secondary)]">{waitText(run)} (the Engine has no open request for it)</p></div>
                <Button size="sm" variant="outline" onClick={() => onOpenRun(run.run_id)}>See the run</Button></article>)}
            {!asks.length && !stuck.length && !asksError && <EmptyState icon={<ShieldCheck />} title="Nothing waits for you"
                description="An automation asks here before it sends or changes something in another service or a database, and at each step that you marked for approval. It waits until you answer." />}
            {elsewhere > 0 && <div className="flex flex-wrap items-center gap-sm text-sm text-[var(--text-secondary)]"><ShieldCheck className="h-4 w-4" aria-hidden="true" />{elsewhere} more {elsewhere === 1 ? 'waits' : 'wait'} in other places.<Button size="sm" variant="ghost" onClick={onShowAll}>Show all places</Button></div>}
            {others > 0 && <div className="flex flex-wrap items-center gap-sm text-sm text-[var(--text-muted)]"><Clock3 className="h-4 w-4" aria-hidden="true" />{others} {others === 1 ? 'run waits' : 'runs wait'} for a time or an event and {others === 1 ? 'goes' : 'go'} on without you.<Button size="sm" variant="ghost" onClick={onShowWaiting}>See runs</Button></div>}
        </div>
    </div>;
}

type Row = { run: FlowRun; refusal: Refusal };
function Past({ failed, error, onAgain, onMore, loadingMore, places, all, filters, onFilter, onOpenRun }: ApprovalsPageProps) {
    const box = useRef<HTMLDivElement>(null), width = useWidth(box), narrow = width > 0 && width < NARROW, [now] = useState(() => Date.now());
    const answer = (filters.status ?? '') in ANSWERS ? filters.status as Answer : undefined;
    const rows = useMemo<Row[]>(() => {
        const words = (filters.q ?? '').toLowerCase().split(/\s+/).filter(Boolean), end = periodRange(periodOf(filters.time), now)?.to ?? Infinity;
        return (failed ?? []).flatMap(run => { const refusal = refusalOf(run); return refusal ? [{ run, refusal }] : []; })
            .filter(({ run, refusal }) => (!answer || refusal.answer === answer) && Date.parse(run.created_at) <= end
                && (text => words.every(word => text.includes(word)))(`${run.automation} ${placeName(run, places)} ${refusal.question} ${refusal.note ?? ''}`.toLowerCase()));
    }, [failed, filters, answer, places, now]);
    const used: UsedFilter[] = [
        ...(filters.q ? [{ label: `Search: ${filters.q}`, onRemove: () => onFilter({ q: undefined }) }] : []),
        ...(answer ? [{ label: ANSWERS[answer], onRemove: () => onFilter({ status: undefined }) }] : []),
        ...(periodOf(filters.time).kind !== 'any' ? [{ label: timeText(filters), onRemove: () => onFilter({ time: undefined }) }] : []),
    ];
    const clear = () => onFilter({ q: undefined, status: undefined, time: undefined });
    const columns = useMemo<DataColumn<Row>[]>(() => {
        const badge = ({ refusal }: Row) => <Badge size="sm" dot tone={refusal.answer === 'denied' ? 'danger' : refusal.answer === 'late' ? 'warning' : 'neutral'}>{ANSWERS[refusal.answer]}</Badge>;
        const asked = ({ refusal }: Row) => <span className="truncate text-[var(--text-primary)]" title={refusal.question}>{refusal.question}{refusal.note && <span className="text-[var(--text-muted)]"> Note: {refusal.note}</span>}</span>;
        const time = ({ refusal }: Row) => <span className="truncate tabular-nums text-[var(--text-secondary)]" title={when(refusal.at)}>{shortWhen(refusal.at)}</span>;
        if (narrow) return [{ id: 'row', label: 'Request', width: 300, render: row => <span className="flex w-full min-w-0 flex-col gap-xs"><span className="flex min-w-0 text-sm font-medium">{asked(row)}</span><span className="flex min-w-0 items-center gap-sm text-sm">{badge(row)}<span className="min-w-0 flex-1 truncate text-[var(--text-secondary)]">{row.run.automation}{all && `, ${placeName(row.run, places)}`}</span><span className="shrink-0">{time(row)}</span></span></span> }];
        return [
            { id: 'answer', label: 'Answer', width: 150, render: badge },
            { id: 'asked', label: 'What it asked', width: 340, render: asked },
            { id: 'automation', label: 'Automation', width: 180, render: ({ run }) => <span className="truncate text-[var(--text-secondary)]">{run.automation}</span> },
            ...(all ? [{ id: 'place', label: 'Place', width: 150, render: ({ run }: Row) => <PlaceLabel name={placeName(run, places)} personal={placeOfRun(run, places)?.home === null} /> }] : []),
            { id: 'when', label: 'When', width: 140, render: time },
        ];
    }, [narrow, all, places]);

    return <div ref={box} className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="shrink-0 space-y-sm border-b border-[var(--border-color)] px-md py-sm">
            <div className="flex flex-wrap items-center gap-sm">
                <SearchBox value={filters.q ?? ''} onChange={q => onFilter({ q: q || undefined })} placeholder="Search requests" />
                <Dropdown trigger="chip" size="sm" select="single" searchable={false} label="Answer" aria-label="Answer" badge={answer ? 1 : 0} value={answer ?? ''} onChange={value => onFilter({ status: value || undefined })}
                    options={[{ value: '', label: 'Any answer' }, ...Object.entries(ANSWERS).map(([value, label]) => ({ value, label }))]} />
                <PeriodFilter label="Asked" value={periodOf(filters.time)} now={now} onChange={period => onFilter({ time: periodParam(period) })} />
            </div>
            <FiltersInUse filters={used} onClear={clear} />
            <p className="text-sm text-[var(--text-muted)]">Requests that got no yes. An approved one is in the steps of its run.</p>
            {error && failed && <LoadProblem small text={error} onAgain={onAgain} />}
        </div>
        <DataTable<Row> aria-label="Past requests" className={TABLE} columns={columns} layout={narrow ? 'list' : 'table'} rowCount={rows.length} total={onMore ? null : rows.length} getRow={at => rows[at]} rowKey={row => row.run.run_id}
            listKey={JSON.stringify(filters)} onRowOpen={row => onOpenRun(row.run.run_id)} loading={!failed && !error} error={error && !failed && <LoadProblem text={error} onAgain={onAgain} />}
            empty={used.length ? <NothingFound what="requests" filters={used} onClear={clear} />
                : <EmptyState icon={<History />} title="No request was denied or missed" description="When you deny a request, or nobody answers it in time, the run ends and the request is listed here." />} />
        {failed && (failed.length > 0 || onMore) && <div className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-sm border-t border-[var(--border-color)] px-md py-xs">
            <span role="status" className="text-sm tabular-nums text-[var(--text-muted)]">{rows.length.toLocaleString()} found in {onMore ? 'the newest ' : ''}{failed.length.toLocaleString()} failed {failed.length === 1 ? 'run' : 'runs'}.{onMore ? ' Older ones are not searched yet.' : ''}</span>
            {onMore && <Button size="sm" variant="outline" disabled={loadingMore} onClick={onMore}>{loadingMore ? 'Reading…' : 'Search older runs'}</Button>}
        </div>}
    </div>;
}
