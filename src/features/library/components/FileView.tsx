import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { EmptyState } from '@cluaiz/ui/feedback';
import { Tabs } from '@cluaiz/ui/navigation';
import { base64ToBlob } from '../../../utils/mimeSniffer';
import { asTable, decodeText, parseRows, partingOf, type TableData } from '../tableText';
import type { Workbook } from '../workbook';
import { ContentSkeleton } from './ContentSkeleton';
import { SheetView } from './SheetView';

const PdfView = lazy(() => import('./PdfView'));

type Kind = 'table' | 'workbook' | 'pdf';
/** What a file is shown as here, from its ending; undefined: not here */
export const fileKind = (extension: string): Kind | undefined =>
    ({ csv: 'table', tsv: 'table', xlsx: 'workbook', xlsm: 'workbook', pdf: 'pdf' } as Record<string, Kind | undefined>)[extension.toLowerCase()];

/** Its text, or its bytes as Base64 or behind an address of this page (`blob:`) */
export interface FileContent { text?: string; base64?: string; url?: string }

async function bytesOf({ text, base64, url }: FileContent): Promise<Uint8Array<ArrayBuffer>> {
    if (text !== undefined) return new TextEncoder().encode(text);
    return new Uint8Array(await (url ? await fetch(url) : base64ToBlob(base64 ?? '', '')).arrayBuffer());
}

const reasonOf = (error: unknown) => {
    const { name, message } = error instanceof Error ? error : { name: '', message: '' };
    return name === 'PasswordException' || /password/.test(message) ? 'This file is locked with a password' : /too large/.test(message) ? message : 'This file could not be read';
};

/** A table, the sheets of an Excel file, or the pages of a PDF, read only. `action` is offered when the file cannot be read. */
export function FileView({ extension, name, content, action }: { extension: string; name: string; content: FileContent; action?: React.ReactNode }) {
    const kind = fileKind(extension), { text, base64, url } = content;
    const [failed, setFailed] = useState<string>();
    const fail = (error: unknown) => setFailed(reasonOf(error));
    useEffect(() => setFailed(undefined), [text, base64, url]);
    if (failed) return <EmptyState className="flex-1" title={failed} action={action} />;
    if (kind === 'pdf') return <Suspense fallback={<ContentSkeleton shape="pdf" label="Loading the pages" />}>
        <PdfView key={`${url}\n${base64?.length}`} name={name} read={() => bytesOf(content)} onError={fail} /></Suspense>;
    return kind === 'workbook' ? <WorkbookView name={name} content={content} onError={fail} /> : <TextTable name={name} content={content} tabs={extension.toLowerCase() === 'tsv'} onError={fail} />;
}

interface Shown { name: string; content: FileContent; onError: (error: unknown) => void }

/** Reads something once for these values, and says when it cannot. */
function useRead<T>(read: () => Promise<T>, onError: (error: unknown) => void, of: unknown[]): T | undefined {
    const [found, setFound] = useState<{ of: unknown[]; value: T }>();
    useEffect(() => {
        let here = true;
        read().then(value => { if (here) setFound({ of, value }); }, error => { if (here) onError(error); });
        return () => { here = false; };
    }, of);
    return found && found.of.every((one, at) => one === of[at]) ? found.value : undefined;
}

function TextTable({ name, content, tabs, onError }: Shown & { tabs: boolean }) {
    const { text: given, base64, url } = content;
    const text = useRead(async () => given ?? decodeText(await bytesOf(content)), onError, [given, base64, url]);
    const table = useMemo<TableData | undefined>(() => text === undefined ? undefined : asTable(parseRows(text, tabs ? '\t' : partingOf(text))), [text, tabs]);
    return table ? <TableOrNothing table={table} name={name} /> : <ContentSkeleton shape="table" label="Loading the table" />;
}

function WorkbookView({ name, content, onError }: Shown) {
    const { text, base64, url } = content;
    const book = useRead<Workbook>(async () => (await import('../workbook')).openWorkbook(await bytesOf(content)), onError, [text, base64, url]);
    const [tab, setTab] = useState('0'), sheet = book?.sheets[Number(tab)] ?? book?.sheets[0];
    const table = useRead<TableData | undefined>(async () => sheet?.read(), onError, [sheet]);
    const tabs = book && book.sheets.length > 1 && <div className="min-w-0 basis-full md:basis-0 md:flex-1">
        <Tabs variant="pill" size="sm" aria-label="Sheets" value={tab} onChange={setTab} items={book.sheets.map((one, at) => ({ id: String(at), label: one.name }))} /></div>;
    return table ? <TableOrNothing key={tab} table={table} name={sheet!.name || name} beside={tabs} /> : <ContentSkeleton shape="table" label="Loading the table" />;
}

/** A file with nothing in it has no columns either */
const TableOrNothing = ({ table, name, beside }: { table: TableData; name: string; beside?: React.ReactNode }) => table.head.length ? <SheetView table={table} label={name} beside={beside} />
    : <div className="flex min-h-0 flex-1 flex-col">{beside && <div className="flex shrink-0 border-b border-[var(--border-color)] px-md py-sm">{beside}</div>}<EmptyState className="flex-1" title="This table is empty" /></div>;
