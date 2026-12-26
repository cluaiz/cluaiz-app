import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { SelectableCard } from '@cluaiz/ui/choice';
import { Badge, CardGrid } from '@cluaiz/ui/display';
import { EmptyState } from '@cluaiz/ui/feedback';
import { Field } from '@cluaiz/ui/form';
import { Check, ChartColumn, Copy, Download, FileChartColumn, MoreHorizontal, Pencil, Plus, Printer, RotateCcw, Trash2 } from '@cluaiz/ui/icon/lucide';
import { Input } from '@cluaiz/ui/input';
import { PageBar } from '@cluaiz/ui/layout';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dialog } from '@cluaiz/ui/overlay';
import { Dropdown } from '@cluaiz/ui/select';
import { PeriodFilter, TableExportDialog, periodText } from '@cluaiz/ui/table';
import type { WidgetSource } from '../../data/source.ts';
import { AskAi } from '../../shared/AskAi';
import { NotConnected } from '../../shared/NotConnected';
import { problemText } from '../../shared/problemText.ts';
import { useNow, useSource, useWidth } from '../inbox/useInbox.ts';
import { useForms } from '../leads/useLeads.ts';
import { BlockCard, type ReadEnd } from './BlockCard';
import { BlockEditor } from './BlockEditor';
import { PrintReport } from './PrintReport';
import { ReportFilters, useFilterChoices } from './ReportFilters';
import type { Target } from './measures.ts';
import { Reader } from './reader.ts';
import { FILE_COLUMNS, SHOWN_COLUMNS, fileName, fileRows, type FileRow } from './reportFile.ts';
import { MOST_BLOCKS, blockTitle, daysOf, makeBlock, newId, spanOf, startingReports, type Block, type ReportDoc } from './reportShape.ts';
import { copyReport, freeName } from './reportStore.ts';
import { useBook } from './useBook.ts';

export interface ReportsPageProps {
    userId?: string;
    /** Under this name the reports are kept on this computer: one for each widget */
    keepIn: string;
    /** Every number leads to what it counts */
    onOpen(target: Target): void;
    /** Where the level of the website analytics is chosen */
    onOpenLevel(): void;
    onOpenInstall(): void;
}

export function ReportsPage(props: ReportsPageProps) {
    const source = useSource();
    return source ? <Reports key={source.sample ? 'sample' : 'server'} {...props} source={source} keepIn={source.sample ? 'widget-reports:sample' : `widget-reports:${props.keepIn}`} /> : <PageBar title="Reports" />;
}

/** One reader for the page: the blocks share its answers. `round` makes a new one, which asks again. */
export function useReader(source: WidgetSource, me: string | null, round: number): Reader {
    const reader = useMemo(() => new Reader(source, me), [source, me, round]); // eslint-disable-line react-hooks/exhaustive-deps
    const latest = useRef(reader);
    useEffect(() => { const before = latest.current; latest.current = reader; if (before !== reader) before.stop(); }, [reader]);
    return reader;
}

const EMPTY = 'empty';

function Reports({ source, userId, keepIn, onOpen, onOpenLevel, onOpenInstall }: ReportsPageProps & { source: WidgetSource }) {
    const { reports, change } = useBook(keepIn), [openId, setOpenId] = useState(() => reports[0]?.id ?? ''), [editing, setEditing] = useState(false), [undo, setUndo] = useState<ReportDoc[]>([]);
    const [block, setBlock] = useState<{ block: Block; isNew: boolean } | null>(null), [asking, setAsking] = useState<'new' | 'rename' | 'delete' | 'export' | 'print' | null>(null), [round, setRound] = useState(0);
    const now = useNow(source), reader = useReader(source, source.sampleUser ?? userId ?? null, round), box = useRef<HTMLDivElement>(null), width = useWidth(box), narrow = width > 0 && width < 640;
    const report = reports.find(one => one.id === openId) ?? reports[0] ?? null, days = useMemo(() => (report ? daysOf(report.span, now) : daysOf({ kind: 'days', days: 30 }, now)), [report, new Date(now).toDateString()]); // eslint-disable-line react-hooks/exhaustive-deps
    const { forms } = useForms(source), choices = useFilterChoices(reader, days, forms);

    // When no block could be read, the server is the reason, and that is said once and not in every block
    const asked = JSON.stringify([report?.id, round, days, report?.filters]), [ends, setEnds] = useState<{ asked: string; of: Record<string, { end: ReadEnd; error?: unknown }> }>({ asked: '', of: {} });
    const mark = (id: string, end: ReadEnd, error?: unknown) => setEnds(old => ({ asked, of: { ...(old.asked === asked ? old.of : {}), [id]: { end, error } } }));
    const known = ends.asked === asked && report ? report.blocks.map(one => ends.of[one.id]) : [], broken = !editing && known.length > 0 && known.every(one => one && one.end !== 'read') ? known.find(one => one.end === 'failed') : undefined;

    const open = (id: string, edit = false) => { setOpenId(id); setEditing(edit); setUndo([]); };
    const put = (next: ReportDoc, step = false) => { if (step && report) setUndo(old => [...old.slice(-30), report]); change(reports.map(one => (one.id === next.id ? next : one))); };
    const back = () => { const last = undo[undo.length - 1]; if (!last) return; setUndo(undo.slice(0, -1)); put(last); };
    const add = (made: ReportDoc, edit: boolean) => { change([...reports, made]); open(made.id, edit); };
    const missing = startingReports().filter(one => !reports.some(known => known.id === one.id));

    return <>
        <PageBar title="Reports" actions={<>{source.sample && <Badge size="sm" tone="warning">{narrow ? 'Sample' : 'Sample data'}</Badge>}
            {report && (editing ? <>
                <IconButton size="sm" aria-label="Undo the last change" title="Undo" disabled={!undo.length} onClick={back}><RotateCcw aria-hidden="true" /></IconButton>
                {narrow ? <IconButton size="sm" aria-label="Add a block" title="Add a block" disabled={report.blocks.length >= MOST_BLOCKS} onClick={() => setBlock({ block: makeBlock('leads'), isNew: true })}><Plus aria-hidden="true" /></IconButton>
                    : <Button size="sm" variant="outline" disabled={report.blocks.length >= MOST_BLOCKS} onClick={() => setBlock({ block: makeBlock('leads'), isNew: true })}><Plus size={14} aria-hidden="true" />Add a block</Button>}
                <Button size="sm" onClick={() => setEditing(false)}><Check size={14} aria-hidden="true" />Done</Button></>
                : <>
                    {narrow ? <IconButton size="sm" aria-label="Edit the report" title="Edit" onClick={() => setEditing(true)}><Pencil aria-hidden="true" /></IconButton>
                        : <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil size={14} aria-hidden="true" />Edit</Button>}
                    <Dropdown trigger="icon" size="sm" icon={Download} label="Export" aria-label="Export" title="Export" align="end" options={[{ value: 'file', label: 'Excel, CSV or JSON', icon: Download, onSelect: () => setAsking('export') }, { value: 'print', label: 'Print or save as PDF', icon: Printer, onSelect: () => setAsking('print') }]} /></>)}
            {report && <Dropdown trigger="icon" size="sm" icon={MoreHorizontal} aria-label="More for this report" title="More" align="end" options={[
                { value: 'rename', label: 'Rename', icon: Pencil, onSelect: () => setAsking('rename') }, { value: 'copy', label: 'Make a copy', icon: Copy, onSelect: () => add(copyReport(report, reports), false) },
                { type: 'separator' }, { value: 'delete', label: 'Delete', icon: Trash2, danger: true, onSelect: () => setAsking('delete') }]} />}
            <AskAi /></>} />
        <div ref={box} className="flex min-h-0 flex-1 flex-col">
            {report && <div className="flex shrink-0 items-center gap-sm border-b border-[var(--border-color)] px-md">
                <div className="min-w-0 flex-1"><Tabs variant="underline" size="md" className="border-b-0" aria-label="Your reports" value={report.id} onChange={id => { if (id !== report.id) open(id); }} items={reports.map(one => ({ id: one.id, label: one.name }))} /></div>
                <IconButton size="sm" aria-label="New report" title="New report" onClick={() => setAsking('new')}><Plus aria-hidden="true" /></IconButton></div>}
            {!report ? <div className="flex flex-1 items-center justify-center"><EmptyState icon={<FileChartColumn />} title="No reports" description="Make one of your own, or bring back the ones for the start." action={<div className="flex flex-wrap justify-center gap-sm"><Button size="sm" onClick={() => setAsking('new')}>New report</Button>
                <Button size="sm" variant="outline" onClick={() => { const all = startingReports(); change(all); open(all[0].id); }}>Bring them back</Button></div>} /></div>
                : broken ? <NotConnected what="The numbers" failed error={broken.error as Error} onAgain={() => setRound(at => at + 1)} onOpenInstall={onOpenInstall} />
                : <div className="min-h-0 flex-1 overflow-y-auto"><div className="mx-auto flex max-w-6xl flex-col gap-lg p-lg">
                    <div className="flex flex-wrap items-center gap-sm">
                        <PeriodFilter label="Time of the report" now={now} value={report.span} onChange={period => put({ ...report, span: spanOf(period) }, editing)} />
                        <ReportFilters value={report.filters} choices={choices} onChange={filters => put({ ...report, filters }, editing)} /></div>
                    {report.blocks.length === 0 ? <EmptyState icon={<ChartColumn />} title="This report is empty" description="A block is one number, chart or table." action={<Button size="sm" onClick={() => { setEditing(true); setBlock({ block: makeBlock('leads'), isNew: true }); }}>Add a block</Button>} />
                        : <CardGrid key={report.id} aria-label={report.name} editing={editing} items={report.blocks.map(one => ({ ...one, label: blockTitle(one) }))} onItemsChange={items => put({ ...report, blocks: items.map(({ label: _label, ...one }) => one) }, true)}
                            tools={one => <><IconButton size="xs" aria-label={`Change ${one.label}`} title="Change" onClick={() => { const { label: _label, ...plain } = one; setBlock({ block: plain, isNew: false }); }}><Pencil aria-hidden="true" /></IconButton>
                                <IconButton size="xs" aria-label={`Copy ${one.label}`} title="Copy" onClick={() => { const at = report.blocks.findIndex(known => known.id === one.id), blocks = [...report.blocks]; blocks.splice(at + 1, 0, { ...blocks[at], id: newId() }); put({ ...report, blocks }, true); }}><Copy aria-hidden="true" /></IconButton></>}>
                            {one => <BlockCard block={one} reader={reader} days={days} filters={report.filters} span={report.span} onOpen={onOpen} onOpenLevel={onOpenLevel} onAgain={() => setRound(at => at + 1)} onRead={(end, error) => mark(one.id, end, error)} />}
                        </CardGrid>}
                    <p className="m-0 text-xs text-[var(--text-secondary)]">Your reports are kept on this computer. Other people of your team do not see them.</p>
                </div></div>}
        </div>
        {block && report && <BlockEditor block={block.block} isNew={block.isNew} reader={reader} days={days} filters={report.filters} choices={choices} onClose={() => setBlock(null)}
            onSave={next => { put({ ...report, blocks: block.isNew ? [...report.blocks, next] : report.blocks.map(one => (one.id === next.id ? next : one)) }, true); setBlock(null); }} />}
        {asking === 'new' && <NewReport reports={reports} missing={missing} onClose={() => setAsking(null)} onMake={made => { setAsking(null); add(made, made.blocks.length === 0); }} />}
        {asking === 'rename' && report && <NameDialog name={report.name} onClose={() => setAsking(null)} onSave={name => { put({ ...report, name: freeName(name, reports.filter(one => one.id !== report.id)) }); setAsking(null); }} />}
        {report && <Dialog open={asking === 'delete'} size="sm" tone="danger" onClose={() => setAsking(null)} title={`Delete "${report.name}"?`} description="The report goes away. Your chats, leads and numbers stay." actions={[{ label: 'Cancel', onClick: () => setAsking(null) },
            { label: 'Delete', danger: true, onClick: () => { const left = reports.filter(one => one.id !== report.id); setAsking(null); change(left); open(left[0]?.id ?? ''); } }]} />}
        {report && <TableExportDialog<FileRow> open={asking === 'export'} onClose={() => setAsking(null)} title={`Export "${report.name}"`} fileName={fileName(report.name, days)} sheetName={report.name} words={['number', 'numbers']} columns={FILE_COLUMNS} shownColumns={SHOWN_COLUMNS} problemText={problemText}
            scopes={[{ id: 'report', label: `${source.sample ? 'Sample data: ' : ''}${periodText(report.span)}`, count: null, rows: signal => fileRows(reader, report, days, signal) }]} />}
        {asking === 'print' && report && <PrintReport report={report} reader={reader} days={days} period={periodText(report.span)} sample={source.sample} onDone={() => setAsking(null)} />}
    </>;
}

function NewReport({ reports, missing, onMake, onClose }: { reports: ReportDoc[]; missing: ReportDoc[]; onMake(report: ReportDoc): void; onClose(): void }) {
    const [name, setName] = useState(''), [from, setFrom] = useState(EMPTY), begin = [...reports, ...missing], base = begin.find(one => one.id === from);
    const make = () => onMake(base ? copyReport(base, reports, name.trim() || base.name) : { id: newId(), name: freeName(name, reports), span: { kind: 'days', days: 30 }, filters: {}, blocks: [] });
    return <Dialog open onClose={onClose} title="New report" onSubmit={event => { event.preventDefault(); make(); }} actions={[{ label: 'Cancel', onClick: onClose }, { label: 'Make it', type: 'submit' }]}>
        <Field label="Name"><Input value={name} maxLength={80} placeholder={base ? freeName(base.name, reports) : freeName('New report', reports)} onChange={event => setName(event.target.value)} /></Field>
        <div role="radiogroup" aria-label="Begin with" className="mt-lg flex flex-col gap-sm"><span className="text-sm font-medium text-[var(--text-primary)]">Begin with</span>
            <SelectableCard role="radio" type="button" selected={from === EMPTY} title="An empty report" description="Add the blocks one by one" onClick={() => setFrom(EMPTY)} />
            <div className="grid gap-sm sm:grid-cols-2">{begin.map(one => <SelectableCard key={one.id} role="radio" type="button" selected={from === one.id} title={one.name} description={`${one.blocks.length} ${one.blocks.length === 1 ? 'block' : 'blocks'}`} onClick={() => setFrom(one.id)} />)}</div></div>
    </Dialog>;
}

function NameDialog({ name: old, onSave, onClose }: { name: string; onSave(name: string): void; onClose(): void }) {
    const [name, setName] = useState(old);
    return <Dialog open size="sm" onClose={onClose} title="Rename the report" onSubmit={event => { event.preventDefault(); if (name.trim()) onSave(name); }} actions={[{ label: 'Cancel', onClick: onClose }, { label: 'Rename', type: 'submit', disabled: !name.trim() }]}>
        <Field label="Name"><Input value={name} maxLength={80} onChange={event => setName(event.target.value)} /></Field></Dialog>;
}
