/** What a cell shows; a number or a date of Excel also has the value it is sorted by */
export type Cell = string | { text: string; value: number };
export interface TableData { head: string[]; rows: Cell[][] }

export const textOf = (cell: Cell | undefined): string => cell === undefined ? '' : typeof cell === 'string' ? cell : cell.text;

/** The sign between the cells. Some countries write a comma in their numbers and part the cells with ; */
export function partingOf(text: string): string {
    const found: Record<string, number> = { ',': 0, ';': 0, '\t': 0 };
    let quoted = false;
    for (const sign of text.slice(0, 20_000)) {
        if (sign === '"') quoted = !quoted;
        else if (quoted) continue;
        else if (sign === '\n') break;
        else if (sign in found) found[sign]++;
    }
    return found[';'] > found[','] ? ';' : found['\t'] > found[','] ? '\t' : ',';
}

/** The rows of a table that is kept as text, with quotes read as every table program writes them. A quote that is never closed is left
 *  out, so one broken row does not swallow the rest. Empty lines are no rows. */
export function parseRows(text: string, parting: string, most = Infinity): string[][] {
    const rows: string[][] = [];
    let row: string[] = [], cell = '', at = text.charCodeAt(0) === 0xfeff ? 1 : 0, from = at, begun = false;
    const endRow = () => { if (row.length > 1 || row[0]) rows.push(row); row = []; };
    for (; at < text.length && rows.length < most; at++) {
        const sign = text[at];
        if (sign === '"' && !begun) {
            begun = true;
            let close = at + 1, inside = '';
            for (;;) {
                const next = text.indexOf('"', close);
                if (next < 0) { close = -1; break; }
                inside += text.slice(close, next);
                if (text[next + 1] !== '"') { close = next; break; }
                inside += '"';
                close = next + 2;
            }
            if (close < 0) { from = at + 1; continue; }
            cell = inside;
            at = close;
            from = close + 1;
        } else if (sign === parting || sign === '\n' || sign === '\r') {
            row.push(cell + text.slice(from, at));
            cell = '';
            begun = false;
            if (sign === '\r' && text[at + 1] === '\n') at++;
            from = at + 1;
            if (sign !== parting) endRow();
        } else if (sign !== ' ') begun = true;
    }
    if (rows.length < most && (row.length || cell || from < text.length)) { row.push(cell + text.slice(from)); endRow(); }
    return rows;
}

/** The text of a file that is not UTF-8: Excel also writes UTF-16 and the old Windows signs. */
export function decodeText(bytes: Uint8Array): string {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
    if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}

const MONEY = /^([-+(]?)\s*(?:[$€£¥₹]|[A-Z]{3}\s)?\s*([-+]?[\d.,'\u00a0\u202f]*\d[\d.,]*(?:e[-+]?\d+)?)\s*(?:%|[$€£¥₹])?\)?$/i;
/** The number a text stands for, also with a currency, a percent sign or groups (1,234.50 · 1.234,50 · 1,00,000), or undefined. */
export function numberOf(text: string): number | undefined {
    const found = text.length < 40 && MONEY.exec(text.trim());
    if (!found) return undefined;
    let digits = found[2].replace(/['\u00a0\u202f]/g, '');
    const comma = digits.lastIndexOf(','), dot = digits.lastIndexOf('.');
    if (/^[-+]?[1-9]\d{0,2}(,\d{2,3})*,\d{3}(\.\d*)?$/.test(digits)) digits = digits.replace(/,/g, '');
    else if (comma > dot) digits = digits.replace(/\./g, '').replace(',', '.');
    else if (/^[-+]?\d{1,3}(\.\d{3}){2,}$/.test(digits)) digits = digits.replace(/\./g, '');
    const number = Number(digits);
    return Number.isNaN(number) ? undefined : found[1] === '-' || found[1] === '(' ? -number : number;
}

/** The first row names the columns, unless it is only numbers. Every row may have its own length. */
export function asTable(given: Cell[][]): TableData {
    const start = given.findIndex(row => row.some(cell => textOf(cell).trim())), all = start < 0 ? [] : given.slice(start);
    let width = 0;
    for (const row of all) for (let at = row.length; at > width; at--) if (textOf(row[at - 1]).trim()) { width = at; break; }
    const first = all[0] ?? [], filled = first.filter(cell => textOf(cell).trim());
    const named = !filled.length || filled.some(cell => typeof cell === 'string' && numberOf(cell) === undefined);
    return { head: Array.from({ length: width }, (_, at) => named && textOf(first[at]).trim() || `Column ${at + 1}`), rows: named ? all.slice(1) : all };
}

const words = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** The order of the rows by one column, as their places. Numbers go before words, and empty cells are last both ways. */
export function sortedRows(rows: Cell[][], column: number, down: boolean): number[] {
    const values = rows.map(row => { const cell = row[column]; return cell === undefined ? '' : typeof cell === 'string' ? numberOf(cell) ?? cell.trim() : cell.value; });
    const way = down ? -1 : 1;
    return rows.map((_, at) => at).sort((one, two) => {
        const a = values[one], b = values[two];
        if (a === '' || b === '') return a === b ? one - two : a === '' ? 1 : -1;
        if (typeof a !== typeof b) return typeof a === 'number' ? -way : way;
        return way * (typeof a === 'number' ? a - (b as number) : words.compare(a, b as string)) || one - two;
    });
}
