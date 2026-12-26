import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import { EmptyState, toast } from '@cluaiz/ui/feedback';
import { ChevronLeft, ChevronRight, RefreshCw, Search, Users, X } from '@cluaiz/ui/icon';
import { PageBar } from '@cluaiz/ui/layout';
import { Drawer } from '@cluaiz/ui/overlay';
import { NO_SELECTION, TableExportDialog, isSelected, monthBeside, monthWords, periodRange, periodText, selectedCount, type ExportScope, type TableSelection } from '@cluaiz/ui/table';
import type { FormAttempt, Lead, LeadChange, LeadForm } from '../../data/leadRecords.ts';
import type { WidgetSource } from '../../data/source.ts';
import { stageOf } from '../../data/leadStages.ts';
import { visitorName } from '../../data/visitorName.ts';
import { AskAi } from '../../shared/AskAi';
import { NotConnected } from '../../shared/NotConnected';
import { problemText } from '../../shared/problemText.ts';
import { TWO_PANES } from '../../shared/room.ts';
import { dayName } from '../inbox/inboxText.ts';
import { useNews, useNow, useSource, useWidth } from '../inbox/useInbox.ts';
import { AttemptDetail, LeadDetail } from './LeadDetail';
import { LeadsBoard } from './LeadsBoard';
import { LeadsSelection } from './LeadsSelection';
import { exportName, fileColumns, scopeOf } from './exportLeads.ts';
import { LeadsTools, type ShowAs } from './LeadsTools';
import { FilterSheet, LeadsFilters, LeadsViews } from './LeadsViews';
import { LeadsWaiting } from './LeadsWaiting';
import { PagedTable } from './PagedTable';
import { attemptColumns, leadName, narrowAttempts, narrowColumns, tableColumns } from './leadCells';
import { ALL_FORMS, EVERY_LEAD, boardStages, dayAfter, filterFields, isNarrowed, leadsQuery, timeIn, turned, type LeadsChoice, type PageView } from './leadsQuery.ts';
import { useAttemptList, useColumnChoice, useForms, useLeadCounts, useLeadList, useListState, useSavedViews, useStageLists } from './useLeads.ts';
import { useLeadChanges } from './useLeadChanges.ts';

export interface LeadsPageProps {
    /** Opens the chat of a lead in the Inbox */
    onOpenChat?: (sessionId: string) => void;
    onOpenInstall?: () => void;
    /** Open this lead, for example from its chat */
    startLeadId?: string;
    /** The view to begin with, for example from the Overview */
    startView?: PageView;
    /** With these days, this form and these filters, as far as they are known */
    startWith?: Partial<Pick<LeadsChoice, 'form' | 'period' | 'filters'>>;
    /** The signed-in member, for "You" and "Owner: me" */
    userId?: string;
    readOnly?: boolean;
}

export function LeadsPage(props: LeadsPageProps) {
    const source = useSource(), { forms, known, failed, again } = useForms(source);
    return source && forms ? <Leads {...props} source={source} forms={forms} formsKnown={known} formsFailed={failed} onFormsAgain={again} /> : <LeadsWaiting />;
}

const EMPTY: Record<string, number> = {};
type Opened = { kind: 'lead'; lead: Lead } | { kind: 'attempt'; attempt: FormAttempt };

function Leads({ source, forms, formsKnown, formsFailed, onFormsAgain, userId, readOnly = false, onOpenChat, onOpenInstall, startLeadId, startView, startWith }: LeadsPageProps & { source: WidgetSource; forms: LeadForm[]; formsKnown: boolean; formsFailed: boolean; onFormsAgain(): void }) {
    const me = source.sampleUser ?? userId ?? null, now = useNow(source), box = useRef<HTMLDivElement>(null), width = useWidth(box), narrow = width > 0 && width < TWO_PANES, wide = width >= 1000;
    const [choice, setChoice] = useState<LeadsChoice>(() => ({ ...EVERY_LEAD, view: startView ?? 'all', form: startLeadId || startView ? ALL_FORMS : forms.find(form => !form.removed)?.id ?? ALL_FORMS, ...startWith })), [showAs, setShowAs] = useState<ShowAs>('table');
    const [opened, setOpened] = useState<Opened | null>(null), [selection, setSelection] = useState<TableSelection>(NO_SELECTION), [round, setRound] = useState(0);
    const form = forms.find(one => one.id === choice.form) ?? null, unfinished = choice.view === 'unfinished', board = showAs === 'board' && form !== null && !unfinished && !narrow;
    const today = new Date(now).toDateString();
    const own = useSavedViews(), [seenTags, setSeenTags] = useState<readonly string[]>([]), [sheet, setSheet] = useState(false), [scopes, setScopes] = useState<ExportScope<Lead>[] | null>(null);
    const fields = useMemo(() => filterFields(form, now, [...new Set([...seenTags, ...(choice.filters.tags ?? [])])].sort(), me), [form, today, seenTags, choice.filters.tags, me]); // eslint-disable-line react-hooks/exhaustive-deps
    const came = useMemo(() => periodRange(choice.period, now), [choice.period, today]); // eslint-disable-line react-hooks/exhaustive-deps
    // The tags seen so far are part of the filters; a new one must not read the list again
    const made = leadsQuery(choice, fields, came), madeKey = JSON.stringify(made), query = useMemo(() => made, [madeKey]); // eslint-disable-line react-hooks/exhaustive-deps
    const list = useLeadList(source, unfinished || board ? null : query), attempts = useAttemptList(source, useMemo(() => (unfinished ? { view: 'all', filters: came ? [{ field: 'opened_at', op: 'range' as const, ...came }] : [], search: '', sort: null, ...(form && { form_id: form.id }) } : null), [unfinished, form, came]));
    const leadState = useListState(list), attemptState = useListState(attempts), state = unfinished ? attemptState : leadState;
    const stages = useMemo(() => (form ? boardStages(form, choice.filters) : []), [form, choice.filters]), { lists, version } = useStageLists(source, board ? query : null, stages);
    const formCounts = useLeadCounts(source, useMemo(() => leadsQuery({ ...choice, form: ALL_FORMS, filters: {}, view: unfinished ? 'all' : choice.view }, [], came), [choice, unfinished, came]), 'form', round);
    const stageCounts = useLeadCounts(source, board ? query : null, 'stage', round);
    const [kept, keep] = useColumnChoice(choice.form), narrowed = isNarrowed(choice);
    const columns = useMemo(() => (narrow ? narrowColumns(form, forms, came ? now : null) : tableColumns(form, forms, me, now, formsKnown, came !== null)), [narrow, form, forms, formsKnown, me, now, came]);
    const unfinishedColumns = useMemo(() => (narrow ? narrowAttempts(forms, now) : attemptColumns(forms, now)), [narrow, forms, now]);

    useEffect(() => {
        if (!startLeadId) return;
        const stop = new AbortController();
        source.lead(startLeadId, stop.signal).then(({ lead }) => { if (!stop.signal.aborted) setOpened({ kind: 'lead', lead }); }, error => { if (!stop.signal.aborted) toast.error(problemText(error)); });
        return () => stop.abort();
    }, [source, startLeadId]);

    const again = () => { setRound(one => one + 1); for (const one of [list, attempts, ...lists.values()]) void one?.check(); };
    const live = useNews(source, (events, reset) => { if (reset || events.some(event => event.lead_id || event.form_id)) again(); });
    const { busy, changeOne, changeMany } = useLeadChanges(source, () => setRound(one => one + 1));
    useEffect(() => { setSelection(NO_SELECTION); }, [query]);

    const listOf = (lead: Lead) => (board ? lists.get(stageOf(lead.stage, form).id) ?? null : list);
    const lead = opened?.kind === 'lead' ? opened.lead : null, openId = lead?.id ?? (opened?.kind === 'attempt' ? opened.attempt.id : null);
    const change = async (of: Lead, wanted: LeadChange, undo = false) => {
        const from = listOf(of), newest = await changeOne(of, wanted, from);
        if (!newest) return;
        setOpened(open => (open?.kind === 'lead' && open.lead.id === of.id ? { kind: 'lead', lead: newest } : open));
        const to = listOf(newest);
        if (!wanted.stage || newest.stage === of.stage) return;
        if (board && to && to !== from) { to.put(newest); await to.check(); to.showNew(); }
        if (!undo) toast.success(`${leadName(of).text} moved to ${stageOf(newest.stage, form).label}.`, { action: { label: 'Undo', variant: 'secondary', onClick: () => void change(newest, { stage: of.stage }, true) } });
    };
    const pick = (next: Partial<LeadsChoice>) => setChoice(old => ({ ...old, ...next }));
    const covers = (id: string) => isSelected(selection, id), total = state?.total ?? null, picked = selectedCount(selection, total);
    const changeSelected = (wanted: LeadChange) => {
        if (!list) return;
        const { sort: _sort, ...matching } = query, chosen = selection;
        void changeMany(chosen.mode === 'rows' ? { ids: [...chosen.keys] } : { matching, except: [...chosen.except] }, id => isSelected(chosen, id), wanted, list);
        setSelection(NO_SELECTION);
    };
    const boardTotal = Object.values(stageCounts).length ? stages.reduce((sum, stage) => sum + (stageCounts[stage.id] ?? 0), 0) : null, shownTotal = board ? boardTotal : total;
    const missing = !board && !narrowed && !forms.length && (state?.phase === 'unsupported' || state?.phase === 'error');
    const knownTags = useMemo(() => [...new Set([...(lead?.tags ?? []), ...Array.from({ length: Math.min(200, leadState?.count ?? 0) }, (_, at) => list?.row(at)?.tags ?? []).flat()])].sort(), [lead, leadState, list]);
    useEffect(() => { setSeenTags(old => (knownTags.every(tag => old.includes(tag)) ? old : [...new Set([...old, ...knownTags])].sort())); }, [knownTags]);
    const fileOf = useMemo(() => fileColumns(form, forms, me, formsKnown), [form, forms, me, formsKnown]);
    const openExport = async () => {
        const matching = scopeOf(source, 'matching', narrowed ? 'All that match the filters' : 'All leads', query, { covers: () => true, count: shownTotal }), list = [matching];
        if (picked !== 0) list.unshift(scopeOf(source, 'selected', 'Selected leads', query, { covers, count: picked }));
        const others = narrowed && JSON.stringify({ ...choice, period: null, sort: null }) !== JSON.stringify({ ...EVERY_LEAD, form: choice.form, period: null }), wider = leadsQuery({ ...EVERY_LEAD, form: choice.form, period: choice.period, sort: choice.sort }, [], came);
        if (others) list.push(scopeOf(source, 'wider', `${came ? `${periodText(choice.period)}: all` : 'All'} leads${form ? ` of “${form.name}”` : ''}, without the other filters`, wider, { covers: () => true, count: null }));
        setScopes(list);
        if (!others) return;
        const { total: all } = await source.leads({ ...wider, cursor: null, limit: 1 }).catch(() => ({ total: null }));
        setScopes(now => now && now.map(one => (one.id === 'wider' ? { ...one, count: all } : one)));
    };
    /** From the month on the screen to the one beside it */
    const month = choice.period.kind === 'month' ? choice.period.month : null, step = (by: number, Icon: typeof ChevronLeft) => {
        const to = month && monthBeside(month, by, now);
        return to ? <Button key={by} size="sm" variant="ghost" aria-label={`Go to ${monthWords(to)}`} onClick={() => pick({ period: { kind: 'month', month: to } })}>{by < 0 && <Icon size={14} aria-hidden="true" />}{monthWords(to, 'short')}{by > 0 && <Icon size={14} aria-hidden="true" />}</Button> : null;
    };
    const ways = month ? <>{step(-1, ChevronLeft)}{step(1, ChevronRight)}</> : null, turn = () => pick({ sort: turned(choice.sort) }), [before, setBefore] = useState<string | null>(null);
    const title = lead ? leadName(lead).text : opened?.kind === 'attempt' ? visitorName(opened.attempt).text : '', close = () => setOpened(null);
    const detail = lead ? <LeadDetail key={lead.id} source={source} lead={lead} forms={forms} me={me} now={now} readOnly={readOnly} busy={busy} round={round} knownTags={knownTags} onChange={wanted => void change(lead, wanted)} onOpenChat={onOpenChat} />
        : opened?.kind === 'attempt' ? <AttemptDetail attempt={opened.attempt} forms={forms} now={now} onOpenChat={onOpenChat} /> : null;
    const reset = () => pick({ view: 'all', search: '', filters: {}, sort: null, period: EVERY_LEAD.period });
    const empty = narrowed ? <EmptyState icon={<Search />} title="No lead found" description="Remove a filter or try another word." action={<Button size="sm" variant="outline" onClick={reset}>Show all</Button>} />
        : <EmptyState icon={<Users />} title="No leads yet" description={form ? `Nobody has sent the form “${form.name}” yet.` : 'A visitor who leaves a contact in the chat or sends a form is shown here.'} />;

    return <>
        <PageBar title="Leads" actions={<>
            {source.sample && <Badge size="sm" tone="warning">Sample data</Badge>}
            {!missing && !live && <IconButton size="sm" aria-label="Look for new leads" title="Look for new leads. This server does not send news by itself." onClick={again}><RefreshCw size={16} /></IconButton>}
            <AskAi /></>}>
            <span role="status" className="text-sm tabular-nums text-[var(--text-secondary)]">{shownTotal !== null && !missing ? shownTotal.toLocaleString() : ''}</span></PageBar>
        <div ref={box} className="flex min-h-0 min-w-0 flex-1 flex-col">
            {missing ? <NotConnected what="Leads" failed={state?.phase === 'error'} error={state?.error} onAgain={() => { list?.start(); if (formsFailed) onFormsAgain(); }} onOpenInstall={onOpenInstall} /> : <>
                <div className="relative shrink-0 border-b border-[var(--border-color)]">
                    <LeadsTools choice={choice} onChoice={next => { setChoice(next); if (next.form !== choice.form) close(); }} forms={forms} counts={formCounts} fields={fields} now={now} columns={unfinished ? unfinishedColumns : columns} hidden={kept.hidden} onHidden={hidden => keep({ hidden })}
                        showAs={board ? 'board' : 'table'} onShowAs={next => { setShowAs(next); setSelection(NO_SELECTION); }} board={formsKnown} room={narrow ? 'phone' : width < 860 ? 'tight' : 'wide'} onSheet={() => setSheet(true)} onExport={() => void openExport()} />
                    {!board && !unfinished && !narrow && <LeadsSelection selection={selection} onSelection={setSelection} total={total} loaded={leadState?.count ?? 0} form={form} me={me} knownTags={knownTags} readOnly={readOnly}
                        onChange={changeSelected} onExport={() => void openExport()} />}
                </div>
                {formsFailed && <div role="alert" className="flex shrink-0 items-center justify-between gap-sm border-b border-[var(--border-color)] px-md py-sm text-sm text-[var(--text-primary)]">The forms could not be read, so only what every lead has is shown.<Button size="sm" variant="outline" onClick={onFormsAgain}>Try again</Button></div>}
                <div className="flex shrink-0 items-center gap-sm border-b border-[var(--border-color)] px-md py-xs">
                    <LeadsViews choice={choice} onChoice={next => { setChoice(next); close(); }} formsKnown={formsKnown} own={own} />
                    {!board && state && state.fresh > 0 && <Button size="sm" variant="outline" className="shrink-0" onClick={() => (unfinished ? attempts : list)?.showNew()}>Show {state.fresh.toLocaleString()}{state.freshIsLeast ? '+' : ''} new</Button>}
                </div>
                <LeadsFilters choice={choice} onChoice={setChoice} fields={fields} own={own} />
                <div className="flex min-h-0 min-w-0 flex-1">
                    {board ? <LeadsBoard form={form} stages={stages} lists={lists} version={version} counts={Object.keys(stageCounts).length ? stageCounts : EMPTY} me={me} now={now} openId={openId} onOpen={one => setOpened({ kind: 'lead', lead: one })}
                        onMove={readOnly || busy ? undefined : (one, to) => void change(one, { stage: to })} />
                        : unfinished ? <PagedTable<FormAttempt> aria-label="Forms that were not sent" list={attempts} state={attemptState} narrow={narrow} columns={unfinishedColumns} activeKey={openId} listKey={`unfinished ${choice.form}`} onOpen={attempt => setOpened({ kind: 'attempt', attempt })}
                            onReset={() => pick({ view: 'all' })} empty={<EmptyState icon={<Users />} title="No unfinished form" description="Every visitor who opened a form has sent it." />} />
                        : <PagedTable<Lead> aria-label="Leads" list={list} state={leadState} narrow={narrow} columns={columns} hiddenColumns={narrow ? undefined : kept.hidden} widths={narrow ? undefined : kept.widths} onWidthsChange={widths => keep({ widths })}
                            sort={choice.sort && { column: choice.sort.field, direction: choice.sort.dir }} onSortChange={({ column, direction }) => pick({ sort: { field: column, dir: direction } })} selection={narrow ? undefined : selection} onSelectionChange={setSelection}
                            selectLabel={one => `Select ${leadName(one).text}`} activeKey={openId} listKey={JSON.stringify(query)} onOpen={one => setOpened({ kind: 'lead', lead: one })} empty={empty} onReset={() => setChoice(EVERY_LEAD)}
                            placeNote={one => { const at = timeIn(choice.sort, one); return at === null ? null : `${choice.sort?.field === 'created_at' ? 'came in' : 'last active'} ${dayName(at, now).replace(/^(Today|Yesterday)$/, word => word.toLowerCase())}`; }} atEnd={before !== null && before === JSON.stringify(turned(choice.sort))} onTurn={() => { setBefore(before !== null && before === JSON.stringify(turned(choice.sort)) ? null : JSON.stringify(choice.sort)); turn(); }} ways={ways} />}
                    {wide && detail && <aside aria-label="Details" className="flex w-[400px] shrink-0 flex-col border-l border-[var(--border-color)]">
                        <div className="flex h-10 shrink-0 items-center gap-sm border-b border-[var(--border-color)] px-md"><h2 className="m-0 min-w-0 flex-1 truncate text-base font-semibold text-[var(--text-primary)]">{title}</h2><IconButton size="sm" aria-label="Close the details" onClick={close}><X size={16} /></IconButton></div>
                        <div className="min-h-0 flex-1">{detail}</div></aside>}
                    {!wide && <Drawer open={detail !== null} onClose={close} title={title}><div className="-m-lg h-[calc(100%+2*var(--space-lg))]">{detail}</div></Drawer>}
                </div>
                <FilterSheet open={sheet && narrow} onClose={() => setSheet(false)} choice={choice} onChoice={setChoice} fields={fields} total={shownTotal} />
                <TableExportDialog<Lead> open={scopes !== null} onClose={() => setScopes(null)} title="Export leads" fileName={exportName(form, dayAfter(now, 0))} sheetName={form?.name ?? 'Leads'} words={['lead', 'leads']}
                    scopes={scopes ?? []} columns={fileOf} shownColumns={tableColumns(form, forms, me, now, formsKnown, came !== null).map(column => column.id).filter(id => !kept.hidden.includes(id))} problemText={problemText} /></>}
        </div>
    </>;
}
