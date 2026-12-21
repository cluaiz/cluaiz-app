import { Fragment, memo, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Lucide } from '@cluaiz/ui/icon';
import { IconButton } from '@cluaiz/ui/button';
import { CodeEditor } from '@cluaiz/ui/code';
import { Tooltip, toast } from '@cluaiz/ui/feedback';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';

export type DataMode = 'table' | 'json' | 'schema';
const MODES = [{ id: 'table' as const, label: 'Table' }, { id: 'json' as const, label: 'JSON' }, { id: 'schema' as const, label: 'Schema' }];
const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const short = (value: unknown) => typeof value === 'string' ? value : value === undefined ? '' : JSON.stringify(value);
const kindOf = (value: unknown) => value === null ? 'null' : Array.isArray(value) ? 'list' : typeof value === 'object' ? 'object' : typeof value;
const copy = (text: string, what: string) => { void navigator.clipboard.writeText(text).then(() => toast.success(`${what} copied`)); };
/** A field as the next step reads it, as n8n's drag-to-map gives `{{ $json.x }}`: `${{ steps.<id>.output.x }}` */
const expression = (base: string, path: (string | number)[]) =>
    `\${{ ${base}${path.map(part => typeof part === 'number' ? `[${part}]` : /^[A-Za-z_]\w*$/.test(part) ? `.${part}` : `[${JSON.stringify(part)}]`).join('')} }}`;
/** A reference dragged from the logs: a settings field takes it where its caret is (ExpressionHints) */
export const REFERENCE_TYPE = 'application/x-cluaiz-reference';
const valueAtPath = (value: unknown, path: (string | number)[]) => path.reduce<unknown>((at, part) => (at as Record<string | number, unknown> | null)?.[part], value);

/** What a field in the data gives: with a `base` (an output) the reference the next step reads it by, which a click copies
 * and a drag drops into any text field of a step's settings, as n8n maps a field by dragging it onto a parameter; without
 * one (a step's input, which no step can refer to) its value */
function fieldProps(base: string | undefined, path: (string | number)[], whole: unknown) {
    const text = () => base ? expression(base, path) : JSON.stringify(valueAtPath(whole, path) ?? null);
    return {
        title: base ? 'Drag into a step\'s setting, or click to copy how the next step reads it' : 'Copy this value',
        onClick: () => copy(text(), base ? 'Field' : 'Value'),
        ...(base && { draggable: true, onDragStart: (event: DragEvent<HTMLElement>) => {
            event.dataTransfer.setData('text/plain', text()); event.dataTransfer.setData(REFERENCE_TYPE, text()); event.dataTransfer.effectAllowed = 'copy';
            document.body.dataset.mapping = 'on';
        }, onDragEnd: () => { delete document.body.dataset.mapping; } }),
    };
}

/** The text with every place it holds the search marked, as n8n's `TextWithHighlights` */
/** JSON in the App's code editor (Monaco): colours, folding, Ctrl+F; the pane's search marks its matches as Monaco's find does */
function JsonView({ json, search }: { json: string; search: string }) {
    // Monaco's editor object: the SDK passes it untyped (`onMount(editor: any)`)
    const editor = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
    const marks = useRef<string[]>([]);
    const [ready, setReady] = useState(false);
    useEffect(() => {
        const view = editor.current, model = view?.getModel?.();
        if (!view || !model) return;
        const found = search.trim() ? model.findMatches(search.trim(), false, false, false, null, false) : [];
        marks.current = view.deltaDecorations(marks.current, found.map((match: { range: unknown }) => ({ range: match.range, options: { className: 'findMatch' } })));
        if (found[0]) view.revealRangeInCenterIfOutsideViewport(found[0].range);
    }, [search, json, ready]);
    return <CodeEditor value={json} language="json" readOnly height="100%" minHeight={160} showToolbar={false} showStatusBar={false} showLineNumbers showMinimap={false}
        onMount={view => { editor.current = view; setReady(true); }} />;
}

function Marked({ text, search }: { text: string; search: string }) {
    if (!search) return <>{text}</>;
    const parts = text.split(new RegExp(`(${search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
    return <>{parts.map((part, index) => index % 2 ? <mark key={index} className="rounded-sm bg-[var(--status-warning)]/40 text-inherit">{part}</mark> : <Fragment key={index}>{part}</Fragment>)}</>;
}

/** Rows of a list of objects (n8n's table of items), one row per key of an object, or the one value */
function Table({ value, search, base }: { value: unknown; search: string; base?: string }) {
    // A list of plain values, or one plain value, has no field: its column names the value itself
    const plain = Array.isArray(value) ? !value.some(isObject) : !isObject(value);
    const rows: Record<string, unknown>[] = Array.isArray(value) ? value.map(item => isObject(item) ? item : { value: item }) : isObject(value) ? [value] : [{ value }];
    const columns = [...new Set(rows.flatMap(row => Object.keys(row)))].slice(0, 40);
    const shown = search ? rows.filter(row => JSON.stringify(row).toLowerCase().includes(search.toLowerCase())) : rows;
    if (!shown.length) return <p className="p-2 text-xs text-[var(--text-muted)]">No item holds "{search}".</p>;
    return <table className="w-full border-collapse text-xs">
        <thead><tr>{columns.map(column => <th key={column} className="sticky top-0 border-b border-[var(--border-color)] bg-[var(--bg-secondary)] px-2 py-1 text-left font-semibold text-[var(--text-secondary)]">
            <button type="button" className={`${base ? 'cursor-grab' : 'cursor-copy'} hover:text-[var(--accent-color)]`}
                {...fieldProps(base, [...(Array.isArray(value) ? [0] : []), ...(plain ? [] : [column])], value)}>{column}</button></th>)}</tr></thead>
        <tbody>{shown.map((row, index) => <tr key={index} className="align-top hover:bg-[var(--state-hover)]">
            {columns.map(column => <td key={column} className="max-w-[24rem] border-b border-[var(--border-color)]/50 px-2 py-1 font-mono text-[var(--text-primary)]">
                <span className="line-clamp-4 break-words"><Marked text={short(row[column])} search={search} /></span></td>)}
        </tr>)}</tbody>
    </table>;
}

/** Each field with its kind and a sample, as n8n's schema view; a click copies how the next step reads it */
function Schema({ value, path, base, search, whole }: { value: unknown; path: (string | number)[]; base?: string; search: string; whole: unknown }): ReactNode {
    const entries: [string | number, unknown][] = Array.isArray(value) ? value.slice(0, 1).map((item, index) => [index, item]) : isObject(value) ? Object.entries(value) : [];
    if (!entries.length) return path.length ? null : <p className="p-2 text-xs text-[var(--text-muted)]">{kindOf(value)}: {short(value)}</p>;
    return <ul className={path.length ? 'ml-3 border-l border-[var(--border-color)] pl-2' : ''}>
        {entries.map(([key, item]) => {
            const here = [...path, key], nested = isObject(item) || Array.isArray(item);
            const hit = !search || JSON.stringify({ [key]: item }).toLowerCase().includes(search.toLowerCase());
            if (!hit) return null;
            return <li key={String(key)} className="py-0.5">
                <button type="button" {...fieldProps(base, here, whole)}
                    className={`flex max-w-full items-center gap-1.5 rounded px-1 text-left text-xs hover:bg-[var(--state-hover)] ${base ? 'cursor-grab' : ''}`}>
                    <span className="rounded bg-[var(--bg-primary)] px-1 text-2xs text-[var(--text-muted)]">{kindOf(item)}</span>
                    <span className="font-medium text-[var(--text-primary)]"><Marked text={String(key)} search={search} /></span>
                    {!nested && <span className="truncate font-mono text-[var(--text-secondary)]"><Marked text={short(item)} search={search} /></span>}
                </button>
                {nested && <Schema value={item} path={here} base={base} search={search} whole={whole} />}
            </li>;
        })}
    </ul>;
}

/**
 * A step's input or output in the logs, as n8n's run data panel (`RunData.vue`): Table, JSON or Schema, a search that
 * marks what it finds, how many items, copy the whole of it; a click on a field copies how the next step reads it.
 */
export const RunData = memo(({ title, value, error, base, mode, onMode }: {
    title: string; value: unknown; error?: string;
    /** How the next step names this data (`steps.<id>.output`); none for a step's input, which no step can refer to */
    base?: string;
    mode: DataMode; onMode: (mode: DataMode) => void;
}) => {
    const [search, setSearch] = useState('');
    const json = useMemo(() => value === undefined ? '' : JSON.stringify(value, null, 2), [value]);
    const count = Array.isArray(value) ? `${value.length} item${value.length === 1 ? '' : 's'}` : value === undefined ? '' : isObject(value) ? `${Object.keys(value).length} field${Object.keys(value).length === 1 ? '' : 's'}` : '1 value';
    return <section className="flex min-w-0 flex-1 flex-col border-l border-[var(--border-color)]" aria-label={title}>
        <div className="flex shrink-0 flex-wrap items-center gap-2 px-2 py-1">
            <h3 className="text-2xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">{title}</h3>
            <span className="whitespace-nowrap text-2xs text-[var(--text-muted)]">{count}</span>
            <span className="flex-1" />
            {value !== undefined && <>
                <Input sizeVariant="sm" wrapperClassName="w-32" leftIcon={<Lucide.Search className="h-3 w-3" />} placeholder="Search" aria-label={`Search the ${title.toLowerCase()}`}
                    value={search} onChange={event => setSearch(event.target.value)} clearable onClear={() => setSearch('')} />
                <Tabs variant="segment" size="sm" aria-label={`Show the ${title.toLowerCase()} as`} items={MODES} value={mode} onChange={onMode} overflow={false} />
                <Tooltip title={`Copy the ${title.toLowerCase()} as JSON`}><IconButton size="xs" aria-label={`Copy the ${title.toLowerCase()}`} onClick={() => copy(json, title)}><Lucide.Copy /></IconButton></Tooltip>
            </>}
        </div>
        <div className={`custom-scrollbar min-h-0 flex-1 px-2 pb-2 ${mode === 'json' && value !== undefined ? 'flex flex-col overflow-hidden' : 'overflow-auto'}`}>
            {error && <p className="mb-1 rounded border border-[var(--status-error)]/40 bg-[var(--status-error)]/10 px-2 py-1 text-xs text-[var(--status-error)]">{error}</p>}
            {value === undefined ? !error && <p className="text-xs text-[var(--text-muted)]">Nothing {title === 'Input' ? 'went in' : 'came out'}.</p>
                // JSON in the App's code editor (Monaco): colours, folding, Ctrl+F; read only
                : mode === 'json' ? <JsonView json={json} search={search} />
                : mode === 'table' ? <Table value={value} search={search} base={base} />
                : <Schema value={value} path={[]} base={base} search={search} whole={value} />}
        </div>
    </section>;
});
