import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Badge, Tag } from '@cluaiz/ui/display';
import { EmptyState, toast } from '@cluaiz/ui/feedback';
import { RefreshCw, Search, Users, X } from '@cluaiz/ui/icon';
import { PageBar } from '@cluaiz/ui/layout';
import { Tabs } from '@cluaiz/ui/navigation';
import { Drawer } from '@cluaiz/ui/overlay';
import { NO_SELECTION, isSelected, selectedCount, type TableSelection } from '@cluaiz/ui/table';
import type { FormAttempt, Lead, LeadChange, LeadForm } from '../../data/leadRecords.ts';
import type { WidgetSource } from '../../data/source.ts';
import { stageOf } from '../../data/leadStages.ts';
import { visitorName } from '../../data/visitorName.ts';
import { AskAi } from '../../shared/AskAi';
import { NotConnected } from '../../shared/NotConnected';
import { problemText } from '../../shared/problemText.ts';
import { TWO_PANES } from '../../shared/room.ts';
import { useNews, useNow, useSource, useWidth } from '../inbox/useInbox.ts';
import { AttemptDetail, LeadDetail } from './LeadDetail';
import { LeadsBoard } from './LeadsBoard';
import { LeadsSelection } from './LeadsSelection';
import { LeadsTools, type ShowAs } from './LeadsTools';
import { LeadsWaiting } from './LeadsWaiting';
import { PagedTable } from './PagedTable';
import { attemptColumns, leadName, narrowAttempts, narrowColumns, tableColumns } from './leadCells';
import { ALL_FORMS, EVERY_LEAD, boardStages, filterFields, isNarrowed, leadsQuery, toggleFilter, viewsFor, type LeadsChoice, type PageView } from './leadsQuery.ts';
import { useAttemptList, useColumnChoice, useForms, useLeadCounts, useLeadList, useListState, useStageLists } from './useLeads.ts';
import { useExport, useLeadChanges } from './useLeadChanges.ts';

export interface LeadsPageProps {
    /** Opens the chat of a lead in the Inbox */
    onOpenChat?: (sessionId: string) => void;
    onOpenInstall?: () => void;
    /** Open this lead, for example from its chat */
    startLeadId?: string;
    /** The view to begin with, for example from the Overview */
    startView?: PageView;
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

function Leads({ source, forms, formsKnown, formsFailed, onFormsAgain, userId, readOnly = false, onOpenChat, onOpenInstall, startLeadId, startView }: LeadsPageProps & { source: WidgetSource; forms: LeadForm[]; formsKnown: boolean; formsFailed: boolean; onFormsAgain(): void }) {
    const me = source.sampleUser ?? userId ?? null, now = useNow(source), box = useRef<HTMLDivElement>(null), width = useWidth(box), narrow = width > 0 && width < TWO_PANES, wide = width >= 1000;
    const [choice, setChoice] = useState<LeadsChoice>(() => ({ ...EVERY_LEAD, view: startView ?? 'all', form: startLeadId || startView ? ALL_FORMS : forms.find(form => !form.removed)?.id ?? ALL_FORMS })), [showAs, setShowAs] = useState<ShowAs>('table');
    const [opened, setOpened] = useState<Opened | null>(null), [selection, setSelection] = useState<TableSelection>(NO_SELECTION), [round, setRound] = useState(0);
    const form = forms.find(one => one.id === choice.form) ?? null, unfinished = choice.view === 'unfinished', board = showAs === 'board' && form !== null && !unfinished && !narrow;
    const today = new Date(now).toDateString();
    const fields = useMemo(() => filterFields(form, now), [form, today]); // eslint-disable-line react-hooks/exhaustive-deps
    const query = useMemo(() => leadsQuery(choice, fields), [choice, fields]);
    const list = useLeadList(source, unfinished || board ? null : query), attempts = useAttemptList(source, useMemo(() => (unfinished ? { view: 'all', filters: [], search: '', sort: null, ...(form && { form_id: form.id }) } : null), [unfinished, form]));
    const leadState = useListState(list), attemptState = useListState(attempts), state = unfinished ? attemptState : leadState;
    const stages = useMemo(() => (form ? boardStages(form, choice.filters) : []), [form, choice.filters]), { lists, version } = useStageLists(source, board ? query : null, stages);
    const formCounts = useLeadCounts(source, useMemo(() => leadsQuery({ ...choice, form: ALL_FORMS, filters: {}, view: unfinished ? 'all' : choice.view }, []), [choice, unfinished]), 'form', round);
    const stageCounts = useLeadCounts(source, board ? query : null, 'stage', round);
    const [kept, keep] = useColumnChoice(choice.form), narrowed = isNarrowed(choice);
    const columns = useMemo(() => (narrow ? narrowColumns(form, forms) : tableColumns(form, forms, me, now, formsKnown)), [narrow, form, forms, formsKnown, me, now]);
    const unfinishedColumns = useMemo(() => (narrow ? narrowAttempts(forms, now) : attemptColumns(forms, now)), [narrow, forms, now]);

    useEffect(() => {
        if (!startLeadId) return;
        const stop = new AbortController();
        source.lead(startLeadId, stop.signal).then(({ lead }) => { if (!stop.signal.aborted) setOpened({ kind: 'lead', lead }); }, error => { if (!stop.signal.aborted) toast.error(problemText(error)); });
        return () => stop.abort();
    }, [source, startLeadId]);

    const again = () => { setRound(one => one + 1); for (const one of [list, attempts, ...lists.values()]) void one?.check(); };
    const live = useNews(source, (events, reset) => { if (reset || events.some(event => event.lead_id || event.form_id)) again(); });
    const { busy, changeOne, changeMany } = useLeadChanges(source, () => setRound(one => one + 1)), { exporting, run } = useExport(source);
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
    const title = lead ? leadName(lead).text : opened?.kind === 'attempt' ? visitorName(opened.attempt).text : '', close = () => setOpened(null);
    const detail = lead ? <LeadDetail key={lead.id} source={source} lead={lead} forms={forms} me={me} now={now} readOnly={readOnly} busy={busy} round={round} knownTags={knownTags} onChange={wanted => void change(lead, wanted)} onOpenChat={onOpenChat} />
        : opened?.kind === 'attempt' ? <AttemptDetail attempt={opened.attempt} forms={forms} now={now} onOpenChat={onOpenChat} /> : null;
    const reset = () => pick({ view: 'all', search: '', filters: {}, sort: null });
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
                    <LeadsTools choice={choice} onChoice={next => { setChoice(next); if (next.form !== choice.form) close(); }} forms={forms} counts={formCounts} fields={fields} columns={unfinished ? unfinishedColumns : columns} hidden={kept.hidden} onHidden={hidden => keep({ hidden })}
                        showAs={board ? 'board' : 'table'} onShowAs={next => { setShowAs(next); setSelection(NO_SELECTION); }} board={formsKnown} narrow={narrow} exporting={exporting} onExport={() => void run(query, form, { covers: () => true, count: shownTotal }, now)} />
                    {!board && !unfinished && !narrow && <LeadsSelection selection={selection} onSelection={setSelection} total={total} loaded={leadState?.count ?? 0} form={form} me={me} knownTags={knownTags} readOnly={readOnly}
                        onChange={changeSelected} onExport={() => void run(query, form, { covers, count: picked }, now)} />}
                </div>
                {formsFailed && <div role="alert" className="flex shrink-0 items-center justify-between gap-sm border-b border-[var(--border-color)] px-md py-sm text-sm text-[var(--text-primary)]">The forms could not be read, so only what every lead has is shown.<Button size="sm" variant="outline" onClick={onFormsAgain}>Try again</Button></div>}
                <div className="flex shrink-0 flex-wrap items-center gap-sm border-b border-[var(--border-color)] px-md py-xs">
                    <Tabs variant="pill" size="sm" className="max-w-full" aria-label="View" value={choice.view} onChange={view => { pick({ view: view as PageView }); close(); }} items={viewsFor(formsKnown).map(({ id, label }) => ({ id, label }))} />
                    {!unfinished && fields.flatMap(field => field.choices.filter(one => choice.filters[field.field]?.includes(one.id)).map(one => <Tag key={`${field.field}:${one.id}`} size="sm" removeLabel={`Remove the filter ${field.label}: ${one.label}`} onRemove={() => pick({ filters: toggleFilter(choice.filters, field, one.id) })}>{field.label}: {one.label}</Tag>))}
                    {!board && state && state.fresh > 0 && <Button size="sm" variant="outline" className="ml-auto" onClick={() => (unfinished ? attempts : list)?.showNew()}>Show {state.fresh.toLocaleString()}{state.freshIsLeast ? '+' : ''} new</Button>}
                </div>
                <div className="flex min-h-0 min-w-0 flex-1">
                    {board ? <LeadsBoard form={form} stages={stages} lists={lists} version={version} counts={Object.keys(stageCounts).length ? stageCounts : EMPTY} me={me} now={now} openId={openId} onOpen={one => setOpened({ kind: 'lead', lead: one })}
                        onMove={readOnly || busy ? undefined : (one, to) => void change(one, { stage: to })} />
                        : unfinished ? <PagedTable<FormAttempt> aria-label="Forms that were not sent" list={attempts} state={attemptState} narrow={narrow} columns={unfinishedColumns} activeKey={openId} listKey={`unfinished ${choice.form}`} onOpen={attempt => setOpened({ kind: 'attempt', attempt })}
                            onReset={() => pick({ view: 'all' })} empty={<EmptyState icon={<Users />} title="No unfinished form" description="Every visitor who opened a form has sent it." />} />
                        : <PagedTable<Lead> aria-label="Leads" list={list} state={leadState} narrow={narrow} columns={columns} hiddenColumns={narrow ? undefined : kept.hidden} widths={narrow ? undefined : kept.widths} onWidthsChange={widths => keep({ widths })}
                            sort={choice.sort && { column: choice.sort.field, direction: choice.sort.dir }} onSortChange={({ column, direction }) => pick({ sort: { field: column, dir: direction } })} selection={narrow ? undefined : selection} onSelectionChange={setSelection}
                            selectLabel={one => `Select ${leadName(one).text}`} activeKey={openId} listKey={JSON.stringify(query)} onOpen={one => setOpened({ kind: 'lead', lead: one })} empty={empty} onReset={() => setChoice(EVERY_LEAD)} />}
                    {wide && detail && <aside aria-label="Details" className="flex w-[360px] shrink-0 flex-col border-l border-[var(--border-color)]">
                        <div className="flex h-10 shrink-0 items-center gap-sm border-b border-[var(--border-color)] px-md"><h2 className="m-0 min-w-0 flex-1 truncate text-base font-semibold text-[var(--text-primary)]">{title}</h2><IconButton size="sm" aria-label="Close the details" onClick={close}><X size={16} /></IconButton></div>
                        <div className="min-h-0 flex-1 overflow-y-auto">{detail}</div></aside>}
                    {!wide && <Drawer open={detail !== null} onClose={close} title={title}><div className="-m-lg">{detail}</div></Drawer>}
                </div></>}
        </div>
    </>;
}
