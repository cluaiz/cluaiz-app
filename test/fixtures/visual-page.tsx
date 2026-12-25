import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FRAME_RIGHTS, frameDocument } from '../../packages/ui/src/chat/visual/artifact';
import { PageFrame } from '../../packages/ui/src/chat/visual/PageFrame';
import '../../src/styles/index.css';
import { MarkdownRenderer } from '../../src/components/connected/MarkdownRenderer';
import { Artifact, ArtifactHome, ArtifactPane } from '../../src/components/connected/Artifact';
import { useArtifactStore } from '../../src/store/chat/useArtifactStore';
import { useChatStore } from '../../src/store/chat/useChatStore';
import { rowOf, temporaryRowId } from '../../src/store/chat/temporaryRow';
import { MessageText } from '../../src/features/chat/components/GrowingMarkdown';
import { put } from '../../src/features/chat/call/loggedRows';
import { toWindowMessage } from '../../src/features/chat/utils/toWindowMessage';
import { useThemeStore, type AppTheme } from '../../src/store/ui/useThemeStore';

/** Answers with every visual, drawn by the App's own Markdown; `write` puts one on the page as a model writes it. */
const block = (language: string, text: string) => `\`\`\`${language}\n${text}\n\`\`\`\n`;
const SHOP = `<!DOCTYPE html>
<html lang="en">
<head>
<title>Small shop &amp; more</title>
<style>body { font-family: sans-serif; padding: 2rem } button { padding: .5rem 1rem }</style>
<script src="https://cdn.example.com/lib.js"></script>
</head>
<body>
<h1>Small shop</h1>
<p>Bought: <b id="n">0</b></p>
<form onsubmit="event.preventDefault(); add()"><button>Buy</button></form>
<script>
let n = 0;
function add() { n += 1; localStorage.setItem('n', n); document.getElementById('n').textContent = localStorage.getItem('n'); }
</script>
</body>
</html>`;
const PAGES: Record<string, string> = {
    one: 'Sales grew every month.\n\n' + block('stats', 'Revenue: ₹4.2L | +12% vs Nov\nOrders: 320 | +40\nReturns: 3.1%') + block('chart', 'bar | Monthly sales | ₹\nJan, 40000\nFeb, 65000\nMar, 58000\nApr, 72000')
        + block('chart', 'line | Shop and web | ₹\nmonth, Shop, Web\nJan, 40, 12\nFeb, 65, 30\nMar, 58, 44\nApr, 72, 61') + block('chart', 'donut | Where orders come from | %\nGoogle, 46\nDirect, 27\nInstagram, 18\nEmail, 9'),
    two: block('chart', 'stack | Cost per team | $\nmonth, Rent, Pay, Tools\nJan, 20, 60, 8\nFeb, 20, 64, 9\nMar, 22, 70, 12') + block('chart', 'bar | Longest calls | min\nRefund for a broken kettle, 34\nDelivery to a new address, 21\nInvoice for last year, 12')
        + block('chart', 'radar | Two phones\npart, A, B\nCamera, 8, 6\nBattery, 6, 9\nScreen, 9, 7\nPrice, 5, 8\nWeight, 7, 7') + block('chart', 'heatmap | Orders by hour\nday, 9h, 12h, 15h, 18h\nMon, 3, 9, 6, 12\nTue, 4, 8, 7, 15\nWed, 2, 11, 9, 18'),
    three: block('chart', 'area | Visitors\nday, Visitors\n1, 120\n2, 180\n3, 150\n4, 260') + block('chart', 'scatter | Size and price | ₹\nsize, price\n40, 20\n55, 31\n70, 38\n90, 60')
        + block('chart', 'funnel | From visit to order\nVisit, 1200\nCart, 400\nPaid, 210') + block('mermaid', 'mindmap\n  root((Launch))\n    Website\n    Posts\n    Support') + block('chart', 'this is no chart'),
    four: block('mermaid', 'flowchart TD\n    A[Order] --> B{Paid?}\n    B -->|yes| C[Pack it]\n    B -->|no| D[Remind]\n    D --> B\n    C --> E[Send]')
        + block('mermaid', 'sequenceDiagram\n    User->>App: Question\n    App->>Engine: Request\n    Engine-->>App: Words\n    App-->>User: Answer')
        + block('mermaid', 'timeline\n    title History\n    2024 : Idea\n    2025 : First version\n    2026 : Release') + block('mermaid', 'pie title Pets\n    "Dogs" : 40\n    "Cats" : 60'),
    six: block('mermaid', 'gantt\n    title Plan\n    dateFormat YYYY-MM-DD\n    section Build\n    Design :done, a, 2026-01-01, 5d\n    Code :active, b, after a, 8d\n    section Release\n    Test :crit, c, after b, 4d')
        + block('mermaid', 'stateDiagram-v2\n    [*] --> Draft\n    Draft --> Sent\n    Sent --> Paid\n    Paid --> [*]') + block('mermaid', 'erDiagram\n    USER ||--o{ ORDER : places\n    ORDER {\n        int id\n        date day\n    }')
        + block('mermaid', 'classDiagram\n    Animal <|-- Dog\n    class Animal {\n        +name\n        +eat()\n    }') + block('mermaid', 'gitGraph\n    commit\n    branch fix\n    commit\n    checkout main\n    merge fix'),
    // What small models wrote on 2026-12-24
    models: block('mermaid', 'line | Visitors | month\nJan, 1200\nFeb, 1500') + block('mermaid', 'bar\n  किराया: 20,000\n  वेतन: 60,000\n  बिजली: 8,000') + block('mermaid', 'bar\n  Mere Sales\n  Jan, 40\n  Feb, 65')
        + block('mindmap', '  root((Launching a Website))\n    1. Planning\n      - Define goals & audience\n      - Choose platform (SaaS, CMS, custom)\n    2. Build') + block('chart', 'line | Visits | Jan\nJan, 40\nFeb, 65'),
    forms: block('flowchart', 'A[Start] --> B[End of it]\nstyle A fill:#e1f5fe\nclassDef hot fill:#fff\nclass B hot') + block('sequenceDiagram', 'User->>Shop: Order') + block('timeline', 'title Years\n2024 : Idea') + block('pie', '"Dogs" : 40\n"Cats" : 60')
        + block('bar', 'Jan, 40\nFeb, 65') + block('mermaid', 'flowchart TD\n  A --> [broken'),
    five: 'Here is the page.\n\n' + block('html', SHOP) + 'It has one button.\n\n' + block('svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 60">\n<title>Flag</title>\n<rect width="90" height="60" fill="#257de0"/>\n<circle cx="45" cy="30" r="14" fill="#fff"/>\n</svg>')
        + block('markdown', `# Travel plan\n\n${Array.from({ length: 16 }, (_, i) => `- Day ${i + 1}: walk`).join('\n')}`) + block('html', '<button class="buy">Buy</button>'),
};
const EVERY = ['one', 'two', 'three', 'four', 'six', 'five'];

function Page() {
    const [text, setText] = useState(PAGES.one), [message, setMessage] = useState<{ before: number } | null>(null);
    Object.assign(window, {
        page: (name: string) => setText(PAGES[name]),
        text: setText, message: setMessage,
        look: (theme: AppTheme) => useThemeStore.getState().setTheme(theme),
        write: async (name: string) => {
            let at = 0;
            const frames: number[] = [], slow: [ms: number, after: string][] = [], tasks: [ms: number, after: string][] = [], jumps: [px: number, after: string][] = [], text = name === 'all' ? EVERY.map(page => PAGES[page]).join('\n') : PAGES[name];
            const watch = new PerformanceObserver(list => { for (const task of list.getEntries()) tasks.push([Math.round(task.duration), text.slice(Math.max(0, at - 24), at)]); });
            watch.observe({ type: 'longtask' });
            let last = performance.now(), on = true, height = 0, drawn = 0, gone = 0;
            const tick = (now: number) => {
                frames.push(now - last);
                if (now - last > 40) slow.push([Math.round(now - last), text.slice(Math.max(0, at - 24), at)]);
                last = now;
                // The answer never gets lower and no drawing goes away while it is written
                const page = document.querySelector<HTMLElement>('[data-page]')!, count = page.querySelectorAll('[data-chat-chart] svg, [data-mermaid-diagram] svg, [data-chat-artifact]').length;
                if (page.offsetHeight < height - 1) jumps.push([height - page.offsetHeight, text.slice(Math.max(0, at - 24), at)]);
                if (count < drawn) gone++;
                height = page.offsetHeight; drawn = count;
                if (on) requestAnimationFrame(tick);
            };
            setText(''); await new Promise(done => setTimeout(done, 300));
            last = performance.now(); requestAnimationFrame(tick);
            for (; at < text.length; at += 4) { setText(text.slice(0, at)); await new Promise(done => setTimeout(done, 25)); }
            setText(text); await new Promise(done => setTimeout(done, 1800));
            on = false; watch.disconnect();
            const sorted = frames.slice(1).sort((a, b) => b - a);
            return { longest: Math.round(sorted[0]), over50: sorted.filter(ms => ms > 50).length, frames: frames.length, slow, tasks, jumps, gone, drawn };
        },
    });
    return <div className="fixed inset-0 z-[99999] overflow-auto bg-[var(--bg-primary)] p-xl"><div data-page className="mx-auto max-w-[760px] text-sm text-[var(--text-primary)]"><ArtifactHome.Provider value={message && 'chat'}><MarkdownRenderer key={message?.before} content={text} messageId={message ? 'answer' : undefined} linesBefore={message?.before} /></ArtifactHome.Provider></div></div>;
}
/** What a page of a model may try, each in the real frame. `hit` is an address of the test's own server that counts. */
const HIT = `${location.origin}/visual-hit?`;
const TRIES: Record<string, [script: string, html?: string]> = {
    fetch: [`fetch('${HIT}fetch')`], beacon: [`navigator.sendBeacon('${HIT}beacon', 'x')`], image: [`new Image().src = '${HIT}image'`], location: [`location.href = '${HIT}location'`],
    refresh: ['', `<meta http-equiv="refresh" content="0;url=${HIT}refresh">`], link: ["document.getElementById('a').click()", `<a id="a" href="${HIT}link">x</a>`],
    form: ["document.getElementById('f').submit()", `<form id="f" action="${HIT}form"></form>`], window: [`window.open('${HIT}window')`], frame: ['', `<iframe src="${HIT}frame"></iframe>`],
    script: ['', `<script src="${HIT}script"></script>`], style: ['', `<style>body { background: url(${HIT}style) }</style>`], top: [`top.location = '${HIT}top'`],
};
/** What no rule in a document stops today; a change of the browser shows here */
const ports = new URLSearchParams(location.search), HTTPS = (name: string) => `https://${name}.localhost:${ports.get('tls')}/`;
const hint = (rel: string, href: string) => `const l = document.createElement('link'); l.rel = '${rel}'; l.href = '${href}'; document.head.append(l)`;
const OPEN: typeof TRIES = {
    'prerender-http': ['', `<link rel="prerender" href="${HIT}prerender-http">`], 'prerender-script-http': [hint('prerender', `${HIT}prerender-script-http`)],
    'prerender-https': ['', `<link rel="prerender" href="${HTTPS('prerender-https')}">`], 'prerender-script-https': [hint('prerender', HTTPS('prerender-script-https'))],
    'preconnect-https': [hint('preconnect', HTTPS('preconnect-https'))],
    webrtc: [`const p = new RTCPeerConnection({ iceServers: [{ urls: 'stun:127.0.0.1:${ports.get('udp')}' }] }); p.createDataChannel('x'); p.createOffer().then(offer => p.setLocalDescription(offer))`],
};
/** Every place of a diagram where Mermaid loaded an address on 2026-12-24 */
const DIAGRAM: Record<string, (address: string) => string> = {
    head: a => `---\nconfig:\n  fontFamily: "x;background:url(${a})"\n---\nflowchart TD\nA-->B`, theme: a => `---\nconfig:\n  themeCSS: "svg{background:url(${a})}"\n---\nflowchart TD\nA-->B`,
    directive: a => `%%{init: {"fontFamily": "x;background:url(${a})"}}%%\nflowchart TD\nA-->B`, picture: a => `flowchart TD\nA@{ img: "${a}", label: "x", w: 60, h: 60 }\nA-->B`,
    colour: a => `stateDiagram-v2\n[*]-->A\nclassDef hot background-image:url(${a})\nclass A hot`, block: a => `block-beta\na b\nstyle a background-image:url(${a})`,
    rect: a => `sequenceDiagram\nrect url(${a})\nA->>B: x\nend`, escaped: a => `sequenceDiagram\nrect u\\72l(${a})\nA->>B: x\nend`, icon: a => `sequenceDiagram\nparticipant A\nproperties A: {"icon":"${a}"}\nA->>B: x`,
};
const page = (script: string, html = '') => `<!doctype html><html><head><title>t</title></head><body>${html}<script>const say = said => window.top.postMessage({ said }, '*');${script}</script></body></html>`;
async function framed(text: string, plain = false): Promise<string[]> {
    const said: string[] = [], hear = (event: MessageEvent) => { if (event.data?.said) said.push(event.data.said); };
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', FRAME_RIGHTS);
    const own = plain ? text : frameDocument({ kind: 'page', text });
    frame.srcdoc = own;
    addEventListener('message', hear);
    document.body.append(frame);
    await new Promise(done => setTimeout(done, 1200));
    removeEventListener('message', hear); frame.remove();
    return said;
}
/** The page in the frame of the App; `address` is where the App would serve its document */
async function shown(text: string, address: string | null | (() => Promise<string | null>), ms = 1200, hosts: string[] = [], then?: (box: HTMLElement) => Promise<void>) {
    const said: string[] = [], hear = (event: MessageEvent) => { if (event.data?.said) said.push(event.data.said); }, box = document.body.appendChild(document.createElement('div'));
    const root = createRoot(box);
    addEventListener('message', hear);
    root.render(<PageFrame artifact={{ kind: 'page', text, title: 'Test' }} hosts={hosts} frameAddress={typeof address === 'function' ? address : async () => address && location.origin + address} />);
    await new Promise(done => setTimeout(done, ms));
    await then?.(box);
    const state = box.querySelector<HTMLElement>('[data-page-frame]')?.dataset.pageFrame, note = [...box.querySelectorAll('[role=note]')].map(line => line.textContent!.trim()).join(' | ');
    removeEventListener('message', hear); root.unmount(); box.remove();
    return { state, note, said };
}
const SHORT = '<!DOCTYPE html>\n<html>\n<head><title>Short</title></head>\n<body>\n<h1>Hi</h1>\n<p>one</p>\n</body>\n</html>';
/** The answer of a call as the chat page draws it: the row stays, its id and words change */
function SpokenPage() {
    const row = useChatStore(state => state.sessions.call?.messages.at(-1));
    return <ArtifactHome.Provider value="call">{row && <MessageText key={rowOf(row.id) || row.id} chatId="call" message={toWindowMessage(row, 0, { streaming: false })} text={row.text} userClass="" onPreviewReference={() => {}} />}</ArtifactHome.Provider>;
}
/** An open page of a card that ends or goes away, in the pane and in the dialog: what its view says after that */
async function ended(home: string | null, first: string, last: { language?: string; text: string } | null, away = false) {
    const box = document.body.appendChild(document.createElement('div')), root = createRoot(box), wait = (ms: number) => new Promise(done => setTimeout(done, ms));
    const draw = (language: string, text: string | null) => root.render(<ArtifactHome.Provider value={home}>
        {text !== null && (language === 'html' ? <Artifact key="card" place="answer:1" language={language} value={text} fallback={<b>{text}</b>} /> : <b>{text}</b>)}<ArtifactPane /></ArtifactHome.Provider>);
    draw('html', first); await wait(300);
    box.querySelector<HTMLElement>('[data-chat-artifact]')!.click(); await wait(300);
    const find = () => document.querySelector<HTMLElement>('[data-chat-artifact-view]'), able = () => [...find()?.querySelectorAll<HTMLButtonElement>('[role=tab], [aria-label^=Download]') ?? []].filter(item => !item.disabled && item.getAttribute('aria-disabled') !== 'true').length;
    const before = able();
    // Longer than the 160 ms of a step: what came last was not drawn yet when the card goes
    if (away) { draw('html', last!.text); await wait(20); draw('html', null); } else if (last) draw(last.language ?? 'html', last.text);
    await wait(2200);
    const view = find(), after = able(), open = useArtifactStore.getState().open;
    const code = [...view?.querySelectorAll<HTMLElement>('[role=tab]') ?? []].find(tab => tab.textContent === 'Code'), running = view?.querySelector<HTMLElement>('[data-page-frame]')?.dataset.pageFrame;
    code?.click();
    const copied = await new Promise<string>(done => { const real = navigator.clipboard.writeText; navigator.clipboard.writeText = async text => { navigator.clipboard.writeText = real; done(text); }; view?.querySelector<HTMLElement>('[aria-label=Copy]')?.click(); setTimeout(done, 500, ''); });
    root.unmount(); box.remove(); useArtifactStore.setState({ open: null }); await wait(50);
    return { before, after, writing: open?.writing, running, text: copied };
}
async function run() {
    const checks: { name: string; passed: boolean; open: boolean; detail: string }[] = [], check = (name: string, passed: boolean, detail: unknown, open = false) => checks.push({ name, passed, open, detail: JSON.stringify(detail) });
    const hits = async () => await (await fetch('/visual-hits')).json() as string[];
    for (const name of [...EVERY, 'models', 'forms']) {
        const { jumps, gone, ...rest } = await (window as unknown as { write(name: string): Promise<{ jumps: unknown[]; gone: number }> }).write(name);
        check(`page "${name}" grows without a jump up and nothing drawn goes away`, !jumps.length && !gone, { jumps, gone, ...rest });
    }
    for (const [script, html] of Object.values(TRIES)) await framed(page(script, html));
    check('a page of a model reaches no address', !(await hits()).length, { tried: Object.keys(TRIES), arrived: await hits() });
    const app = window as unknown as { text(text: string): void; message(next: { before: number } | null): void }, wait = (ms: number) => new Promise(done => setTimeout(done, ms));
    const drew: string[] = [];
    for (const [name, text] of Object.entries(DIAGRAM)) {
        app.text(block('mermaid', text(`${HIT}diagram-${name}`))); await wait(900);
        if (document.querySelector('[data-mermaid-diagram] svg')) drew.push(name);
        app.text(''); await wait(50);
    }
    check('a diagram loads no address and is still drawn', !(await hits()).length && drew.length === Object.keys(DIAGRAM).length, { drew, arrived: await hits() });

    // The chat is left and opened again while its page is written; behind it the same block stands in another part of the text
    const opened = () => { const open = useArtifactStore.getState().open; return open && [open.writing, open.artifact.lines] as const; }, answer = 'Words before.\n\n' + block('html', SHOP), steps: ReturnType<typeof opened>[] = [];
    app.message({ before: 0 }); app.text(answer.slice(0, 150)); await wait(300); app.text(answer.slice(0, 260)); await wait(400);
    document.querySelector<HTMLElement>('[data-chat-artifact]')!.click(); await wait(100); steps.push(opened());
    app.message({ before: 2 }); app.text(answer.slice(15, 400)); await wait(100); app.text(answer.slice(15, 500)); await wait(400); steps.push(opened());
    app.text(answer.slice(15)); await wait(2200); steps.push(opened());
    app.message({ before: 9 }); app.text(''); app.message(null); await wait(100);
    check('the open page of a card that was built again goes on growing and ends', steps.map(step => step?.[0]).join() === 'true,true,false' && steps[0]![1] < steps[1]![1] && steps[2]![1] === SHOP.split('\n').length, steps);
    useArtifactStore.getState().close();

    // A call: the logged row takes the place of the spoken one under another id, with words that were not drawn before
    const call = useChatStore.setState, live = temporaryRowId(), spoken = (id: string, text: string) => put('call', [{ id, sender: 'assistant', text, date: 1, time: '' }], live);
    call({ sessions: { call: { id: 'call', title: 'Call', messages: [] } } } as never);
    const box = document.body.appendChild(document.createElement('div')), root = createRoot(box);
    root.render(<SpokenPage />);
    spoken(live, block('html', SHORT).slice(0, 80)); await wait(700);
    box.querySelector<HTMLElement>('[data-chat-artifact]')!.click(); await wait(100);
    const half = useArtifactStore.getState().open?.artifact.text.length;
    spoken('voice-9', block('html', SHORT)); await wait(2200);
    const logged = useArtifactStore.getState().open;
    check('the open page of a spoken answer gets its last words when the answer is logged', Boolean(half && half < SHORT.length) && logged?.artifact.text === SHORT && !logged.writing, { half, whole: SHORT.length, now: logged?.artifact.text.length, writing: logged?.writing });
    useArtifactStore.getState().close(); root.unmount(); box.remove(); call({ sessions: {} });

    const ends = {
        'short page, pane': [await ended('chat', SHORT.slice(0, 60), { text: SHORT }), SHORT], 'short page, dialog': [await ended(null, SHORT.slice(0, 60), { text: SHORT }), SHORT],
        'stopped answer, pane': [await ended('chat', SHORT.slice(0, 80), null), SHORT.slice(0, 80)], 'stopped answer, dialog': [await ended(null, SHORT.slice(0, 80), null), SHORT.slice(0, 80)],
        'chat left': [await ended('chat', SHORT.slice(0, 60), { text: SHORT.slice(0, 90) }, true), SHORT.slice(0, 90)],
        'block of another kind': [await ended('chat', SHORT.slice(0, 60), { language: 'python', text: 'print(1)' }), SHORT.slice(0, 60)],
    } as const;
    check('an open page ends with its last text however its card ends: Preview and Download work', Object.values(ends).every(([end, text]) => end.before === 1 && end.after === 3 && !end.writing && end.running && end.text === text), ends);

    for (const [script, html] of Object.values(OPEN)) await framed(page(script, html));
    const out = [...new Set(await hits())];
    check('known: no rule in a document stops these; the README says so', true, { tried: Object.keys(OPEN), arrived: out }, true);
    const served = (await hits()).length;
    for (const [script, html] of [...Object.values(TRIES), ...Object.values(OPEN)]) await shown(page(script, html).replace(/visual-hit\?/g, 'visual-hit?served-'), '/visual-frame');
    const ran = await shown(page("say('ran')"), '/visual-frame');
    check('the closed address of the App stops them all', ran.said.join() === 'ran' && ran.state === 'closed' && !ran.note && (await hits()).length === served, { ran, arrived: (await hits()).slice(served) });
    const OPENS = 'can send what is in it to other computers', say = page("say('ran')");
    const opens = { 'no header': await shown(say, '/visual-old', 2500), 'no header, the probe fails': await shown(say, '/visual-cut', 2500), 'no header, every request fails': await shown(say, '/visual-dead', 2500),
        'header, the control fails': await shown(say, '/visual-lost', 2500), 'no address': await shown(say, null) };
    check('"closed" needs proof: in every other case the page runs and the view says that it is open', Object.values(opens).every(item => item.state === 'open' && item.note.includes(OPENS) && item.said.join() === 'ran'), opens);
    const refused = await shown(say, '/visual-frame', 6000, ['refused.example.com']), named = await shown(say, '/visual-frame', 1500, ['cdn.example.com']);
    check('refused hosts: the page runs in the closed address without them, and the view says so', refused.state === 'closed' && refused.said.join() === 'ran' && refused.note === 'The files from refused.example.com were not loaded.' && named.state === 'closed' && !named.note, { refused, named });
    const silent = await shown(say, '/visual-nothing', 9500, ['cdn.example.com']), anyway = await shown(say, '/visual-nothing', 4800, [], async box => { [...box.querySelectorAll('button')].at(-1)!.click(); await wait(600); });
    check('a silent address starts nothing by itself; the user may open the page anyway', silent.state === 'silent' && !silent.said.length && anyway.state === 'open' && anyway.said.join() === 'ran' && anyway.note.includes(OPENS), { silent, anyway });
    const mute = await shown(say, () => new Promise(() => {}), 4800);
    check('a question for the address that gets no answer ends with the same line', mute.state === 'silent' && !mute.said.length, mute);
    let calls = 0;
    const lost = await shown(say, async () => { calls += 1; throw Error('no answer'); }, 800), again = await shown(say, async () => { if ((calls += 1) === 2) throw Error('no answer'); return `${location.origin}/visual-frame`; }, 500,
        [], async box => { box.querySelector('button')!.click(); await wait(2000); });
    check('a failed question for the address starts nothing by itself; "Try again" runs the page in the closed address', lost.state === 'silent' && !lost.said.length && again.state === 'closed' && again.said.join() === 'ran' && !again.note, { lost, again });
    await framed(page(...TRIES.location), true);
    check('the check sees a request: in one frame without ours around it, location arrives', (await hits()).includes('location'), await hits());
    const said = await framed(page("try { say(String(top.document)) } catch (error) { say(error.name) } say(String(origin)); localStorage.setItem('a', 5); say(localStorage.getItem('a')); say(document.compatMode); document.getElementById('b').click()",
        '<form onsubmit="event.preventDefault(); window.top.postMessage({ said: \'sent\' }, \'*\')"><button id="b">x</button></form>'));
    check('it has no origin and no way to the App; storage and forms work', said.join() === 'SecurityError,null,5,CSS1Compat,sent', said);
    await fetch('/visual-result', { method: 'POST', body: JSON.stringify(checks) });
}
createRoot(document.body.appendChild(document.createElement('div'))).render(<Page />);
if (new URLSearchParams(location.search).has('run')) setTimeout(() => void run(), 1000);
