// Time and memory of the widget lists with 100,000 rows: node --expose-gc test/measure_widget_data.ts
import type { Lead, LeadView } from '../src/features/website-widget/data/leadRecords.ts';
import type { ListQuery } from '../src/features/website-widget/data/page.ts';
import { PagedList } from '../src/features/website-widget/data/pagedList.ts';
import { createSampleSource } from '../src/features/website-widget/data/sampleSource.ts';

const heap = () => { globalThis.gc?.(); return process.memoryUsage().heapUsed / 1048576; };
const ms = async (run: () => unknown) => { const at = performance.now(); await run(); return Number((performance.now() - at).toFixed(1)); };
const source = createSampleSource();
const query: ListQuery<LeadView> = { view: 'all', filters: [], search: '', sort: null };
const list = new PagedList<Lead, ListQuery<LeadView>>({ query, idOf: row => row.id, read: (request, signal) => source.leads(request, signal) });
const ready = () => new Promise<void>(done => {
    const off = list.subscribe(() => { if (list.state().phase === 'ready' && !list.state().waiting) { off(); done(); } });
});
const report: Record<string, unknown> = { node: process.version };
report.first_page_ms = await ms(() => { const wait = ready(); list.start(); return wait; });
const before = heap();
const draws: number[] = [];
let most = 0;
report.scroll_to_the_end_ms = await ms(async () => {
    for (let at = 0; !list.state().ended; at += 100) {
        const start = performance.now();
        list.want(at, at + 30);
        draws.push(performance.now() - start);
        most = Math.max(most, list.held);
        while (list.state().count <= at + 130 && !list.state().ended) await new Promise(done => setImmediate(done));
    }
});
draws.sort((a, b) => a - b);
report.rows = list.state().count;
report.want_ms = { middle: Number(draws[draws.length >> 1].toFixed(3)), worst: Number(draws.at(-1)!.toFixed(3)) };
report.most_rows_held = most;
report.heap_mb = { first_page: Number(before.toFixed(1)), at_the_end: Number(heap().toFixed(1)) };
report.sample_search_ms = await ms(() => source.leads({ ...query, search: 'zoya', cursor: null, limit: 100 }));
report.sample_sort_by_name_ms = await ms(() => source.leads({ ...query, sort: { field: 'name', dir: 'asc' }, cursor: null, limit: 100 }));
console.log(JSON.stringify(report, null, 2));
