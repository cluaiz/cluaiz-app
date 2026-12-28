import { asTable, type Cell, type TableData } from './tableText';

/** The sheets of an .xlsx file. A sheet is read when it is asked for, once. */
export interface Workbook { sheets: { name: string; read: () => Promise<TableData> }[] }

/** A small file can unpack to more than the memory holds */
const LARGEST = 400_000_000;

/** The files inside a zip. The browser unpacks them itself, so no library is needed. */
export function unzip(bytes: Uint8Array<ArrayBuffer>): (name: string) => Promise<string | undefined> {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), files = new Map<string, { method: number; packed: number; at: number }>();
    let end = bytes.length - 22;
    while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error('This is no Excel file');
    for (let at = view.getUint32(end + 16, true), left = view.getUint16(end + 10, true); left > 0; left--) {
        const [name, extra, note] = [28, 30, 32].map(place => view.getUint16(at + place, true));
        files.set(new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + name)).replace(/\\/g, '/').toLowerCase(), { method: view.getUint16(at + 10, true), packed: view.getUint32(at + 20, true), at: view.getUint32(at + 42, true) });
        at += 46 + name + extra + note;
    }
    return async name => {
        const file = files.get(name.toLowerCase());
        if (!file) return undefined;
        const from = file.at + 30 + view.getUint16(file.at + 26, true) + view.getUint16(file.at + 28, true), content = bytes.subarray(from, from + file.packed);
        if (file.method === 0) return new TextDecoder().decode(content);
        const reader = new Blob([content]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), decoder = new TextDecoder(), parts: string[] = [];
        for (let size = 0; ;) {
            const { done, value } = await reader.read();
            if (done) return parts.join('') + decoder.decode();
            if ((size += value.length) > LARGEST) { void reader.cancel(); throw new Error('This file is too large'); }
            parts.push(decoder.decode(value, { stream: true }));
        }
    };
}

const SIGNS: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = (xml: string) => xml.includes('&') ? xml.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, number, name) => name ? SIGNS[name] ?? all : String.fromCodePoint(parseInt(hex ?? number, hex ? 16 : 10))) : xml;
const attribute = (tag: string, name: string): string | undefined => { const found = new RegExp(`(?:^|\\s)(?:\\w+:)?${name}\\s*=\\s*(["'])(.*?)\\1`).exec(tag); return found ? plain(found[2]) : undefined; };
/** The attributes of each element of a name, with what is inside it. A file may put a short name before every element (`x:row`). */
const elements = (xml: string, name: string): { tag: string; inside: string }[] =>
    [...xml.matchAll(new RegExp(`<(?:\\w+:)?${name}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`, 'g'))].map(([, tag = '', inside = '']) => ({ tag, inside }));
/** The words of a text that may have a look of its own for each part, without the help for reading Japanese */
const wordsOf = (xml: string) => elements(xml.includes('rPh') ? xml.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, '') : xml, 't').map(({ inside }) => plain(inside)).join('').replace(/_x([\da-f]{4})_/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));

const BUILT_IN: Record<number, string> = { 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%', 14: 'y-m-d', 15: 'y-m-d', 16: 'm-d', 17: 'y-m', 18: 'h:mm', 19: 'h:mm:ss', 20: 'h:mm', 21: 'h:mm:ss', 22: 'y-m-d h:mm',
    37: '#,##0', 38: '#,##0', 39: '#,##0.00', 40: '#,##0.00', 45: 'mm:ss', 46: '[h]:mm:ss', 47: 'mm:ss' };
const two = (part: number) => String(part).padStart(2, '0');

/** How a format of Excel shows a number: a day as 2026-12-25, percent, money, groups and the digits after the point. */
export function formatNumber(value: number, format = '', since1904 = false): string {
    const first = format.split(';')[0], bare = first.replace(/"[^"]*"|\\.|_.|\*./g, '').replace(/\[(?!h+\]|m+\]|s+\])[^\]]*\]/gi, '');
    if (/[ymdhs]/i.test(bare) && !/general/i.test(bare)) {
        const seconds = Math.round(value * 86_400);
        const long = /\[([hms])+\]/i.exec(bare);
        if (long) return `${Math.floor(seconds / 3600)}:${two(Math.floor(seconds / 60) % 60)}${/s/i.test(bare) ? `:${two(seconds % 60)}` : ''}`;
        // Excel counts a 29 February 1900 that never was
        const at = new Date(((since1904 ? value + 1462 : value < 60 ? value + 1 : value) - 25_569) * 86_400_000 + 500);
        if (Number.isNaN(at.getTime())) return String(value);
        const hours = /[hs]/i.test(bare), time = `${two(at.getUTCHours())}:${two(at.getUTCMinutes())}${/s/i.test(bare) ? `:${two(at.getUTCSeconds())}` : ''}`;
        const parts = [/y/i.test(bare) && at.getUTCFullYear(), (/y|d/i.test(bare)) && two(at.getUTCMonth() + 1), /d/i.test(bare) && two(at.getUTCDate())].filter(Boolean);
        return parts.length ? `${parts.join('-')}${hours ? ` ${time}` : ''}` : hours ? time : two(at.getUTCMonth() + 1);
    }
    if (!/[0#]/.test(bare) || /general|[/e]/i.test(bare)) return String(Number(value.toPrecision(15)));
    // What stands before and after the digits: money, a unit, the percent sign
    let mask = '', before = '', behind = '';
    for (const [, quoted, escaped, money, digits, other] of first.matchAll(/"([^"]*)"|\\(.)|_.|\*.|\[\$([^\]-]*)[^\]]*\]|\[[^\]]*\]|([0#?.,]+)|(.)/g)) {
        if (digits) mask += digits;
        else if (mask) behind += quoted ?? escaped ?? money ?? other ?? '';
        else before += quoted ?? escaped ?? money ?? other ?? '';
    }
    const after = mask.split('.')[1] ?? '', shown = Math.abs(bare.includes('%') ? value * 100 : value)
        .toLocaleString(undefined, { useGrouping: mask.includes(','), minimumFractionDigits: after.replace(/[^0]/g, '').length, maximumFractionDigits: after.length });
    return `${value < 0 ? '-' : ''}${before}${shown}${behind}`.trim();
}

const columnOf = (place: string) => { let at = 0; for (const letter of place.toUpperCase()) { const code = letter.charCodeAt(0) - 64; if (code < 1 || code > 26) break; at = at * 26 + code; } return at - 1; };

interface Known { texts: string[]; formats: (string | undefined)[]; since1904: boolean }

/** The rows of one sheet. Empty rows at its end are not there; one in the middle stays. */
export function sheetRows(xml: string, { texts, formats, since1904 }: Known): Cell[][] {
    const rows: Cell[][] = [];
    let row: Cell[] = [], number = 0, filled = 0;
    const cells = /<(?:\w+:)?row\b([^>]*)>|<(?:\w+:)?c(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g;
    for (let found = cells.exec(xml); found; found = cells.exec(xml)) {
        const [, rowTag, tag = '', inside = ''] = found;
        if (rowTag !== undefined) {
            number = Number(attribute(rowTag, 'r')) || number + 1;
            row = [];
            while (rows.length < number - 1 && number - filled < 10_000) rows.push([]);
            rows.push(row);
            continue;
        }
        const place = attribute(tag, 'r'), at = place ? columnOf(place) : row.length, kind = attribute(tag, 't');
        const value = kind === 'inlineStr' ? undefined : /<(?:\w+:)?v(?:\s[^>]*)?>([^<]*)</.exec(inside)?.[1];
        const cell: Cell = kind === 'inlineStr' ? wordsOf(inside) : value === undefined ? '' : kind === 's' ? texts[Number(value)] ?? '' : kind === 'str' || kind === 'e' || kind === 'd' ? plain(value)
            : kind === 'b' ? value === '1' ? 'TRUE' : 'FALSE' : { text: formatNumber(Number(value), formats[Number(attribute(tag, 's') ?? 0)], since1904), value: Number(value) };
        if (cell === '' || at < 0 || at > 16_383) continue;
        while (row.length < at) row.push('');
        row[at] = cell;
        filled = rows.length;
    }
    rows.length = filled;
    return rows;
}

/** Opens an .xlsx file. Throws when it is none, or when it is locked with a password. */
export async function openWorkbook(bytes: Uint8Array<ArrayBuffer>): Promise<Workbook> {
    // An Excel file with a password is packed in the old way of Office
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new Error('This file is locked with a password');
    const read = unzip(bytes);
    const links = async (file: string) => {
        const cut = file.lastIndexOf('/') + 1, folder = file.slice(0, cut), found = elements(await read(`${folder}_rels/${file.slice(cut)}.rels`) ?? '', 'Relationship');
        return found.map(({ tag }) => ({ id: attribute(tag, 'Id'), type: attribute(tag, 'Type')?.split('/').at(-1), file: decodeURIComponent(new URL(attribute(tag, 'Target') ?? '', `http://x/${folder}`).pathname.slice(1)) }));
    };
    const main = (await links('')).find(({ type }) => type === 'officeDocument')?.file ?? 'xl/workbook.xml';
    const [book, parts] = await Promise.all([read(main), links(main)]);
    if (!book) throw new Error('This is no Excel file');
    const partOf = async (type: string) => { const part = parts.find(one => one.type === type); return part && await read(part.file) || ''; };
    const known = Promise.all([partOf('sharedStrings'), partOf('styles')]).then(([shared, styles]): Known => {
        const own = new Map(elements(styles, 'numFmt').map(({ tag }) => [Number(attribute(tag, 'numFmtId')), attribute(tag, 'formatCode')]));
        const looks = elements(styles, 'cellXfs')[0]?.inside ?? '';
        return { texts: elements(shared, 'si').map(({ inside }) => wordsOf(inside)), since1904: /date1904\s*=\s*["'](1|true)/.test(book),
            formats: [...looks.matchAll(/<(?:\w+:)?xf(\s[^>]*)>/g)].map(([, tag]) => { const id = Number(attribute(tag, 'numFmtId')); return own.get(id) ?? BUILT_IN[id]; }) };
    });
    known.catch(() => undefined);
    const sheets = elements(book, 'sheet').flatMap(({ tag }) => {
        const part = parts.find(({ id }) => id === attribute(tag, 'id')), hidden = attribute(tag, 'state');
        if (part?.type !== 'worksheet' || hidden === 'hidden' || hidden === 'veryHidden') return [];
        let kept: Promise<TableData> | undefined;
        return [{ name: attribute(tag, 'name') ?? 'Sheet', read: () => kept ??= Promise.all([read(part.file), known]).then(([xml, all]) => asTable(sheetRows(xml ?? '', all))) }];
    });
    if (!sheets.length) throw new Error('This file has no sheets');
    return { sheets };
}
