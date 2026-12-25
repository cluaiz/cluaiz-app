/** What a `chart` or `stats` block of an answer says. A model writes it, so every form it tends to write is read. */

export const CHART_KINDS = ['bar', 'stack', 'line', 'area', 'pie', 'donut', 'scatter', 'radar', 'funnel', 'heatmap'] as const;
export type ChartKind = typeof CHART_KINDS[number];

export interface ChartSeries { name: string; values: (number | null)[] }
export interface ChartData {
    kind: ChartKind;
    title: string;
    /** "₹", "%", "kg"; empty when the numbers have none */
    unit: string;
    /** Name of the first column */
    axis: string;
    labels: string[];
    series: ChartSeries[];
}
export interface Stat { label: string; value: string; note: string }

const ALIASES: Record<string, ChartKind> = {
    column: 'bar', columns: 'bar', bars: 'bar', histogram: 'bar', hbar: 'bar', stacked: 'stack', 'stacked bar': 'stack', 'stacked-bar': 'stack',
    lines: 'line', doughnut: 'donut', ring: 'donut', points: 'scatter', spider: 'radar', polararea: 'pie',
};
/** More would be drawn slower than anybody reads it */
const MAX_ROWS = 500, MAX_COLUMNS = 24;
/** Rows that are looked at to find them */
const MAX_READ = 5000;

export function chartKind(text: string): ChartKind | undefined {
    const word = text.trim().toLowerCase().replace(/\s*(chart|graph|plot)$/, '');
    return (CHART_KINDS as readonly string[]).includes(word) ? word as ChartKind : Object.prototype.hasOwnProperty.call(ALIASES, word) ? ALIASES[word] : undefined;
}

const TIMES: Record<string, number> = { k: 1e3, K: 1e3, M: 1e6, mn: 1e6, B: 1e9, bn: 1e9, L: 1e5, lakh: 1e5, Cr: 1e7, cr: 1e7, crore: 1e7 };

/** "₹1,200", "12 %", "-3.5", "4.2L": the number; anything else is null, so "Q1" stays a name */
export function toNumber(cell: string): number | null {
    const match = /^([-+−]?)\s*(?:[₹$€£¥]|Rs\.?|INR|USD|EUR|GBP)?\s*([-+−]?)([\d][\d,_ ]*\.?\d*|\.\d+)(e[-+]?\d+)?\s*([%°a-zA-Z]{0,5})$/.exec(cell.trim());
    if (!match) return null;
    const [, before, after, digits, power = '', end] = match;
    const number = Number(digits.replace(/[,_ ]/g, '') + power) * (TIMES[end] ?? 1);
    return Number.isFinite(number) ? (/[-−]/.test(before + after) ? -number : number) : null;
}

/** One line of comma separated text; a cell in quotes may hold the separator */
function cells(line: string, separator: string): string[] {
    const out: string[] = [];
    let cell = '', quoted = false;
    for (const char of line) {
        if (char === '"') quoted = !quoted;
        else if (char === separator && !quoted) { out.push(cell.trim()); cell = ''; }
        else cell += char;
    }
    return [...out, cell.trim()];
}

function table(lines: string[]): string[][] {
    const all = (test: (line: string) => boolean) => lines.length > 0 && lines.every(test);
    if (all(line => line.includes('|'))) {
        return lines.filter(line => !/^[\s|:-]+$/.test(line)).map(line => cells(line.replace(/^\s*\||\|\s*$/g, ''), '|'));
    }
    if (all(line => line.includes('\t'))) return lines.map(line => cells(line, '\t'));
    // "Jan: 1,200": the comma belongs to the number
    if (all(line => /^[^:]+:\s*\S/.test(line) && toNumber(line.slice(line.lastIndexOf(':') + 1)) !== null)) {
        return lines.map(line => [line.slice(0, line.lastIndexOf(':')).trim().replace(/^"(.*)"$/, '$1'), line.slice(line.lastIndexOf(':') + 1).trim()]);
    }
    return lines.map(line => cells(line, line.includes(',') ? ',' : ';'));
}

function build(kind: ChartKind, title: string, unit: string, all: string[][]): ChartData | null {
    const rows = all.slice(0, MAX_READ);
    const width = Math.min(MAX_COLUMNS, Math.max(0, ...rows.map(row => row.length)));
    if (width < 2) return null;
    // Two or more series need names, so the first row has them, also when they are years
    const named = width > 2 ? rows[0].length === width : toNumber(rows[0][1] ?? '') === null;
    const head = named ? rows[0] : [];
    const body = (named ? rows.slice(1) : rows).filter(row => row[0] && row.slice(1).some(cell => toNumber(cell) !== null)).slice(0, MAX_ROWS);
    if (!body.length) return null;
    const series = Array.from({ length: width - 1 }, (_, column) => ({
        name: head[column + 1] || (width > 2 ? `Series ${column + 1}` : title || 'Value'),
        values: body.map(row => toNumber(row[column + 1] ?? '')),
    })).filter(item => item.values.some(value => value !== null));
    // Nothing to see: a ring of zeros, or points that stand nowhere. The numbers are shown as text then.
    if ((kind === 'pie' || kind === 'donut' || kind === 'funnel') && !series[0].values.some(value => value !== null && value > 0)) return null;
    if (kind === 'scatter' && !body.some(row => toNumber(row[0]) !== null)) return null;
    // A small model fills the place of the unit with the name of a row
    const symbol = (body.some(row => row[0] === unit) ? '' : unit) || /^[-+−]?\s*([₹$€£¥])/.exec(body[0][1])?.[1] || (/%\s*$/.test(body[0][1]) ? '%' : '');
    return { kind, title, unit: symbol, axis: head[0] ?? '', labels: body.map(row => row[0]), series };
}

type Json = Record<string, unknown>;
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const text = (value: unknown): string => typeof value === 'string' || typeof value === 'number' ? String(value) : '';

/** The two forms models know from chart libraries: labels with datasets, and a list of records */
function fromJson(source: string): ChartData | null {
    let json: Json;
    try { json = JSON.parse(source) as Json; } catch { return null; }
    const kind = chartKind(text(json?.type ?? json?.kind));
    if (!kind) return null;
    const title = text(json.title), unit = text(json.unit);
    const data = json.data as Json | unknown[];
    const labels = list((data as Json)?.labels ?? json.labels), sets = list((data as Json)?.datasets ?? json.series ?? json.datasets).filter(item => item && typeof item === 'object') as Json[];
    if (labels.length && sets.length) {
        return build(kind, title, unit, [['', ...sets.map((set, i) => text(set.label ?? set.name) || `Series ${i + 1}`)],
            ...labels.map((label, row) => [text(label), ...sets.map(set => text(list(set.data ?? set.values)[row]))])]);
    }
    const records = list(data).filter(item => item && typeof item === 'object') as Json[];
    if (!records.length) return null;
    const keys = Object.keys(records[0]);
    const label = keys.find(key => typeof records[0][key] === 'string') ?? keys[0];
    const numbers = keys.filter(key => key !== label && typeof records[0][key] === 'number');
    return build(kind, title, unit, [[label, ...numbers], ...records.map(item => [text(item[label]), ...numbers.map(key => text(item[key]))])]);
}

/** Null while there is nothing to draw yet, or when the block says no chart */
export function parseChart(source: string): ChartData | null {
    const trimmed = source.trim();
    if (trimmed.startsWith('{')) return fromJson(trimmed);
    const lines = trimmed.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const [first = '', named = '', unit = ''] = (lines[0] ?? '').split('|').map(part => part.trim());
    let kind = chartKind(first), title = named, sign = unit, start = 1;
    const pie = /^pie\s+(?:showData\s*)?(?:title\s+(.+))?$/i.exec(lines[0] ?? '');
    if (pie) { kind = 'pie'; title = pie[1] ?? ''; }
    if (!kind) {
        // "type: bar" and "title: Sales" on lines of their own
        const fields: Record<string, string> = {};
        for (start = 0; start < lines.length; start++) {
            const field = /^(type|kind|chart|title|unit)\s*[:=]\s*(.+)$/i.exec(lines[start]);
            if (!field) break;
            fields[field[1].toLowerCase()] = field[2];
        }
        kind = chartKind(fields.type ?? fields.kind ?? fields.chart ?? '');
        title = fields.title ?? '';
        sign = fields.unit ?? '';
    }
    if (!kind) return null;
    // A line without a separator before the rows is the title
    if (!title && lines[start] && !/[,;:|\t]/.test(lines[start])) title = lines[start++].replace(/^title\s+/i, '');
    const rows = table(lines.slice(start));
    return rows.length ? build(kind, title, sign, rows) : null;
}

/** "Revenue: ₹4.2L | +12% vs Nov"; the note may also stand in brackets at the end */
export function parseStats(source: string): Stat[] {
    return source.split(/\r?\n/).flatMap(line => {
        const match = /^\s*[-*]?\s*([^:|]+)[:|]\s*(.+?)\s*$/.exec(line);
        if (!match) return [];
        const [, label, rest] = match;
        const parts = /^(.+?)\s*(?:\|\s*(.+)|\(([^()]+)\))$/.exec(rest);
        return [{ label: label.trim(), value: (parts?.[1] ?? rest).trim(), note: (parts?.[2] ?? parts?.[3] ?? '').trim() }];
    }).slice(0, 12);
}
