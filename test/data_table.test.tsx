import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup as draw } from 'react-dom/server';
import { DataBoard, DataTable, NO_SELECTION, TableSelectionBar, isSelected, rowWindow, selectedCount, setSelected, type DataColumn } from '@cluaiz/ui/table';
import { FactList, TimeLine } from '@cluaiz/ui/display';
import { headerState } from '../packages/ui/src/table/selection';
import { clampWidth, columnVars, moveCell, nextSort, scrollTo } from '../packages/ui/src/table/tableModel';
import { moveCard } from '../packages/ui/src/table/boardModel';

interface Row { id: string; name: string }
const ROWS: Row[] = Array.from({ length: 1000 }, (_, i) => ({ id: `r${i}`, name: `Row ${i}` }));
const COLUMNS: DataColumn<Row>[] = [{ id: 'name', label: 'Name', width: 200, sortable: true, render: row => row.name }, { id: 'id', label: 'Key', width: 90, align: 'end', render: row => row.id }];
const table = (more = {}) => draw(h(DataTable<Row>, { 'aria-label': 'Rows', columns: COLUMNS, rowCount: ROWS.length, getRow: (i: number) => ROWS[i], rowKey: (row: Row) => row.id, onSortChange: () => undefined, ...more }));
const times = (text: string, part: string) => text.split(part).length - 1;

test('only the rows near the screen are drawn, and the empty space stands for the others', () => {
    assert.deepEqual(rowWindow(1000, 40, 4000, 400, 5), { start: 95, end: 116, before: 3800, after: 35360 });
    assert.deepEqual(rowWindow(0, 40, 0, 400), { start: 0, end: 0, before: 0, after: 0 });
    const last = rowWindow(1000, 40, 1e9, 400, 5);
    assert.equal(last.end, 1000);
    assert.equal(last.before + (last.end - last.start) * 40 + last.after, 40_000);
    assert.ok(times(table(), 'data-row=') < 40);
});

test('a selection of everything that matches needs no list of keys', () => {
    let some = setSelected(NO_SELECTION, ['r1', 'r2'], true);
    assert.equal(selectedCount(some, 1000), 2);
    assert.equal(headerState(some, () => ['r1', 'r2', 'r3']), 'some');
    assert.equal(headerState(some, () => ['r1', 'r2']), 'all');
    some = setSelected({ mode: 'matching', except: new Set() }, ['r1'], false);
    assert.equal(isSelected(some, 'r1'), false);
    assert.equal(isSelected(some, 'never loaded'), true);
    assert.equal(selectedCount(some, 1000), 999);
    assert.equal(selectedCount(some, null), null);
    assert.equal(selectedCount(setSelected(some, ['r1'], true), 1000), 1000);
});

test('the bar says whether loaded rows or all matching rows are selected', () => {
    const bar = (selection: any, total: number | null = 1000) => draw(h(TableSelectionBar, { selection, onSelectionChange: () => undefined, total, loaded: 100 }));
    assert.equal(bar(NO_SELECTION), '');
    assert.match(bar({ mode: 'rows', keys: new Set(['a']) }), /1 row selected.*Select all 1,000 that match/);
    assert.match(bar({ mode: 'matching', except: new Set(['a']) }), /999 matching rows selected, 1 left out/);
    assert.match(bar({ mode: 'matching', except: new Set() }, null), /Everything that matches is selected/);
});

test('keys, widths and sorting', () => {
    const size = { rows: 1000, cols: 5, page: 20 };
    assert.deepEqual(moveCell({ row: 0, col: 0 }, 'ArrowUp', false, size), { row: -1, col: 0 });
    assert.deepEqual(moveCell({ row: 3, col: 4 }, 'ArrowRight', false, size), { row: 3, col: 4 });
    assert.deepEqual(moveCell({ row: 3, col: 1 }, 'End', true, size), { row: 999, col: 4 });
    assert.equal(moveCell({ row: 3, col: 1 }, 'x', false, size), null);
    assert.deepEqual(nextSort(null, 'a'), { column: 'a', direction: 'asc' });
    assert.deepEqual(nextSort({ column: 'a', direction: 'asc' }, 'a'), { column: 'a', direction: 'desc' });
    assert.equal(clampWidth(COLUMNS[0], 5), 64);
    assert.equal(columnVars(COLUMNS, { name: 210 }, true)['--table-cols'], 'var(--control-h-md) 210px minmax(90px, 90fr) minmax(0, 1fr)');
    assert.equal(scrollTo(100, 400, 60, 100), 60);
    assert.equal(scrollTo(100, 400, 200, 240), 100);
    assert.equal(scrollTo(100, 400, 500, 540), 140);
});

test('the table tells a screen reader its full size, the sort and what is open', () => {
    const html = table({ total: 100_000, sort: { column: 'name', direction: 'desc' }, selection: setSelected(NO_SELECTION, ['r1'], true), activeKey: 'r2', hiddenColumns: ['id'] });
    assert.match(html, /role="grid"[^>]*aria-rowcount="100001"[^>]*aria-colcount="2"/);
    assert.match(html, /aria-sort="descending"/);
    assert.match(html, /aria-rowindex="3" aria-selected="true"/);
    assert.match(html, /aria-rowindex="4"[^>]*aria-current="true"/);
    assert.ok(!html.includes('>Key<'));
    assert.match(table({ total: null }), /aria-rowcount="-1"/);
});

test('a row that is not loaded is grey, never empty', () => {
    const html = table({ getRow: (i: number) => (i === 0 ? undefined : ROWS[i]) });
    assert.match(html, /aria-rowindex="2"[^>]*aria-busy="true"/);
    assert.equal(times(html, 'ui-table-bar"') + times(html, 'ui-table-bar '), 2);
});

test('an error wins over loading, loading over empty', () => {
    const none = { rowCount: 0, empty: 'No rows', error: undefined as unknown, loading: false };
    assert.match(table(none), /No rows/);
    const loading = table({ ...none, loading: true });
    assert.ok(!loading.includes('No rows') && times(loading, 'data-row=') > 10);
    const broken = table({ ...none, loading: true, error: 'It broke' });
    assert.ok(broken.includes('It broke') && !broken.includes('No rows') && !broken.includes('data-row='));
});

test('the board: keys go to the nearest card of the next column, also when it is shorter or empty', () => {
    assert.deepEqual(moveCard({ col: 0, row: 9 }, 'ArrowRight', [10, 3, 0], 4), { col: 1, row: 2 });
    assert.deepEqual(moveCard({ col: 1, row: 2 }, 'ArrowRight', [10, 3, 0], 4), { col: 2, row: 0 });
    assert.deepEqual(moveCard({ col: 0, row: 8 }, 'PageDown', [10, 3, 0], 4), { col: 0, row: 9 });
    assert.equal(moveCard({ col: 0, row: 0 }, 'Enter', [10], 4), null);
    const list = { count: 1000, total: 1000, getItem: (i: number) => ROWS[i] };
    const board = (more = {}) => draw(h(DataBoard<Row>, { 'aria-label': 'Stages', itemKey: (row: Row) => row.id, itemLabel: (row: Row) => row.name, renderItem: (row: Row) => row.name,
        columns: [{ id: 'a', label: 'New', ...list }, { id: 'b', label: 'Won', count: 0, getItem: () => undefined }, { id: 'c', label: 'Lost', count: 0, getItem: () => undefined, error: 'It broke' }], ...more }));
    const html = board();
    assert.ok(times(html, 'data-card=') < 30);
    assert.match(html, /role="listbox" aria-label="New"[^>]*tabindex="0"/i);
    assert.match(html, /role="listbox" aria-label="Won"[^>]*tabindex="-1"/i);
    assert.match(html, /1,000/);
    assert.match(html, /Nothing here/);
    assert.match(html, /It broke/);
    assert.ok(!html.includes('draggable="true"'), 'no move without onMove');
    assert.match(board({ onMove: () => undefined }), /draggable="true"/);
});

test('facts say what is missing, and the time line keeps its order', () => {
    const facts = draw(h(FactList, { items: [{ label: 'City', value: 'Pune' }, { label: 'Email', value: null }, { label: 'Visits', value: 0 }] }));
    assert.match(facts, /<dt[^>]*>City<\/dt><dd[^>]*>Pune<\/dd>/);
    assert.match(facts, />Not given<\/dd>/);
    assert.match(facts, />0<\/dd>/);
    const line = draw(h(TimeLine, { items: [{ id: '2', text: 'Sent the form', time: '10:04', at: 0, tone: 'success' }, { id: '1', text: 'Came from Google', detail: 'Price list' }] }));
    assert.ok(line.indexOf('Sent the form') < line.indexOf('Came from Google'));
    assert.match(line, /<time dateTime="1970-01-01T00:00:00.000Z"/i);
});
