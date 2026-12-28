// Bundle as chat_waiting_send.test.ts (see test/README.md). WORKBOOKS is a folder made by test/library_files_browser.py --make <folder>
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asTable, decodeText, numberOf, parseRows, partingOf, sortedRows, textOf } from '../src/features/library/tableText';
import { formatNumber, openWorkbook } from '../src/features/library/workbook';
import { tableRows } from '../src/features/library/cardPreview';

const read = (text: string) => parseRows(text, partingOf(text));

test('quotes, commas and line breaks inside quotes', () => {
    assert.deepEqual(read('name,note\r\n"Rao, Asha","line 1\nline 2"\r\nBo,"say ""hi"""\r\n'), [['name', 'note'], ['Rao, Asha', 'line 1\nline 2'], ['Bo', 'say "hi"']]);
    assert.deepEqual(read('a,b\n"",x\n "q" ,5" pipe\n'), [['a', 'b'], ['', 'x'], ['q ', '5" pipe']]);
    assert.deepEqual(read('a,b\rc,d'), [['a', 'b'], ['c', 'd']], 'the line ends of old Macs');
});

test('an empty file, broken rows and a quote that is never closed', () => {
    assert.deepEqual([read(''), read('\uFEFF'), read('\n\n'), read('a')], [[], [], [], [['a']]]);
    assert.deepEqual(asTable([]), { head: [], rows: [] });
    assert.deepEqual(asTable(read('\n,,\na,b\n1\n1,2,3,\n')), { head: ['a', 'b', 'Column 3'], rows: [['1'], ['1', '2', '3', '']] });
    assert.deepEqual(read('a,b\n"open,1\nnext,2\nlast,3'), [['a', 'b'], ['open', '1'], ['next', '2'], ['last', '3']], 'the rows after it stay');
});

test('the sign between the cells, and the signs of the file', () => {
    assert.deepEqual(['a;b\n1,5;2', 'a\tb', '"a;b;c",d', 'a'].map(partingOf), [';', '\t', ',', ',']);
    assert.equal(decodeText(new Uint8Array([0x4d, 0xfc, 0x6c])), 'Mül');
    assert.equal(decodeText(new Uint8Array([0xff, 0xfe, 0x61, 0, 0x2c, 0])), 'a,');
    assert.equal(decodeText(new TextEncoder().encode('नाम')), 'नाम');
});

test('numbers are found in money, percent and groups; words, days and phone numbers are none', () => {
    assert.deepEqual(['5', '-2.5', '1,234.50', '1.234,50', '3,50', '1,00,000', '₹ 40', '12 %', '(7)', '1e3', '0,125'].map(numberOf), [5, -2.5, 1234.5, 1234.5, 3.5, 100000, 40, 12, -7, 1000, 0.125]);
    assert.deepEqual(['', 'a5', '2026-12-25', '12.03.2024', '+91 98', '5 kg', '-'].map(numberOf), Array(7).fill(undefined));
    assert.deepEqual(asTable(read('1,2\n3,4')).head, ['Column 1', 'Column 2'], 'a first row of numbers is no row of names');
});

test('sorting: by value, words by their numbers, empty cells last both ways, equal rows as in the file', () => {
    const { rows } = asTable(read('n,w\n10,b\n9,a10\n,a9\n"1,000",\n9,b'));
    const by = (column: number, down: boolean) => sortedRows(rows, column, down);
    assert.deepEqual([by(0, false), by(0, true), by(1, false), by(1, true)], [[1, 4, 0, 3, 2], [3, 0, 1, 4, 2], [2, 1, 0, 4, 3], [0, 4, 1, 2, 3]]);
});

test('100,000 rows are read and sorted in a moment', () => {
    const text = `id,name,price\n${Array.from({ length: 100_000 }, (_, at) => `${at},"Item, ${at % 977}",${(at * 7919) % 100_003}`).join('\n')}`;
    const start = performance.now(), { rows } = asTable(read(text)), parsed = performance.now(), order = sortedRows(rows, 2, false), sorted = performance.now();
    console.log(`100,000 rows: read ${Math.round(parsed - start)} ms, sorted ${Math.round(sorted - parsed)} ms`);
    assert.equal(rows.length, 100_000);
    assert.equal(textOf(rows[order[0]][2]), '0');
    assert.ok(sorted - start < 5000);
});

test('how Excel shows a number', () => {
    const shown = (value: number, format?: string) => formatNumber(value, format);
    assert.deepEqual([shown(0.1 + 0.2), shown(45_000, 'yyyy\\-mm\\-dd'), shown(45_000.75, 'dd/mm/yyyy hh:mm'), shown(0.5, 'h:mm'), shown(1.5, '[h]:mm'), shown(1, 'd/m/yy')], ['0.3', '2023-03-15', '2023-03-15 18:00', '12:00', '36:00', '1900-01-01']);
    const point = (1.5).toLocaleString().charAt(1), group = (1234).toLocaleString(undefined, { useGrouping: true });
    assert.deepEqual([shown(0.256, '0.0%'), shown(-1234, '#,##0;(#,##0)'), shown(5, '0 "kg"'), shown(2, '[$€-407] 0.00'), shown(2, '[Red]0'), shown(3, '"day" 0')], [`25${point}6%`, `-${group}`, '5 kg', `€ 2${point}00`, '2', 'day 3']);
});

test('real .xlsx files: sheets, hidden ones, days, formulas, a gap, and files that are none', async () => {
    const folder = process.env.WORKBOOKS!, bytes = (name: string) => new Uint8Array(readFileSync(join(folder, name)));
    const { sheets } = await openWorkbook(bytes('shop.xlsx'));
    assert.deepEqual(sheets.map(({ name }) => name), ['Orders', 'Prices & more', 'Empty']);
    const { head, rows } = await sheets[0].read();
    assert.deepEqual(head, ['Order', 'Customer', 'Day', 'Paid', 'Share']);
    assert.deepEqual(rows.slice(0, 2).map(row => row.map(textOf)), [['1', 'Asha <Rao> & Co', '2026-12-01', 'TRUE', '25%'], ['2', 'line 1\nline 2', '2026-12-02', 'FALSE', '50%']]);
    const prices = await sheets[1].read();
    assert.deepEqual([prices.head, prices.rows.map(row => row.map(textOf))], [['What', 'Column 2', 'Price'], [['Van', '', '300'], [], ['Box', '', '4.5']]]);
    assert.deepEqual(await sheets[2].read(), { head: [], rows: [] });
    await assert.rejects(openWorkbook(new TextEncoder().encode('no zip')), /no Excel file/);
    await assert.rejects(openWorkbook(bytes('shop.xlsx').slice(0, 900)), Error);
    await assert.rejects(openWorkbook(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0])), /password/);
});

test('the card reads the same rows', () => {
    assert.deepEqual(tableRows('a;b\n"x;1";2\n;\n'), [['a', 'b'], ['x;1', '2']]);
});
