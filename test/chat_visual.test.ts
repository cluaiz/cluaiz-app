import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { parseChart, parseStats, toNumber } from '../packages/ui/src/chat/visual/parse.ts';
import { readArtifact, internetHosts, isHost, laterArtifact, type ChatArtifact, frameDocument, mayBeArtifact } from '../packages/ui/src/chat/visual/artifact.ts';
import { blockKind, chartText, diagramText } from '../packages/ui/src/chat/visual/diagram.ts';
import { chartOption, chartHeight, isSideways, readable } from '../packages/ui/src/chat/visual/options.ts';

const ink = { surface: '#080808', text: '#fff', muted: '#999', grid: '#333', font: 'sans', dark: true, still: false };
const values = (text: string) => parseChart(text)?.series.map(item => item.values);

test('the short form: kind, title and unit, then rows', () => {
    assert.deepEqual(parseChart('bar | Sales | ₹\nJan, 40\nFeb, 65'),
        { kind: 'bar', title: 'Sales', unit: '₹', axis: '', labels: ['Jan', 'Feb'], series: [{ name: 'Sales', values: [40, 65] }] });
    const two = parseChart('line | Sales\nmonth, 2025, 2026\nJan, 40, 52\nFeb, 65, 70')!;
    assert.deepEqual([two.axis, two.series.map(item => item.name), two.labels], ['month', ['2025', '2026'], ['Jan', 'Feb']]);
});

test('every other form a model tends to write', () => {
    for (const rows of ['Jan: 1,200\nFeb: 900', 'Jan | 1200\nFeb | 900', '| Jan | 1200 |\n| Feb | 900 |', 'Jan\t1200\nFeb\t900', '"Jan", "1,200"\nFeb, 900', 'month, sales\nJan, 1200\nFeb, 900', 'Jan; 1200\nFeb; 900',
        '| month | sales |\n|---|---|\n| Jan | 1,200 |\n| Feb | 900 |']) {
        assert.deepEqual(values(`bar | Sales\n${rows}`), [[1200, 900]], rows);
    }
    assert.deepEqual(values('type: column\ntitle: Sales\nJan, 1200\nFeb, 900'), [[1200, 900]]);
    assert.equal(parseChart('Bar chart | Sales\nJan, 1')?.kind, 'bar');
    assert.deepEqual(values('{"type":"bar","data":{"labels":["Jan","Feb"],"datasets":[{"label":"Sales","data":[1200,900]}]}}'), [[1200, 900]]);
    assert.deepEqual(values('{"type":"bar","data":[{"month":"Jan","sales":1200},{"month":"Feb","sales":900}]}'), [[1200, 900]]);
    assert.equal(parseChart('pie | कहाँ से आए\nगूगल, 60%\nसीधे, 40%')?.unit, '%');
});

test('numbers with signs, units and Indian sizes; a name with a digit is no number', () => {
    assert.deepEqual(['₹1,20,000', '-3.5', '−2%', '4.2L', '1.5Cr', '12 kg', '$90K', '3M', '.5', '-₹200'].map(toNumber), [120000, -3.5, -2, 420000, 15000000, 12, 90000, 3000000, 0.5, -200]);
    assert.deepEqual(['Q1', 'Jan', '', '2025-01', '10:30', 'n/a'].map(toNumber), [null, null, null, null, null, null]);
});

test('while it is written: nothing before the first row, then one more row at a time, never an error', () => {
    const whole = 'line | Sales | ₹\nmonth, shop, web\nJan, 40, 12\nFeb, 65, 30\nMar, 58, 44';
    let seen = 0;
    for (let i = 0; i <= whole.length; i++) {
        const chart = parseChart(whole.slice(0, i));
        if (!chart) { assert.equal(seen, 0, `gone again at ${i}`); continue; }
        assert.ok(chart.labels.length >= seen); seen = chart.labels.length;
        chartOption(chart, ink);
    }
    assert.equal(seen, 3);
});

test('text that is no chart is none', () => {
    for (const text of ['', 'bar', 'bar | Title', 'hello world\nJan, 3', '{"type":"bar"', '{}', '[]', 'bar | T\nonly words, here', 'null']) assert.equal(parseChart(text), null, text);
});

test('each kind gives settings to draw; names cannot write HTML into the tooltip', () => {
    for (const kind of ['bar', 'stack', 'line', 'area', 'pie', 'donut', 'scatter', 'radar', 'funnel', 'heatmap']) {
        const option = chartOption(parseChart(`${kind} | T\nx, a, b\n1, 4, 5\n2, 6, 7\n3, 8, 9`)!, ink) as { series: unknown[] };
        assert.ok(option.series.length, kind);
    }
    const pie = chartOption(parseChart('pie | T\n<img src=x>, 4\nB, 6')!, ink) as { tooltip: { formatter: (p: { name: string }) => string } };
    assert.ok(!pie.tooltip.formatter({ name: '<img src=x>' }).includes('<img'));
    for (const kind of ['pie', 'donut', 'funnel']) {
        const unit = chartOption(parseChart(`${kind} | T | <img src=x onerror=1>\nA, 4\nB, 6`)!, ink) as typeof pie;
        assert.match(unit.tooltip.formatter({ name: 'A' }), /&#60;img/); assert.ok(!unit.tooltip.formatter({ name: 'A' }).includes('<img'), kind);
    }
    const heat = chartOption(parseChart('heatmap | T | <img src=x onerror=1>\nx, a, b\n1, 4, 5')!, ink) as { tooltip: { formatter: (p: { data: number[] }) => string } };
    assert.match(heat.tooltip.formatter({ data: [0, 0, 4] }), /&#60;img/); assert.ok(!heat.tooltip.formatter({ data: [0, 0, 4] }).includes('<img'));
});

test('odd blocks are plain code or a shorter chart, never an error', () => {
    for (const word of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf']) {
        assert.equal(blockKind(word, 'x'), undefined, word); assert.equal(mayBeArtifact(word), false, word); assert.equal(readArtifact(word, '<html>'), null, word);
        assert.equal(parseChart(`${word} | T\nA, 1`), null, word); assert.equal(diagramText(word, 'a'), 'a', word);
    }
    assert.equal(parseChart('{"type":"bar","labels":["a"],"datasets":[null]}'), null);
    assert.deepEqual(values('{"type":"bar","labels":["a"],"datasets":[null,{"data":[3]}]}'), [[3]]);
    const huge = parseChart('bar | T\n' + Array.from({ length: 200_000 }, (_, i) => `r${i}, ${i}`).join('\n'))!;
    assert.equal(huge.labels.length, 500);
});

test('many slices end in Other with nothing lost; long names lie on their side; the size is limited', () => {
    const pie = chartOption(parseChart(`pie | T\n${Array.from({ length: 12 }, (_, i) => `Part ${i}, ${i + 1}`).join('\n')}`)!, ink) as { series: { data: { name: string; value: number }[] }[] };
    assert.equal(pie.series[0].data.length, 8);
    assert.equal(pie.series[0].data.at(-1)?.name, 'Other');
    assert.equal(pie.series[0].data.reduce((sum, item) => sum + item.value, 0), 78);
    assert.ok(isSideways(parseChart('bar | T\nA very long name of a thing, 3\nB, 4')!));
    const huge = parseChart(`bar | T\n${Array.from({ length: 5000 }, (_, i) => `${i}x, ${i}`).join('\n')}`)!;
    assert.equal(huge.labels.length, 500);
    assert.ok(chartHeight(huge) <= 720);
});

test('numbers are read with their unit', () => {
    assert.deepEqual([readable(1200, '₹'), readable(-5, '$'), readable(12.345, '%'), readable(3, 'kg')], ['₹1,200', '−$5', '12.35%', '3 kg']);
});

test('number cards: label, value and a note', () => {
    assert.deepEqual(parseStats('Revenue: ₹4.2L | +12% vs Nov\n- Orders: 320 (up 40)\nRate: 3.1%\n\nnothing here'), [
        { label: 'Revenue', value: '₹4.2L', note: '+12% vs Nov' }, { label: 'Orders', value: '320', note: 'up 40' }, { label: 'Rate', value: '3.1%', note: '' }]);
});

test('charts that small models write under another name', () => {
    assert.deepEqual(values('line | Visitors | month\nJan, 1200\nFeb, 1500'), [[1200, 1500]]);
    const rent = parseChart('bar\n  किराया: 20,000\n  वेतन: 60,000\n  बिजली: 8,000')!;
    assert.deepEqual([rent.title, rent.labels, rent.series[0].values], ['', ['किराया', 'वेतन', 'बिजली'], [20000, 60000, 8000]]);
    const sales = parseChart('bar\n  Mere Sales\n  Jan, 40\n  Feb, 65')!;
    assert.deepEqual([sales.title, sales.labels], ['Mere Sales', ['Jan', 'Feb']]);
    assert.equal(parseChart('line | Visits | Jan\nJan, 40\nFeb, 65')?.unit, '');
    for (const [language, text] of [['bar', 'Jan, 40\nFeb, 65'], ['line', 'line | Visits\nJan, 40\nFeb, 65'], ['pie', '"Jan" : 40\n"Feb" : 65'], ['pie', 'pie title Visits\n  "Jan" : 40\n  "Feb" : 65']]) {
        const chart = parseChart(chartText(language, text))!;
        assert.deepEqual([blockKind(language, text), chart.kind, chart.labels, chart.series[0].values], ['chart', language, ['Jan', 'Feb'], [40, 65]], text);
    }
    assert.equal(parseChart(chartText('bar', 'Sales | ₹\nJan, 40'))?.title, 'Sales');
});

test('the language of a block may be the kind of a diagram; a half written language is no code', () => {
    assert.deepEqual(['mermaid', 'mindmap', 'sequenceDiagram', 'ts', 'bash', ''].map(language => blockKind(language, 'x')), ['diagram', 'diagram', 'diagram', undefined, undefined, undefined]);
    assert.deepEqual(['seq', 'cha', 'ht', 'ts'].map(language => blockKind(language, '')), ['waiting', 'waiting', 'waiting', undefined]);
    assert.equal(diagramText('flowchart', 'A --> B'), 'flowchart TD\nA --> B');
    assert.equal(diagramText('flowchart', 'flowchart LR\nA --> B'), 'flowchart LR\nA --> B');
    assert.equal(diagramText('timeline', 'title Years\n2024 : Idea'), 'timeline\ntitle Years\n2024 : Idea');
});

test('a mind map keeps every word; colours of the model go', () => {
    assert.equal(diagramText('mindmap', '  root((Launching a Website))\n    1. Planning\n      - Define goals & audience\n      - Choose platform (SaaS, CMS, custom)\n    a[Box]\n    Price(monthly)'),
        'mindmap\n  root((Launching a Website))\n    Planning\n      Define goals & audience\n      ["Choose platform (SaaS, CMS, custom)"]\n    a[Box]\n    ["Price(monthly)"]');
    assert.equal(diagramText('mermaid', '%%{init: {"theme":"forest"}}%%\nflowchart TD\nA --> B\nstyle A fill:#e1f5fe\n  classDef hot fill:#fff\nlinkStyle 0 stroke:red'), 'flowchart TD\nA --> B');
});

test('a diagram keeps no address that Mermaid would load, and keeps its words', () => {
    const at = 'http://127.0.0.1/x.png', has = (text: string) => diagramText('mermaid', text);
    assert.equal(has(`---\ntitle: My plan\nconfig:\n  themeCSS: "svg{background:url(${at})}"\n---\nflowchart TD\nA --> B`), '---\ntitle: "My plan"\n---\nflowchart TD\nA --> B');
    for (const text of [`---\r\nconfig:\r\n  fontFamily: "x;background:url(${at})"\r\n---\r\nflowchart TD\r\nA-->B`, `flowchart TD\nA@{ img: "${at}", w: 60, h: 60 }\nA-->B`, `flowchart TD\nA@{\n  "\\u0069mg": "${at}"\n  w: 60\n}\nA-->B`,
        `stateDiagram-v2\n[*]-->A\nCLASSDEF hot background-image:url(${at})\nclass A hot`, `block-beta\na b\nstyle a background-image:url(${at})`, `sequenceDiagram\nparticipant A\nproperties A: {"icon":"${at}"}\nA->>B: x`]) {
        assert.ok(!has(text).includes(at), has(text));
        assert.match(has(text), /A|a b/);
    }
    assert.ok(!/(url|u\\72l)\(/i.test(has(`sequenceDiagram\nrect u\\72l(${at})\nA->>B: x\nend`)));
    assert.equal(has('flowchart TD\nA@{ shape: cyl, label: "Data (all), 1" } --> B'), 'flowchart TD\nA@{ shape: cyl, label: "Data (all), 1" } --> B');
    const plain = 'sequenceDiagram\nrect rgb(30, 30, 30)\nA->>B: open it (now)\nend';
    assert.equal(has(plain), plain);
    for (const text of [plain, `---\ntitle: "a: b"\n---\nmindmap\n root((x))\n  Price(monthly)`]) assert.equal(has(has(text)), has(text));
});

test('a scatter reads its x like every number, and a chart with nothing to see is no chart', () => {
    const points = chartOption(parseChart('scatter | Size and price\nsize, price\n₹100, 20\n1.5k, 31\n"2,000", 38')!, ink) as { series: { data: unknown[] }[] };
    assert.deepEqual(points.series[0].data, [[100, 20], [1500, 31], [2000, 38]]);
    for (const text of ['pie | None\nA, 0\nB, 0', 'donut | None\nA, -4\nB, 0', 'funnel | None\nA, 0', 'scatter | Names\nx, y\nAda, 2\nBen, 3']) assert.equal(parseChart(text), null, text);
    assert.equal(parseChart('bar | None\nA, 0\nB, -4')?.labels.length, 2);
});

const PAGE = `<!DOCTYPE html>\n<html>\n<head>\n<title>Shop &amp; more</title>\n</head>\n<body>${'\n<p>x</p>'.repeat(12)}\n</body>\n</html>`;

test('whole pages, drawings and long documents are artifacts; pieces and short examples stay code', () => {
    const page = readArtifact('html', PAGE);
    assert.ok(page && page !== 'unknown');
    assert.deepEqual([page.kind, page.title, page.file, page.text], ['page', 'Shop & more', 'Shop-&-more.html', PAGE]);
    assert.equal(readArtifact('html', '<button>Buy</button>'), null);
    assert.equal(readArtifact('html', '<!DOCTYPE html>\n<html></html>'), null);
    const drawing = readArtifact('svg', '<svg viewBox="0 0 1 1"><title>झंडा</title></svg>'), text = `# Plan / 2026\n${'\n- a'.repeat(20)}`, plan = readArtifact('markdown', text);
    assert.deepEqual([drawing, plan].map(item => item && item !== 'unknown' && [item.kind, item.file]), [['drawing', 'झंडा.svg'], ['document', 'Plan-2026.md']]);
    assert.equal(readArtifact('markdown', '# Plan\n\ntext'), null);
    assert.deepEqual(['html', 'MD', 'ts'].map(mayBeArtifact), [true, true, false]);
});

test('while a page is written it is a card from its first line, never code first', () => {
    const seen = new Set<string>();
    for (let i = 0; i <= PAGE.length; i++) { const found = readArtifact('html', PAGE.slice(0, i), true); assert.ok(found, String(i)); seen.add(found === 'unknown' ? found : found.kind); }
    assert.deepEqual([...seen], ['unknown', 'page']);
});

test('an opened artifact stays one with its last text, also when that is too short for a new card', () => {
    const short = '<!DOCTYPE html>\n<html><title>Hi</title>\n</html>', read = (text: string, held: ChatArtifact | null) => laterArtifact('html', text, held) as ChatArtifact;
    assert.equal(readArtifact('html', short), null);
    const page = read(short, null);
    assert.deepEqual([page.kind, page.title, page.text, page.lines], ['page', 'Hi', short, 3]);
    const plan = readArtifact('markdown', `# Plan\n${'\n- a'.repeat(20)}`) as ChatArtifact;
    assert.deepEqual(laterArtifact('markdown', '# Plan\n- a', plan), { ...plan, text: '# Plan\n- a', lines: 2 });
    assert.equal((laterArtifact('python', 'print(1)', plan) as ChatArtifact).text, 'print(1)');
    assert.equal(laterArtifact('python', 'print(1)', null), null);
});

test('the names of hosts are checked as in the native part, which reads the same list', () => {
    const cases = JSON.parse(readFileSync(process.env.PAGE_HOSTS ?? 'app/src-tauri/src/features/page_frame/hosts.json', 'utf8')) as Record<'accepted' | 'refused', string[]>;
    assert.ok(cases.accepted.length > 5 && cases.refused.length > 5);
    for (const name of cases.accepted) assert.ok(isHost(name), name);
    for (const name of cases.refused) assert.ok(!isHost(name), name);
    assert.deepEqual(internetHosts('<script src="https://-x.com/a.js"></script><img src="https://a.-b.com/"><img src="https://a.com/">'), ['a.com']);
});

test('the frame allows nothing from outside but the named hosts, and the page cannot leave its attribute', () => {
    const wants = '<script src="https://cdn.a.com/x.js"></script><link rel="stylesheet" href="https://fonts.googleapis.com/css"><img src="https://127.0.0.1/a"><img src="https://localhost:8000/a"><img src="http://b.com/a"><a href="https://c.com">c</a><img src="https://printer.local/a">';
    assert.deepEqual(internetHosts(wants), ['cdn.a.com', 'fonts.googleapis.com', 'fonts.gstatic.com']);
    const closed = frameDocument({ kind: 'page', text: PAGE }), open = frameDocument({ kind: 'page', text: PAGE }, ['cdn.a.com']);
    const rule = (text: string) => /Content-Security-Policy" content="([^"]*)"/.exec(text)![1];
    assert.match(rule(closed), /default-src 'none'.*connect-src 'none'; frame-src 'none'/);
    assert.ok(!rule(closed).includes('https:'));
    assert.match(rule(open), /script-src [^;]*https:\/\/cdn\.a\.com;/);
    assert.match(rule(open), /connect-src 'none'/);
    const escape = frameDocument({ kind: 'page', text: '"></iframe><script>top.x=1</script>' });
    assert.equal(escape.split('srcdoc="')[1].indexOf('"'), escape.split('srcdoc="')[1].length - '"></iframe>'.length);
});
