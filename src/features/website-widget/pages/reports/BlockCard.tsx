import { useEffect, useState, type ReactNode } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { ChatChart, VisualBoundary, type ChartData } from '@cluaiz/ui/chat';
import { Badge, BarChart, BarList, Card, NumberTable, type BarChartItem, type BarListItem } from '@cluaiz/ui/display';
import { Skeleton } from '@cluaiz/ui/feedback';
import { ChartColumn, Table } from '@cluaiz/ui/icon/lucide';
import { useThemeStore } from '../../../../store/ui/useThemeStore';
import { compareText, isWhole, missingText, numberText } from './blockText.ts';
import { measureOf, placed, type Row, type Target } from './measures.ts';
import { readBlock, type BlockData, type Reader } from './reader.ts';
import { blockTitle, splitTitle, type Block, type BlockFilters, type Span } from './reportShape.ts';
import { share } from './reportText.ts';

export interface BlockRead { data: BlockData | null; error?: unknown; loading: boolean }
/** Reads one block. The numbers of the question before stay until the new ones are here. */
export function useBlock(reader: Reader, block: Block, days: { from: string; to: string }, filters: BlockFilters): BlockRead {
    const [state, setState] = useState<BlockRead>({ data: null, loading: true });
    const key = JSON.stringify([block.measure, block.split, block.compare, block.filters, days, filters]);
    useEffect(() => {
        let gone = false;
        setState(old => ({ ...old, loading: true }));
        readBlock(reader, block, days, filters).then(data => { if (!gone) setState({ data, loading: false }); }, error => { if (!gone) setState({ data: null, error, loading: false }); });
        return () => { gone = true; };
    }, [reader, key]); // eslint-disable-line react-hooks/exhaustive-deps
    // Another kind of question: the old numbers would be drawn as something they are not
    return state.data && state.data.split !== block.split ? { data: null, loading: true } : state;
}

export type ReadEnd = 'read' | 'missing' | 'failed';
export interface BlockCardProps {
    block: Block;
    reader: Reader;
    days: { from: string; to: string };
    filters: BlockFilters;
    onOpen(target: Target): void;
    /** The time as the user chose it: the list behind a number opens with it */
    span?: Span;
    /** Where the level of the website analytics is chosen */
    onOpenLevel(): void;
    onAgain(): void;
    /** For paper: nothing to press, and every row is there */
    paper?: boolean;
    /** How the reading ended. `missing`: the server does not count this. `failed`: it could not be read now. */
    onRead?(end: ReadEnd, error?: unknown): void;
}

const ROWS = 7;
/** What the pointer shows over a name that says less than there is */
const fullOf = (row: Row, cut: boolean) => (row.full && row.full !== row.label ? row.full : cut ? row.label : undefined);

/** The chart of the App in the form it reads */
function chartOf(block: Block, { rows = [], unit }: BlockData): ChartData {
    const scale = unit === 'duration' ? 1000 : 1, values = (read: (row: Row) => number | null | undefined) => rows.map(row => { const value = read(row); return value == null ? null : Math.round(value / scale); });
    // Begins at zero: a line that begins at 35 makes a small change look large
    return { kind: 'area', title: blockTitle(block), unit: unit === 'percent' ? '%' : unit === 'duration' ? 's' : '', axis: splitTitle[block.split], labels: rows.map(row => row.label),
        series: [{ name: measureOf(block.measure).label, values: values(row => row.value) }, ...(block.compare ? [{ name: 'Before', values: values(row => row.before) }] : [])] };
}

function Numbers({ block, data, onOpen }: { block: Block; data: BlockData; onOpen?: BlockCardProps['onOpen'] }) {
    const measure = measureOf(block.measure), rows = (data.rows ?? []).slice(0, measure.top), before = block.compare && !measure.now;
    return <NumberTable aria-label={blockTitle(block)} className={onOpen ? '' : 'max-h-none'} columns={[splitTitle[block.split], measure.column ?? measure.label, ...(before ? ['Before', 'Change'] : [])]} rows={rows.map(row => ({ id: row.id, onOpen: onOpen && row.target && (() => onOpen(row.target!)),
        cells: [<span dir="auto" title={fullOf(row, Boolean(measure.top && onOpen))} className={measure.top && onOpen ? 'line-clamp-1' : undefined}>{row.label}</span>, numberText(row.value, data.unit), ...(before ? [row.before == null ? 'Not known' : numberText(row.before, data.unit), compareText(row.value, row.before, measure)?.text ?? '-'] : [])] }))} />;
}

function Bars({ block, data, paper, onOpen }: { block: Block; data: BlockData; paper: boolean; onOpen: BlockCardProps['onOpen'] }) {
    const [all, setAll] = useState(false), measure = measureOf(block.measure), rows = (data.rows ?? []).slice(0, measure.top), shown = all || paper ? rows : rows.slice(0, ROWS);
    if (block.split === 'time' || block.split === 'hour') {
        const before = new Map(rows.map(row => [row.id, row.before]));
        const describe = ({ id, value, label }: BarChartItem, highest: boolean) => value === 0 && highest ? 'Nothing in this time' : <><b className="text-[var(--text-primary)]">{numberText(value, data.unit)}</b> {block.split === 'time' ? 'on' : 'from'} {label}{highest && ', the most'}{block.compare && before.get(id) != null && `, ${numberText(before.get(id)!, data.unit)} before`}</>;
        return <BarChart aria-label={blockTitle(block)} describe={describe} items={rows.map(({ id, label, value }) => ({ id, label, value }))} />;
    }
    const way = block.split === 'step', whole = isWhole(block.split, data.unit) ? rows.reduce((sum, row) => sum + row.value, 0) : 0;
    const items = shown.map((row, at): BarListItem => {
        const change = block.compare ? compareText(row.value, row.before, measure)?.text : undefined, number = numberText(row.value, data.unit);
        // The part of the step before, or the part of all: a number alone does not say whether it is much
        const part = data.unit !== 'count' ? undefined : way ? (at > 0 ? `${share(row.value, rows[at - 1].value)} of the step before` : undefined) : whole > 0 ? share(row.value, whole) : undefined;
        return { id: row.id, label: <span dir="auto" title={fullOf(row, Boolean(measure.top))} className={measure.top && !paper ? 'line-clamp-1' : undefined}>{row.label}</span>, value: row.value, text: [number, part, change?.toLowerCase()].filter(Boolean).join(', '), ...(!paper && row.target && { onOpen: () => onOpen(row.target!) }) };
    });
    return <><BarList items={items} max={data.unit === 'percent' ? 100 : way ? rows[0]?.value : whole > 0 ? whole : Math.max(0, ...rows.map(row => row.value))} />
        {rows.length > ROWS && !paper && <Button className="mt-sm self-start" size="sm" variant="ghost" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</Button>}</>;
}

/** One block of a report or of the Overview: a number, a chart or a table, and what is wrong when there is none */
export function BlockCard({ block, reader, days, filters, span, onOpen: openTarget, onOpenLevel, onAgain, paper = false, onRead }: BlockCardProps) {
    const { data, error, loading } = useBlock(reader, block, days, filters), measure = measureOf(block.measure), theme = useThemeStore(state => state.theme);
    const [asTable, setAsTable] = useState(false), title = blockTitle(block), number = block.split === 'none', table = block.form === 'table' || asTable, target = measure.target;
    const note = data?.ignored.length ? `This counts all ${data.ignored.map(one => `${one}s`).join(' and all ')}.` : null, some = Boolean(data?.rows?.length);
    const end: ReadEnd | null = error ? (missingText(error).again ? 'failed' : 'missing') : data ? 'read' : null;
    useEffect(() => { if (end !== null && !loading) onRead?.(end, error); }, [end, error, loading]); // eslint-disable-line react-hooks/exhaustive-deps
    // What waits at this moment has no days
    const onOpen = (to: Target) => openTarget(placed(to, { period: measure.now ? undefined : span, form: measure.follows(block.split).includes('form') ? block.filters?.form ?? filters.form : undefined }));
    let body: ReactNode;
    if (error) {
        const missing = missingText(error);
        body = <div className="text-sm text-[var(--text-secondary)]"><p className="m-0">{missing.text}</p>
            {!paper && missing.level && <Button className="mt-sm" size="sm" variant="outline" onClick={onOpenLevel}>Choose a level</Button>}
            {!paper && missing.again && <Button className="mt-sm" size="sm" variant="outline" onClick={onAgain}>Try again</Button>}</div>;
    } else if (!data) body = <Skeleton className={number ? 'h-9 w-24' : 'h-40'} />;
    else if (number) {
        const change = block.compare ? compareText(data.value, data.before, measure) : null;
        body = <><span className="text-3xl font-semibold leading-tight tabular-nums text-[var(--text-primary)]">{data.value == null ? <span className="text-lg">Nothing yet</span> : numberText(data.value, data.unit)}</span>
            {change && <span className="mt-xs"><Badge size="sm" tone={change.tone} title={data.before == null ? undefined : `${numberText(data.before, data.unit)} in as many days before`}>{change.text}</Badge></span>}
            {measure.now && <span className="mt-xs"><Badge size="sm">Right now</Badge></span>}</>;
    } else if (!some) body = <p className="m-0 text-sm text-[var(--text-secondary)]">Nothing in this time.</p>;
    else if (table) body = <Numbers block={block} data={data} onOpen={paper ? undefined : onOpen} />;
    else if (block.form === 'line' && !paper) { const chart = chartOf(block, data); body = <VisualBoundary value={chart.title} fallback={<Numbers block={block} data={data} onOpen={onOpen} />}><ChatChart frame={false} data={chart} themeKey={theme} /></VisualBoundary>; }
    else body = <Bars block={block} data={data} paper={paper} onOpen={onOpen} />;

    if (number) {
        const inside = <><span className="text-sm text-[var(--text-secondary)] [overflow-wrap:anywhere]" title={measure.says}>{title}</span>{body}{note && <span className="mt-xs text-xs text-[var(--text-secondary)]">{note}</span>}</>;
        return <Card padding="none" className="h-full" aria-busy={loading}>{target && !paper && !error && data
            ? <Button variant="bare" type="button" data-no-press onClick={() => onOpen(target)} className="state-layer flex h-full w-full cursor-pointer flex-col items-start rounded-[inherit] p-md text-left">{inside}</Button> : <div className="flex h-full flex-col items-start p-md">{inside}</div>}</Card>;
    }
    const swap = asTable ? 'Show the chart' : 'Show the numbers';
    return <Card padding="md" className="h-full" aria-busy={loading}>
        <div className="flex items-start gap-sm"><div className="min-w-0 flex-1"><h2 className="m-0 text-base font-semibold text-[var(--text-primary)] [overflow-wrap:anywhere]">{title}</h2><p className="m-0 text-xs text-[var(--text-secondary)]">{measure.says}{note && ` ${note}`}</p></div>
            {!paper && some && block.form !== 'table' && <IconButton size="xs" active={asTable} aria-label={`${swap}: ${title}`} title={swap} onClick={() => setAsTable(!asTable)}>{asTable ? <ChartColumn aria-hidden="true" /> : <Table aria-hidden="true" />}</IconButton>}</div>
        {some && measure.top && <p className="m-0 text-sm text-[var(--text-secondary)]">{data!.total !== undefined && <><b className="text-lg font-semibold tabular-nums text-[var(--text-primary)]">{numberText(data!.total, data!.unit)}</b> in all. </>}{data!.rows!.length > measure.top ? `The ${measure.top} most frequent ones, not all:` : 'The most frequent ones:'}</p>}
        <div className="flex min-w-0 flex-col">{body}</div>
    </Card>;
}
