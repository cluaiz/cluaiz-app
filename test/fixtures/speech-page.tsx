import { createRoot } from 'react-dom/client';
import { Profiler } from 'react';
import '../../src/styles/index.css';
import { ThemeProvider } from '../../src/core/ThemeProvider';
import { ChatWorkspace } from '../../src/features/chat/components/ChatWorkspace';
import { SpokenTurns } from '../../src/features/chat/call/spokenTurns';
import { appSound } from '../../src/services/audio/appSound';
import { useSpeechHighlightStore } from '../../src/store/chat/useSpeechHighlightStore';
import { useChatStore, type ChatMessage } from '../../src/store/chat/useChatStore';
import { useConnectionStore } from '../../src/store/engine/useConnectionStore';
import { useThemeStore } from '../../src/store/ui/useThemeStore';
import { FakeVoiceEngine } from '../helpers/fakeVoiceEngine';

/**
 * The real chat page over a fake Engine, in a real browser: what a user sees while an answer is read aloud, and while a
 * spoken answer is written. `?look=<theme>&at=aloud|call` only shows that moment, for a picture. Run by speech_browser.mjs.
 */
const text = (bytes: Uint8Array) => bytes;
Object.assign(globalThis, { Buffer: { byteLength: (value: string) => new TextEncoder().encode(value).length,
    from: (value: string, kind?: string) => { const bytes = kind === 'base64' ? Uint8Array.from(atob(value), char => char.charCodeAt(0)) : new TextEncoder().encode(value); return Object.assign(text(bytes), { toString: () => btoa(String.fromCharCode(...bytes)) }); } } });
const engine = new FakeVoiceEngine();
/** A voice that hums 60 ms for each letter. */
function hum(input: string): Blob {
    const rate = 16000, samples = Math.round(rate * Math.max(0.3, input.length * 0.06)), data = new DataView(new ArrayBuffer(44 + samples * 2));
    const put = (at: number, word: string) => [...word].forEach((char, i) => data.setUint8(at + i, char.charCodeAt(0)));
    put(0, 'RIFF'); data.setUint32(4, 36 + samples * 2, true); put(8, 'WAVEfmt '); data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, 1, true);
    data.setUint32(24, rate, true); data.setUint32(28, rate * 2, true); data.setUint16(32, 2, true); data.setUint16(34, 16, true); put(36, 'data'); data.setUint32(40, samples * 2, true);
    for (let at = 0; at < samples; at++) data.setInt16(44 + at * 2, Math.sin(at / 12) * 6000, true);
    return new Blob([data], { type: 'audio/wav' });
}
const network = window.fetch.bind(window);
window.fetch = async (url, options) => {
    const path = new URL(url instanceof Request ? url.url : String(url), location.href);
    if (path.origin === location.origin && path.port !== '8011') return network(url, options);
    if (path.pathname.endsWith('/audio/speech')) return new Response(hum(JSON.parse(String(options?.body)).input), { headers: { 'content-type': 'audio/wav' } });
    const asked = path.pathname.endsWith('/v1/cep') ? JSON.parse(String(options?.body)) : null;
    if (asked?.method === 'audio.voices') return Response.json({ jsonrpc: '2.0', id: asked.id, result: { object: 'list', model: 'tts', data: [{ id: 'a', language: null, default: true }],
        capabilities: { languages: ['en'], language_control: 'auto', voice_mode: 'preset', coherent_input: false } } });
    return engine.fetch(path.href, options as RequestInit);
};

const LONG = ['## Three suppliers', 'The first one asks **25 dollars**, and it can deliver on [Monday](https://example.com). The second is cheaper.', '- One step\n- Another `step` here\n- A last one',
    '| Name | Price |\n|---|---|\n| First | 25 |\n| Second | 19 |', '```ts\nconst price = 25;\nconsole.log(price);\n```', 'So I would take the second one.'].join('\n\n');
const row = (id: string, sender: 'user' | 'assistant', words: string): ChatMessage => ({ id, sender, text: words, date: 1, time: '10:00:00' });
const chat = (id: string, messages: ChatMessage[]) => ({ id, title: id, messages, hasOlderMessages: false, createdAt: 1, updatedAt: 1 }) as any;
const pause = (ms: number) => new Promise(done => setTimeout(done, ms));
const frame = () => new Promise<number>(done => requestAnimationFrame(done));
async function until<T>(read: () => T | null | undefined | false, what: string, ms = 8000): Promise<T> {
    for (const end = performance.now() + ms; ;) { const value = read(); if (value) return value; if (performance.now() > end) throw Error('Not reached: ' + what); await pause(10); }
}
const rowOf = (id: string) => document.querySelector<HTMLElement>(`[id="msg-turn-${id}"]`);
const rootOf = (id: string) => rowOf(id)?.querySelector<HTMLElement>('[data-speech-root]') ?? null;
const speaker = (id: string) => [...rowOf(id)?.querySelectorAll('button') ?? []].find(button => /Read aloud|Close audio/.test(button.title));
const marks = () => [...(CSS as any).highlights.keys()] as string[];
const seen = (element: Element | null) => { let share = 1; for (let at = element; at; at = at.parentElement) share *= Number(getComputedStyle(at).opacity); return share; };

const results: { name: string; passed: boolean; detail: string }[] = [];
async function check(name: string, go: () => Promise<string>) {
    try { results.push({ name, passed: true, detail: await go() }); } catch (error) { results.push({ name, passed: false, detail: String(error) }); }
}
const must = (value: unknown, what: string) => { if (!value) throw Error(what); };

/** Reads an answer aloud and watches everything that is drawn of it. */
async function readAloud(id: string) {
    const root = await until(() => rootOf(id), 'the answer'), button = await until(() => speaker(id), 'the speaker');
    // Everything has settled before the click
    await pause(700);
    const nodes = () => { const all: Node[] = [], walk = document.createTreeWalker(root); while (walk.nextNode()) all.push(walk.currentNode); return all; };
    const before = nodes(), words = root.textContent, changes: MutationRecord[] = [], look = { least: 1, dim: 0, words: new Set<string>(), other: 0, sound: 0 };
    const watch = new MutationObserver(list => changes.push(...list));
    watch.observe(root, { childList: true, characterData: true, subtree: true, attributes: true });
    let on = true;
    void (async () => { while (on) { await frame(); if (rootOf(id) !== root || root.textContent !== words) look.other++; look.least = Math.min(look.least, seen(root)); look.sound = Math.max(look.sound, appSound.on ? appSound.now() : 0); look.dim += marks().filter(name => name.startsWith('speech-rest')).length;
        const word = (CSS as any).highlights.get('speech-word'); if (word) for (const range of word) look.words.add(String(range)); } })();
    button.click();
    await until(() => look.words.size > 5, 'words that are marked', 15000);
    const closed = performance.now();
    speaker(id)!.click();
    await until(() => !appSound.on, 'silence');
    const silent = performance.now() - closed;
    await until(() => !marks().length, 'no mark after the end');
    await pause(500);
    on = false; watch.disconnect();
    const now = nodes();
    must(!changes.length, `the answer was changed ${changes.length} times: ${changes.slice(0, 3).map(change => `${change.type} ${change.target.nodeName} ${change.attributeName ?? ''}`)}`);
    must(!look.other && now.length === before.length && now.every((node, at) => node === before[at]), 'the answer was drawn again');
    must(!look.dim, 'something was dim');
    must(look.sound > 0.05 && !appSound.on && !appSound.now(), `a microphone was told ${look.sound} while it was heard, and ${appSound.now()} after it`);
    must(look.least > 0.99, `the answer faded to ${look.least}`);
    return `${before.length} nodes the same, 0 changes, ${look.words.size} words marked, least opacity ${look.least}, silent ${silent.toFixed(0)} ms after the click`;
}

const drawn = { count: 0, ms: 0 };
let page = createRoot(document.getElementById('root')!);
const draw = () => page.render(<ThemeProvider><Profiler id="chat" onRender={(_, __, ms) => { drawn.count++; drawn.ms += ms; }}><div className="flex h-full min-h-0 flex-col"><ChatWorkspace /></div></Profiler></ThemeProvider>);
const show = (messages: ChatMessage[], id = 'a') => { engine.logs.set(id, []); useChatStore.setState(state => ({ activeSessionId: id, sessions: { ...state.sessions, [id]: chat(id, messages) } })); };

/** A spoken turn as the call client tells it, word by word. */
async function spoken(turns: SpokenTurns, id: string, said: string, sentences: string[], each: (words: number) => Promise<void> | void) {
    for (let at = 1, words = said.split(' '); at <= words.length; at++) { turns.hearing(words.slice(0, at).join(' ')); await each(0); }
    turns.heard(said);
    engine.log(id, 'message', { role: 'user', text: said, pos: engine.logs.get(id)!.filter(event => event.kind === 'message').length });
    let count = 0;
    for (const [at, sentence] of sentences.entries()) {
        for (const word of sentence.matchAll(/\s*\S+/g)) { turns.writes(at, sentence.slice(0, word.index! + word[0].length)); await each(++count); }
        turns.wrote(at + 1, sentence);
    }
    engine.log(id, 'message', { role: 'assistant', text: sentences.join(''), pos: engine.logs.get(id)!.filter(event => event.kind === 'message').length });
    turns.answered(sentences.join(''));
    turns.over();
    await turns.settled();
}

async function run() {
    const two = [row('u1', 'user', 'Which one?'), row('m1', 'assistant', LONG)];
    show(two); draw();
    await check('read aloud: a finished answer', () => readAloud('m1'));
    await check('read aloud: after a chat switch', async () => { show([row('u2', 'user', 'Hi'), row('m2', 'assistant', 'Hello. How are you?')], 'b'); await until(() => rootOf('m2'), 'chat b'); useChatStore.setState({ activeSessionId: 'a' }); return readAloud('m1'); });
    await check('read aloud: after the page was opened again', async () => { page.unmount(); page = createRoot(document.getElementById('root')!); draw(); return readAloud('m1'); });
    await check('read aloud: an answer that has just ended', async () => {
        const put = (words: string) => useChatStore.setState(state => ({ sessions: { ...state.sessions, a: { ...state.sessions.a, messages: [...two, row('u3', 'user', 'Again'), row('m3', 'assistant', words)] } } }));
        useChatStore.setState({ streamingSessionId: 'a' });
        for (let at = 20; at < LONG.length; at += 40) { put(LONG.slice(0, at)); await frame(); }
        put(LONG); useChatStore.setState({ streamingSessionId: null });
        return readAloud('m3');
    });
    for (const own of [true, false]) await check(`a spoken turn in a long chat, ${own ? 'the App' : 'the Engine'} keeps the view: words appear at once, and the saved row takes the place without a jump`, async () => {
        const id = own ? 'long' : 'engine', old = Array.from({ length: own ? 100 : 0 }, (_, at) => [row(`q${at}`, 'user', `Question ${at}`), row(`r${at}`, 'assistant', LONG)]).flat();
        show(old, id);
        if (own) engine.log(id, 'app.message', { msg_id: 'q0', message: old[0] });
        await pause(800);
        const turns = new SpokenTurns(id), sentences = Array.from({ length: 24 }, (_, at) => at % 6 === 5 ? `- point ${at} of the list\n- and one more\n\n` : `Sentence ${at} has some **words** in it, about the ${at} suppliers. `);
        const times: number[] = [], jobs: number[] = [];
        const rows = () => document.querySelectorAll('[id^="msg-turn-"]'), count = rows().length;
        const slow = new PerformanceObserver(list => jobs.push(...list.getEntries().map(entry => entry.duration)));
        slow.observe({ entryTypes: ['longtask'] });
        let rebuilt = 0;
        const watch = new MutationObserver(list => { for (const change of list) rebuilt += change.addedNodes.length; });
        const list = await until(() => document.querySelector<HTMLElement>('[data-chat-window]'), 'the chat');
        watch.observe(list, { childList: true, subtree: true });
        const scroller = () => { let at = rows()[0]?.parentElement; while (at && !/auto|scroll/.test(getComputedStyle(at).overflowY)) at = at.parentElement; return at; };
        Object.assign(drawn, { count: 0, ms: 0 });
        let late = 0;
        // A new row may fade in once; a row that is there stays the same element and is not paler again. The list follows the words
        const least = { opacity: 1, on: true, below: 0, more: 0 }, last = () => rows()[rows().length - 1], drawnRows: { row: Element; full: boolean }[] = [];
        let swapped = 0;
        void (async () => { await pause(300); while (least.on) {
            await frame();
            const view = scroller(); if (view) { least.more = view.scrollHeight - view.clientHeight; least.below = Math.max(least.below, view.scrollHeight - view.clientHeight - view.scrollTop); }
            for (const [at, row] of [...rows()].slice(count).entries()) {
                const share = seen(row), was = drawnRows[at];
                if (!was || was.row !== row) { if (was) swapped++; drawnRows[at] = { row, full: share > 0.99 }; continue; }
                if (was.full) least.opacity = Math.min(least.opacity, share); else was.full = share > 0.99;
            }
        } })();
        await spoken(turns, id, 'Which of them would you take for the office', sentences, async words => {
            const from = performance.now(); await frame(); times.push(performance.now() - from);
            if (words && !last()?.textContent) late++;
        });
        await pause(500);
        least.on = false; slow.disconnect(); watch.disconnect();
        must(rows().length === count + 2, `${rows().length - count} new rows`);
        const answer = rootOf(last().id.replace('msg-turn-', ''))!, updates = times.length;
        must(answer.textContent!.includes('Sentence 22'), 'the answer is not whole');
        must(!swapped, `${swapped} rows were replaced by new ones`);
        must(least.opacity > 0.99, `a row that was there faded to ${least.opacity.toFixed(2)}`);
        must(!own || least.more > 100, 'the list is not longer than the page, so nothing says that it follows');
        must(least.below < 60, `${Math.round(least.below)} px of the text were below the list`);
        must(!late, `${late} words were not there in the next frame`);
        times.sort((a, b) => a - b);
        return `${updates} updates: ${drawn.count} draws of the page, ${(drawn.ms / updates).toFixed(2)} ms React each, ${(rebuilt / updates).toFixed(1)} nodes built each, frame median ${times[updates >> 1].toFixed(1)} ms, worst ${times.at(-1)!.toFixed(1)} ms, ${jobs.length} tasks over 50 ms, at most ${Math.round(least.below)} px of the text below the list of ${Math.round(least.more)} px`;
    });
    await network('/speech-result', { method: 'POST', body: JSON.stringify(results) });
}

useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: 8011 });
const wanted = new URLSearchParams(location.search), look = wanted.get('look');
useThemeStore.getState().setTheme((look ?? 'dark') as any);
if (look) {
    show([row('u1', 'user', 'Which one?'), row('m1', 'assistant', LONG)]); draw();
    void until(() => rootOf('m1'), 'the answer').then(() => { const store = useSpeechHighlightStore.getState(); if (wanted.get('at') === 'call') store.expect('m1');
        store.setActiveSentence({ messageId: 'm1', sentenceText: 'The first one asks 25 dollars, and it can deliver on Monday.', sentenceIndex: 2 }); store.updateWordProgress(5, 'dollars'); });
} else void run().catch(error => network('/speech-result', { method: 'POST', body: JSON.stringify([...results, { name: 'the page', passed: false, detail: String(error?.stack ?? error) }]) }));
