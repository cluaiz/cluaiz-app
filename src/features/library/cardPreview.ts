import { artifactsApi } from '../../api/engine/artifacts/artifacts.api';
import { base64ToBlob, sniffMimeType } from '../../utils/mimeSniffer';
import { chatRecordsApi } from '../../api/engine/chat/chatHistory.api';
import { pageLook, type PageLook } from './stillPage';
import type { LibraryAsset } from './types';

/** What a card shows of a document or a page; a picture has `thumb` */
export type Glance = { page: PageLook } | { lines: DocumentLine[] } | { rows: string[][] };
export interface DocumentLine { text: string; heading?: boolean }

const AT_ONCE = 4, LINES = 14, ROWS = 9, COLUMNS = 5;
/** Bigger content is not read for a card */
const LARGEST_TEXT = 1_000_000, LARGEST_PICTURE = 10_000_000;
let running = 0;
const waiting: (() => void)[] = [];

/** Reads a few at a time, so a fast scroll does not ask for a hundred. `wanted` is asked when its turn comes; no longer wanted gives undefined. */
export async function inTurn<T>(work: () => Promise<T>, wanted: () => boolean = () => true): Promise<T | undefined> {
    if (running >= AT_ONCE) await new Promise<void>(go => waiting.push(go)); else running++;
    // A turn is handed on, not given back and taken again
    try { return wanted() ? await work() : undefined; }
    finally { const next = waiting.shift(); if (next) next(); else running--; }
}

const plain = (text: string) => text.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, '').replace(/\*\*|__|~~|`/g, '').trim().slice(0, 160);

/** The first lines of a Markdown or plain text, without its marks. */
export function documentLines(text: string): DocumentLine[] {
    const found: DocumentLine[] = [];
    for (const raw of text.slice(0, 8000).split('\n')) {
        const line = raw.trim();
        if (!line || /^(`{3,}|~{3,}|[-*_=]{3,}$)/.test(line) || /^\|?[\s:|-]+$/.test(line)) continue;
        const heading = /^#{1,6}\s+(.*)/.exec(line), item = /^[-*+]\s+(?:\[[ xX]\]\s+)?(.*)/.exec(line);
        const words = plain(heading?.[1] ?? item?.[1] ?? (line.startsWith('|') ? line.split('|').map(cell => cell.trim()).filter(Boolean).join(' · ') : line));
        if (words) found.push({ text: item ? `• ${words}` : words, ...(heading && { heading: true }) });
        if (found.length === LINES) break;
    }
    return found;
}

/** The first rows of a table that is kept as text, with quotes read as every table program writes them. */
export function tableRows(text: string, tabs = false): string[][] {
    const start = text.slice(0, 20_000).replace(/^\uFEFF/, ''), [first] = start.split('\n', 1);
    // Some countries write a comma in their numbers and part the cells with ;
    const parting = tabs ? '\t' : first.split(';').length > first.split(',').length ? ';' : ',';
    const rows: string[][] = [];
    let row: string[] = [], cell = '', quoted = false;
    const endCell = () => { if (row.length < COLUMNS) row.push(cell.trim().slice(0, 60)); cell = ''; };
    const endRow = () => { endCell(); if (row.some(Boolean)) rows.push(row); row = []; };
    for (let at = 0; at < start.length && rows.length < ROWS; at++) {
        const sign = start[at];
        if (quoted) { if (sign !== '"') cell += sign; else if (start[at + 1] === '"') { cell += '"'; at++; } else quoted = false; }
        else if (sign === '"' && !cell.trim()) { quoted = true; cell = ''; }
        else if (sign === parting) endCell();
        else if (sign === '\n') endRow();
        else if (sign !== '\r') cell += sign;
    }
    if (rows.length < ROWS && (cell || row.length)) endRow();
    return rows;
}

/** A drawing the AI wrote often has no namespace, and without one it is no picture. */
export const drawingFile = (text: string) => /<svg[^>]*\sxmlns\s*=/i.test(text) ? text : text.replace(/<svg(?=[\s>])/i, '<svg xmlns="http://www.w3.org/2000/svg"');

const isPage = /^(x?html?)$/, isText = /^(md|markdown|txt|)$/, isTable = /^(csv|tsv)$/;

/** The entry with what its card can read: `thumb` for a picture or a drawing, `glance` for a page or a text. The rest shows its kind. */
export function withPreview(asset: LibraryAsset): LibraryAsset {
    const { item, file, extension, size } = asset;
    if (item?.type === 'picture' || item?.type === 'drawing') return size > LARGEST_PICTURE ? asset : { ...asset, thumb: async () => {
        const { text, data_base64 } = await artifactsApi.get(item.id);
        // An <img> runs no script of a drawing and loads nothing it names
        return URL.createObjectURL(text !== undefined ? new Blob([drawingFile(text)], { type: 'image/svg+xml' }) : base64ToBlob(data_base64!, sniffMimeType(data_base64!, item.extension)));
    } };
    const page = item ? item.type === 'page' || isPage.test(extension) : isPage.test(extension);
    const text = item ? item.type === 'document' && isText.test(extension) : Boolean(extension) && isText.test(extension);
    const table = isTable.test(extension);
    if (!(page || text || table) || size > LARGEST_TEXT || !(item || file?.ref)) return asset;
    return { ...asset, glance: async () => {
        const read = item ? (await artifactsApi.get(item.id)).text ?? '' : await base64ToBlob((await chatRecordsApi.getBlob(file!.session_id, file!.ref!)).base64, 'text/plain').text();
        return page ? { page: pageLook(read) } : table ? { rows: tableRows(read, extension === 'tsv') } : { lines: documentLines(read) };
    } };
}
