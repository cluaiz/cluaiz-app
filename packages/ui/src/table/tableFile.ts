import { ZipEntry, zipFile } from './zipFile.ts';

export type TableFormat = 'csv' | 'xlsx' | 'json';
/** What a cell of a file can hold. A Date is a moment. */
export type FileValue = string | number | boolean | Date | null | undefined;
export interface FileColumn<Row> {
    id: string;
    label: string;
    value: (row: Row) => FileValue;
}

export const TABLE_TYPES: Record<TableFormat, string> = {
    csv: 'text/csv', json: 'application/json', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

/** Rows go in page by page, so the page never holds the whole list a second time as text */
export interface TableFile<Row> {
    add(rows: readonly Row[]): Promise<void>;
    end(): Promise<Blob>;
    /** The user stopped it */
    stop(): Promise<void>;
}

/** Two questions with the same words would be one key of a JSON row, and one column could not be told from the other */
function namesOf(columns: readonly FileColumn<never>[]): string[] {
    const seen = new Set<string>();
    return columns.map(({ id, label }) => {
        let name = label.trim() || id;
        if (seen.has(name)) name = `${name} (${id})`;
        seen.add(name);
        return name;
    });
}

const two = (part: number) => String(part).padStart(2, '0');
/** `2026-12-25 14:30` by the clock of the user. A spreadsheet reads it as a time, and shows an ISO text with a Z as plain text. */
const localTime = (at: Date): string => (Number.isNaN(at.getTime()) ? '' : `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())} ${two(at.getHours())}:${two(at.getMinutes())}`);

/** RFC 4180. A text that a spreadsheet would run as a formula, also after spaces, gets a ' in front. */
export function csvCell(value: FileValue): string {
    if (value === null || value === undefined) return '';
    if (typeof value === 'number') return String(value);
    const text = value instanceof Date ? localTime(value) : typeof value === 'boolean' ? (value ? 'Yes' : 'No') : value;
    const safe = /^\s*[=+\-@]|^[\t\r]/.test(text) ? `'${text}` : text;
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function csvFile<Row>(columns: readonly FileColumn<Row>[]): TableFile<Row> {
    const line = (cells: string[]) => `${cells.join(',')}\r\n`;
    // Without the mark at the start Excel reads Hindi as other letters
    const parts = ['\uFEFF', line(namesOf(columns).map(csvCell))];
    return {
        add: async rows => { parts.push(rows.map(row => line(columns.map(column => csvCell(column.value(row))))).join('')); },
        end: async () => new Blob(parts, { type: TABLE_TYPES.csv }),
        stop: async () => { parts.length = 0; },
    };
}

function jsonFile<Row>(columns: readonly FileColumn<Row>[]): TableFile<Row> {
    const names = namesOf(columns), parts: string[] = [];
    return {
        add: async rows => { for (const row of rows) parts.push(`${parts.length ? ',\n' : ''}  ${JSON.stringify(Object.fromEntries(columns.map((column, at) => [names[at], column.value(row) ?? null])))}`); },
        end: async () => new Blob(['[\n', ...parts, '\n]\n'], { type: TABLE_TYPES.json }),
        stop: async () => { parts.length = 0; },
    };
}

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', LINKS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006', SHEETS = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
/** The limits of Excel */
const MOST_ROWS = 1_048_576, MOST_LETTERS = 32_767;
const SIGNS: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
/** Characters XML does not allow would make the file unreadable */
const xml = (text: string) => text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '').replace(/[&<>"]/g, sign => SIGNS[sign]);
/** A moment as Excel counts it: days since 1899-12-30, by the clock of the user */
const excelTime = (at: Date) => (at.getTime() - at.getTimezoneOffset() * 60_000) / 86_400_000 + 25_569;
export function columnName(index: number): string {
    let name = '';
    for (let left = index + 1; left > 0; left = Math.floor((left - 1) / 26)) name = String.fromCharCode(65 + (left - 1) % 26) + name;
    return name;
}
/** Every text says that it is a text, so Excel never runs one as a formula and never turns a phone number into a number */
function excelCell(value: FileValue, place: string, style = ''): string {
    if (value === null || value === undefined || value === '') return '';
    if (typeof value === 'number') return Number.isFinite(value) ? `<c r="${place}"${style}><v>${value}</v></c>` : '';
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : `<c r="${place}" s="2"><v>${excelTime(value)}</v></c>`;
    const text = typeof value === 'boolean' ? (value ? 'Yes' : 'No') : value.slice(0, MOST_LETTERS);
    return `<c r="${place}" t="inlineStr"${style}><is><t xml:space="preserve">${xml(text)}</t></is></c>`;
}

async function excelFile<Row>(columns: readonly FileColumn<Row>[], title: string): Promise<TableFile<Row>> {
    const sheet = new ZipEntry('xl/worksheets/sheet1.xml'), letters = columns.map((_, at) => columnName(at));
    let line = 1;
    const cells = (values: FileValue[], style?: string) => `<row r="${line}">${values.map((value, at) => excelCell(value, `${letters[at]}${line}`, style)).join('')}</row>`;
    // The names stay in sight while the rows are scrolled
    await sheet.add(`${XML}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
        + `<cols><col min="1" max="${columns.length}" width="22" customWidth="1"/></cols><sheetData>${cells(namesOf(columns), ' s="1"')}`);
    return {
        add: async rows => {
            if (line + rows.length > MOST_ROWS) throw new Error(`An Excel sheet holds ${(MOST_ROWS - 1).toLocaleString()} rows. Choose fewer rows, or CSV.`);
            await sheet.add(rows.map(row => { line++; return cells(columns.map(column => column.value(row))); }).join(''));
        },
        end: async () => {
            await sheet.add(`</sheetData><autoFilter ref="A1:${letters[letters.length - 1]}${line}"/></worksheet>`);
            const file = async (name: string, text: string) => { const entry = new ZipEntry(name); await entry.add(XML + text); return entry; };
            // Excel does not open a sheet whose name has one of these signs or more than 31 letters
            const name = xml(title.replace(/[\\/?*[\]:]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 31).trim() || 'Sheet1');
            return zipFile([
                await file('[Content_Types].xml', `<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>`
                    + `<Override PartName="/xl/workbook.xml" ContentType="${SHEETS}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${SHEETS}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${SHEETS}.styles+xml"/></Types>`),
                await file('_rels/.rels', `<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${LINKS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
                await file('xl/workbook.xml', `<workbook xmlns="${MAIN}" xmlns:r="${LINKS}"><sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets></workbook>`),
                await file('xl/_rels/workbook.xml.rels', `<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${LINKS}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${LINKS}/styles" Target="styles.xml"/></Relationships>`),
                await file('xl/styles.xml', `<styleSheet xmlns="${MAIN}"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd\\ hh:mm"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>`
                    + `<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>`
                    + `<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`),
                sheet,
            ], TABLE_TYPES.xlsx);
        },
        stop: () => sheet.stop(),
    };
}

/** A file of a table. `title` is the name of the sheet in Excel. */
export async function tableFile<Row>(format: TableFormat, columns: readonly FileColumn<Row>[], title: string): Promise<TableFile<Row>> {
    return format === 'xlsx' ? excelFile(columns, title) : format === 'json' ? jsonFile(columns) : csvFile(columns);
}
