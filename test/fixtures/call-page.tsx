import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/styles/index.css';
import { ChatWindow, type ChatCall, type ChatJob, type ChatWindowMessage } from '../../packages/ui/src/chat';

/** The chat window with a call, in a real browser: the place of the messages, the voice and the message box. Run by call_browser.mjs. */
type State = { messages: ChatWindowMessage[]; phase: ChatCall['phase']; note?: ChatCall['note']; jobs?: ChatJob[] };
const LONG = 'The meeting notes of the last two weeks are ready. Three questions are still open. '.repeat(12);
const TALK: ChatWindowMessage[] = Array.from({ length: 6 }, (_, i) => ({ id: `m${i}`, role: i % 2 ? 'assistant' as const : 'user' as const, text: LONG }));
let show: (next: Partial<State>) => void = () => {};
function Page() {
    const [state, set] = useState<State>({ messages: [], phase: null });
    show = next => set(old => ({ ...old, ...next }));
    const call: ChatCall = { phase: state.phase, note: state.note, handsFree: true, connectedAt: 1, level: () => .5, onStart() {}, onEnd() {}, onClose() {}, onPause() {}, onResume() {}, look: {}, onLookChange() {} };
    // Agents stand beside a chat without a call too
    const agents = state.jobs && { jobs: state.jobs, onDecideApproval: ({ id }: { id: string }, approved: boolean) => { if (approved) answered.push(id); }, onStopJob: () => {} };
    return <div style={{ height: 800, width: 900 }}><ChatWindow messages={state.messages} onSend={() => {}} call={call} {...agents} /></div>;
}
const answered: string[] = [];
const asks = (id: string): ChatJob => ({ id, title: id, agent: id, status: 'waiting', approval: { id, toolName: 'delete_file', parameters: { path: id } } });
/** Clicks what a pointer that stays on this place would click. */
const clickAt = ({ x, y }: { x: number; y: number }) => (document.elementFromPoint(x, y)?.closest('button') as HTMLElement | null)?.click();
const approveIn = (place: string) => { const button = [...document.querySelectorAll<HTMLElement>(`${place} button`)].filter(item => item.title === 'Approve this call'); must(button.length === 1, `${button.length} approve buttons in ${place}`); const { x, y, width, height } = button[0].getBoundingClientRect(); return { x: x + width / 2, y: y + height / 2 }; };
const pause = (ms: number) => new Promise(done => setTimeout(done, ms));
const must = (ok: unknown, what: string) => { if (!ok) throw Error(what); };
const one = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const box = () => one('[data-composer-root]').lastElementChild!.getBoundingClientRect();
/** From the end of the list of messages to the message box (px). */
const gapNow = () => {
    const lists = [...document.querySelectorAll<HTMLElement>('[data-chat-window] .overflow-y-auto')].filter(list => !list.closest('[data-composer-root]')).sort((a, b) => b.clientHeight - a.clientHeight);
    return Math.round(box().top - lists[0].getBoundingClientRect().bottom);
};
/** The same once nothing moves any more: the box goes from the middle of an empty chat to its end, and a busy computer needs longer for that. */
const gap = async () => {
    let last = NaN, still = 0;
    for (const end = Date.now() + 5000; still < 10; await pause(30)) {
        const now = gapNow();
        still = now === last ? still + 1 : 0;
        last = now;
        must(Date.now() < end, `the box still moves, ${now} px`);
    }
    return last;
};
/** One click on the line, then the way to the other form, which takes longer on a busy computer. */
const form = async (wanted: string) => {
    one('[data-call-grip]').click();
    const now = () => one('[data-call-stage]').dataset.callStage;
    for (const end = Date.now() + 5000; now() !== wanted && Date.now() < end;) await pause(30);
    must(now() === wanted, `the voice is ${now()}, not ${wanted}`);
    await pause(300);
};
const results: { name: string; passed: boolean; detail: string }[] = [];
const check = async (name: string, run: () => Promise<string>) => { try { results.push({ name, passed: true, detail: await run() }); } catch (error) { results.push({ name, passed: false, detail: String(error) }); } };

async function run() {
    await pause(500);
    await check('the messages go down to the box after a call that began in an empty chat in the large form', async () => {
        show({ messages: TALK, phase: null });
        await pause(600);
        const without = await gap();
        show({ messages: [], phase: 'speaking' });
        await pause(900);
        await form('large');
        show({ messages: TALK });
        await pause(900);
        const large = await gap();
        await form('small');
        const small = await gap();
        must(Math.abs(large - without) <= 1 && Math.abs(small - without) <= 1, `without a call ${without} px, large ${large} px, small ${small} px`);
        return `${without} px without a call, in the large form and in the small one`;
    });
    await check('the greeting of an empty chat stands over the large voice', async () => {
        show({ messages: [], phase: 'speaking' });
        await pause(900);
        await form('large');
        const words = one('[data-chat-window] h1').getBoundingClientRect(), stage = one('[data-call-stage]').getBoundingClientRect(), over = stage.top - words.bottom;
        must(stage.height > 200 && over >= 0 && words.top >= 0, `voice ${Math.round(stage.height)} px high, greeting ends ${Math.round(over)} px over it`);
        await form('small');
        return `${Math.round(over)} px between them, voice ${Math.round(stage.height)} px high`;
    });
    await check('the box keeps its height while a note is shown', async () => {
        show({ messages: TALK, phase: 'ready' });
        await pause(600);
        const before = box().height, heights = new Set<number>();
        show({ note: { title: 'The speech model could not be loaded because the graphics card has too little free memory', hint: 'Choose a smaller one', failed: true, action: { label: 'Open the voice settings of the App', onSelect() {} } } });
        for (let i = 0; i < 8; i += 1) { await pause(60); heights.add(box().height); }
        must(one('[data-call-words]').textContent!.includes('could not be loaded'), 'the note is not there');
        const line = one('[data-call-grip]').getBoundingClientRect(), help = one('[data-chat-call] button:not([data-call-part])').getBoundingClientRect();
        must(help.left >= line.right - 1, 'the button lies on the line');
        show({ note: null });
        await pause(400);
        heights.add(box().height);
        must(heights.size === 1 && heights.has(before), `${before} px before, then ${[...heights].join(', ')}`);
        return `${before} px before, with and after it`;
    });
    for (const [where, place] of [['on the box', '[data-chat-jobs]'], ['in the list of agents', '[data-chat-agents] [role=dialog]']]) await check(`several agents wait: a click ${where} answers only the question that was read`, async () => {
        answered.length = 0;
        const second: ChatJob = { id: 'second', title: 'second', agent: 'second', status: 'working' };
        show({ messages: TALK, phase: null, note: null, jobs: [second, asks('first')] });
        await pause(400);
        if (place.includes('dialog')) one('[data-chat-agents] button').click();
        await pause(800);
        const at = approveIn(place);
        // A younger agent begins to wait, just before the click and long before it
        show({ jobs: [asks('second'), asks('first')] });
        await pause(100);
        clickAt(at);
        await pause(900);
        must(!answered.includes('second'), `the click reached ${answered}`);
        clickAt(approveIn(place));
        await pause(100);
        const read = [...answered];
        must(read.length && read.every(id => id === 'first'), `answered: ${read}`);
        // The first is answered: the second click of a double click comes when the next one stands there
        show({ jobs: [asks('second'), { ...asks('first'), status: 'working', approval: undefined }] });
        await pause(60);
        for (const button of document.querySelectorAll<HTMLElement>(`${place} button`)) if (button.title === 'Approve this call') button.click();
        must(answered.length === read.length, `a double click reached ${answered}`);
        await pause(900);
        clickAt(approveIn(place));
        await pause(100);
        must(answered.at(-1) === 'second', `the next question was not answered: ${answered}`);
        if (place.includes('dialog')) one('[data-chat-agents] button').click();
        show({ jobs: undefined });
        return `answered in this order: ${answered.join(', ')}`;
    });
}
createRoot(document.getElementById('root')!).render(<Page />);
void run().catch(error => results.push({ name: 'the page', passed: false, detail: String(error?.stack ?? error) })).then(() => fetch('/call-result', { method: 'POST', body: JSON.stringify(results) }));
