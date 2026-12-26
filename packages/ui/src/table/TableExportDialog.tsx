import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Braces, CircleCheck, FileSpreadsheet, FileText, TriangleAlert } from 'lucide-react';
import { Checkbox } from '../choice/Checkbox';
import { SelectableCard } from '../choice/SelectableCard';
import { Tabs } from '../navigation/Tabs';
import { Dialog, type DialogAction } from '../overlay/Dialog';
import { askFilePlace, type FilePlace } from './filePlace';
import { TABLE_TYPES, tableFile, type FileColumn, type TableFormat } from './tableFile';

/** Which rows go into the file */
export interface ExportScope<Row> {
    id: string;
    label: string;
    /** null: it is not known */
    count: number | null;
    /** Reads them page by page */
    rows: (signal: AbortSignal) => AsyncIterable<readonly Row[]>;
}

export interface TableExportDialogProps<Row> {
    open: boolean;
    onClose: () => void;
    title: string;
    /** The file name without its ending */
    fileName: string;
    /** The name of the sheet in Excel */
    sheetName: string;
    /** One and several of what a row is: ["lead", "leads"] */
    words: readonly [string, string];
    /** The first one is chosen at the start */
    scopes: readonly ExportScope<Row>[];
    /** Every column a file can have */
    columns: readonly FileColumn<Row>[];
    /** Ids of the columns the table shows now */
    shownColumns: readonly string[];
    /** The reason in words the user understands. Default: the message of the error. */
    problemText?: (error: unknown) => string;
}

type Phase =
    | { is: 'asking' }
    | { is: 'reading' | 'saving'; rows: number }
    | { is: 'done'; rows: number; size: number; place: FilePlace }
    | { is: 'failed'; why: string };

const FORMATS: { id: TableFormat; name: string; about: string; icon: ReactNode }[] = [
    { id: 'xlsx', name: 'Excel', about: '.xlsx', icon: <FileSpreadsheet size={16} aria-hidden="true" /> },
    { id: 'csv', name: 'CSV', about: 'For any table program', icon: <FileText size={16} aria-hidden="true" /> },
    { id: 'json', name: 'JSON', about: 'For other software', icon: <Braces size={16} aria-hidden="true" /> },
];
const say = (value: number) => value.toLocaleString();
const sizeText = (bytes: number) => (bytes < 1024 ? `${bytes} bytes` : bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/** Asks for the format, the rows and the columns, shows how far it is, and says that the file is there only when it is. */
export function TableExportDialog<Row>({ open, onClose, title, fileName, sheetName, words, scopes, columns, shownColumns, problemText = error => (error instanceof Error ? error.message : String(error)) }: TableExportDialogProps<Row>) {
    const [format, setFormat] = useState<TableFormat>('xlsx'), [scopeId, setScopeId] = useState(''), [which, setWhich] = useState<'shown' | 'all' | 'chosen'>('shown');
    const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set()), [phase, setPhase] = useState<Phase>({ is: 'asking' }), work = useRef<AbortController | null>(null);
    useEffect(() => { if (open) { setPhase({ is: 'asking' }); setScopeId(''); } }, [open]);
    useEffect(() => () => work.current?.abort(), []);

    const scope = scopes.find(one => one.id === scopeId) ?? scopes[0], shown = new Set(shownColumns), many = (count: number) => `${say(count)} ${words[count === 1 ? 0 : 1]}`;
    const taken = columns.filter(column => which === 'all' || (which === 'shown' ? shown : chosen).has(column.id));
    const busy = phase.is === 'reading' || phase.is === 'saving';

    const run = async () => {
        if (!scope || !taken.length || work.current) return;
        const stop = work.current = new AbortController();
        let place: FilePlace | null = null, file: Awaited<ReturnType<typeof tableFile<Row>>> | null = null;
        try {
            place = await askFilePlace(`${fileName}.${format}`, TABLE_TYPES[format]);
            if (!place) return;
            stop.signal.throwIfAborted();
            let rows = 0, drawn = performance.now();
            setPhase({ is: 'reading', rows });
            file = await tableFile(format, taken, sheetName);
            for await (const page of scope.rows(stop.signal)) {
                stop.signal.throwIfAborted();
                await file.add(page);
                setPhase({ is: 'reading', rows: rows += page.length });
                // Quick reads leave the browser no moment to draw how far it is or to take a click on Cancel
                if (performance.now() - drawn > 50) { await new Promise(done => setTimeout(done)); drawn = performance.now(); }
            }
            stop.signal.throwIfAborted();
            setPhase({ is: 'saving', rows });
            const made = await file.end();
            stop.signal.throwIfAborted();
            await place.write(made);
            setPhase({ is: 'done', rows, size: made.size, place });
        } catch (error) {
            await Promise.all([file?.stop(), place?.leave()]);
            setPhase(stop.signal.aborted ? { is: 'asking' } : { is: 'failed', why: problemText(error) });
        } finally { work.current = null; }
    };

    /** Closed while the save window is still open: nothing goes on unseen */
    const leave = () => { work.current?.abort(); onClose(); };
    const total = scope?.count ?? null, part = busy && total ? Math.min(1, phase.rows / total) : null;
    const actions: DialogAction[] = phase.is === 'done' ? [{ label: 'Done', onClick: onClose }]
        : busy ? [{ label: 'Cancel', variant: 'secondary', onClick: () => work.current?.abort(), disabled: phase.is === 'saving' }]
            : [{ label: 'Cancel', onClick: leave }, { label: phase.is === 'failed' ? 'Try again' : total === null ? 'Export' : `Export ${many(total)}`, onClick: () => void run(), disabled: !taken.length || total === 0 }];
    const heading = 'm-0 mb-sm text-sm font-semibold text-[var(--text-primary)]';

    return <Dialog open={open} onClose={leave} title={title} dismissible={!busy} actions={actions}>
        {phase.is === 'done' ? <div role="status" className="flex items-start gap-md">
            <CircleCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-[var(--status-success)]" />
            <div className="min-w-0 text-sm text-[var(--text-secondary)]"><b className="block text-base font-semibold text-[var(--text-primary)] [overflow-wrap:anywhere]">{phase.place.sure ? `${phase.place.name} is saved` : `${phase.place.name} was given to your downloads`}</b>{many(phase.rows)}, {sizeText(phase.size)}</div>
        </div> : busy ? <div className="space-y-sm">
            <div role="status" className="text-sm tabular-nums text-[var(--text-primary)]">{phase.is === 'saving' ? 'Writing the file' : `Reading ${words[1]}: ${say(phase.rows)}${total !== null ? ` of ${say(total)}` : ''}`}</div>
            <div role="progressbar" aria-label="Export" aria-valuemin={0} aria-valuemax={100} aria-valuenow={part === null ? undefined : Math.round(part * 100)} className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-tertiary)]">
                <div className={`h-full rounded-full bg-[var(--accent-color)] ${part === null ? 'w-1/3 animate-pulse' : ''}`} style={part === null ? undefined : { width: `${part * 100}%` }} />
            </div>
        </div> : <div className="space-y-lg">
            {phase.is === 'failed' && <div role="alert" className="flex items-start gap-sm text-sm text-[var(--text-primary)]"><TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--status-error)]" /><span>No file was written. {phase.why}</span></div>}
            <section><h3 className={heading}>Format</h3>
                <div role="group" aria-label="Format" className="grid grid-cols-3 gap-sm max-sm:grid-cols-1">{FORMATS.map(one => <SelectableCard key={one.id} selected={format === one.id} icon={one.icon} title={one.name} description={one.about} onClick={() => setFormat(one.id)} />)}</div></section>
            <section><h3 className={heading}>Rows</h3>
                <div role="group" aria-label="Rows" className="grid gap-sm">{scopes.map(one => <SelectableCard key={one.id} selected={scope?.id === one.id} title={one.label} description={one.count === null ? undefined : many(one.count)} onClick={() => setScopeId(one.id)} />)}</div></section>
            <section><h3 className={heading}>Columns</h3>
                <Tabs variant="segment" size="sm" fullWidth overflow={false} aria-label="Columns" value={which} onChange={next => { if (next === 'chosen' && !chosen.size) setChosen(new Set(taken.map(column => column.id))); setWhich(next); }}
                    items={[{ id: 'shown', label: 'As in the table' }, { id: 'all', label: `All ${columns.length}` }, { id: 'chosen', label: 'Choose' }]} />
                {which === 'chosen' && <div role="group" aria-label="Columns of the file" className="mt-sm grid max-h-48 grid-cols-2 gap-x-md overflow-y-auto">{columns.map(column => <label key={column.id} className="flex min-h-[var(--control-h-sm)] cursor-pointer items-center gap-sm text-sm text-[var(--text-primary)]">
                    <Checkbox checked={chosen.has(column.id)} onChange={() => setChosen(now => { const next = new Set(now); if (!next.delete(column.id)) next.add(column.id); return next; })} /><span className="min-w-0 truncate" title={column.label}>{column.label}</span></label>)}</div>}
                {!taken.length && <p role="alert" className="m-0 mt-sm text-sm text-[var(--status-error)]">Choose at least one column.</p>}</section>
        </div>}
    </Dialog>;
}
