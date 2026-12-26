import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { askFilePlace } from '../packages/ui/src/table/filePlace.ts';
import { dayOf, monthBeside, periodRange, periodText } from '../packages/ui/src/table/period.ts';
import { columnName, csvCell, tableFile, type FileColumn } from '../packages/ui/src/table/tableFile.ts';

interface Row { name: string | null; phone: string; count: number; at: Date }
const COLUMNS: FileColumn<Row>[] = [{ id: 'name', label: 'Name', value: row => row.name }, { id: 'phone', label: 'Phone', value: row => row.phone }, { id: 'count', label: 'Name', value: row => row.count }, { id: 'at', label: 'At', value: row => row.at }];
const AT = new Date(2026, 9, 3, 14, 30), ROWS: Row[] = [{ name: '=HYPERLINK("x")', phone: '+91 0012', count: 3, at: AT }, { name: 'सुनीता <&> \u0001"Rao"\nline 2', phone: '', count: -1, at: AT }, { name: null, phone: '1', count: 0, at: AT }];
const make = async (format: 'csv' | 'json' | 'xlsx') => { const file = await tableFile(format, COLUMNS, 'Site: visit/2026'); await file.add(ROWS.slice(0, 1)); await file.add(ROWS.slice(1)); return Buffer.from(await (await file.end()).arrayBuffer()); };

/** Reads a zip by its list at the end, as a table program does */
function unzip(file: Buffer): Record<string, string> {
    const end = file.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])), found: Record<string, string> = {};
    let at = file.readUInt32LE(end + 16);
    for (let left = file.readUInt16LE(end + 10); left > 0; left--) {
        const method = file.readUInt16LE(at + 10), packed = file.readUInt32LE(at + 20), name = file.readUInt16LE(at + 28), local = file.readUInt32LE(at + 42);
        const from = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28), body = file.subarray(from, from + packed), text = method ? inflateRawSync(body) : body;
        assert.equal(text.length, file.readUInt32LE(at + 24));
        found[file.subarray(at + 46, at + 46 + name).toString()] = text.toString();
        at += 46 + name;
    }
    return found;
}

test('a CSV cell never runs as a formula, and a number stays a number', async () => {
    for (const bad of ['=1+1', '+1', '-1', '@x', '\tx', '  =1', '\n=1']) assert.ok(csvCell(bad).replace(/^"/, '').startsWith("'"), JSON.stringify(bad));
    assert.deepEqual([csvCell(-1), csvCell(true), csvCell(null), csvCell('a "b", c')], ['-1', 'Yes', '', '"a ""b"", c"']);
    const text = (await make('csv')).toString();
    assert.ok(text.startsWith('\uFEFFName,Phone,Name (count),At\r\n"\'=HYPERLINK(""x"")",\'+91 0012,3,'));
});

test('a time in a CSV is the time of the user, in a form that a spreadsheet reads', () => {
    assert.equal(csvCell(new Date(2026, 0, 5, 9, 7)), '2026-01-05 09:07');
    assert.equal(csvCell(new Date(NaN)), '');
});

test('JSON keeps every value as it is, and two columns with one name stay apart', async () => {
    const rows = JSON.parse((await make('json')).toString());
    assert.equal(rows.length, 3);
    assert.deepEqual(rows[0], { Name: ROWS[0].name, Phone: '+91 0012', 'Name (count)': 3, At: AT.toISOString() });
    assert.equal(rows[2].Name, null);
    const none = await tableFile('json', COLUMNS, 'x');
    assert.deepEqual(JSON.parse(await (await none.end()).text()), []);
});

test('an Excel file has texts as texts, so nothing runs and a phone number keeps its signs', async () => {
    const parts = unzip(await make('xlsx')), sheet = parts['xl/worksheets/sheet1.xml'];
    assert.deepEqual(Object.keys(parts), ['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/worksheets/sheet1.xml']);
    assert.ok(parts['xl/workbook.xml'].includes('name="Site  visit 2026"'));
    assert.ok(sheet.includes('<c r="A2" t="inlineStr"><is><t xml:space="preserve">=HYPERLINK(&quot;x&quot;)</t></is></c>') && !sheet.includes('<f>'));
    assert.ok(sheet.includes('>+91 0012<') && sheet.includes('<c r="C3"><v>-1</v></c>') && sheet.includes('सुनीता &lt;&amp;&gt; &quot;Rao&quot;'));
    const days = Number(/<c r="D2" s="2"><v>([\d.]+)</.exec(sheet)![1]);
    assert.equal(new Date(Date.UTC(1899, 11, 30) + Math.round(days * 86_400_000)).toISOString().slice(0, 16), '2026-10-03T14:30');
    assert.ok(sheet.includes('<autoFilter ref="A1:D4"/>'));
    assert.deepEqual([0, 25, 26, 701, 702].map(columnName), ['A', 'Z', 'AA', 'ZZ', 'AAA']);
});

test('the save window: closed is no file, a failed writing is told, and only a finished one is sure', async () => {
    const at = globalThis as { showSaveFilePicker?: unknown }, done: string[] = [];
    const answer = (write: () => Promise<void>) => async () => ({ name: 'mine.csv', getFile: async () => ({ size: 0 }), remove: async () => { done.push('removed'); }, createWritable: async () => ({ write, close: async () => { done.push('closed'); }, abort: async () => { done.push('aborted'); } }) });
    try {
        at.showSaveFilePicker = async () => { throw Object.assign(new Error('closed'), { name: 'AbortError' }); };
        assert.equal(await askFilePlace('a.csv', 'text/csv'), null);
        at.showSaveFilePicker = answer(async () => undefined);
        const good = (await askFilePlace('a.csv', 'text/csv'))!;
        await good.write(new Blob(['x']));
        assert.deepEqual([good.name, good.sure, ...done.splice(0)], ['mine.csv', true, 'closed']);
        await good.leave();
        assert.deepEqual(done.splice(0), ['removed']);
        at.showSaveFilePicker = answer(async () => { throw new Error('disk full'); });
        await assert.rejects((await askFilePlace('a.csv', 'text/csv'))!.write(new Blob(['x'])), /disk full/);
        assert.deepEqual(done, ['aborted']);
    } finally { delete at.showSaveFilePicker; }
    assert.equal((await askFilePlace('a.csv', 'text/csv'))!.sure, false);
});

test('a time has whole days of the calendar, and goes on when it is about the last days', () => {
    const now = new Date(2026, 11, 25, 15).getTime(), day = (period: Parameters<typeof periodRange>[0]) => { const range = periodRange(period, now)!; return [dayOf(new Date(range.from)), range.to === undefined ? null : dayOf(new Date(range.to))]; };
    assert.equal(periodRange({ kind: 'any' }, now), null);
    assert.deepEqual(day({ kind: 'days', days: 1 }), ['2026-12-25', null]);
    assert.deepEqual(day({ kind: 'days', days: 7 }), ['2026-12-19', null]);
    assert.deepEqual(day({ kind: 'month', month: '2026-02' }), ['2026-02-01', '2026-02-28']);
    assert.deepEqual(day({ kind: 'dates', from: '2026-10-03', to: '2026-10-03' }), ['2026-10-03', '2026-10-03']);
    assert.deepEqual([monthBeside('2026-01', -1, now), monthBeside('2026-11', 1, now), monthBeside('2026-12', 1, now)], ['2025-12', '2026-12', null]);
    assert.deepEqual([periodText({ kind: 'days', days: 1 }), periodText({ kind: 'days', days: 30 })], ['Today', 'Last 30 days']);
});
