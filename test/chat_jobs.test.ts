// Bundle with --alias:react=./test/helpers/hookReact (see test/README.md)
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { mount } from './helpers/hookReact';
import { app, mic, newWindow, speaker, until } from './helpers/callHarness';
import { FakeVoiceEngine, type FakeJob } from './helpers/fakeVoiceEngine';
import { useChatJobs } from '../src/features/chat/jobs/useChatJobs';
import { newestOfEach, useJobStore } from '../src/features/chat/jobs/jobStore';
import { jobText } from '../src/features/chat/jobs/jobText';
import { useChatStore } from '../src/store/chat/useChatStore';
import { useConnectionStore } from '../src/store/engine/useConnectionStore';
import { useProfileAccess } from '../src/features/profile/ProfileAccessState';
import { buildChatHistory, selectChatContext } from '../src/features/chat/utils/chatRequest';

/** Agents that work beside a chat: the cards, the results in the chat, and their reports in a call. */
let engine: FakeVoiceEngine, open: { unmount(): void; call?: { settled(): Promise<void> } }[] = [];
beforeEach(() => { engine = new FakeVoiceEngine(); engine.agents = true; newWindow(); Object.assign(speaker, { played: 0, stopped: 0, speed: 20 }); useJobStore.setState({ jobs: {}, open: null }); });
// A call that has ended still brings its last texts into the chat; the chat of the next test has the same name
afterEach(async () => { for (const item of open.splice(0)) { item.unmount(); await item.call?.settled(); } });
const nap = (ms: number) => new Promise(done => setTimeout(done, ms));
const session = (id: string, messages: any[] = []) => ({ id, title: '', messages, hasOlderMessages: false }) as any;
const rowsOf = (chat = 'chat-a') => useChatStore.getState().sessions[chat].messages;
/** What the user reads. */
const shown = (chat?: string) => rowsOf(chat).map(message => [message.sender, jobText(message), ...(message.job ? [message.job.now ?? message.job.status] : [])]);
const typed = (chat = 'chat-a') => { engine.logs.set(chat, []); engine.log(chat, 'app.message', { msg_id: 'm1', message: { id: 'm1', sender: 'user', text: 'Typed before', date: 1, time: '' } }); };

/** The chat with its agents, with or without a call; `chat.id` is the open one. */
function page(over: { enabled?: boolean; approvalMode?: string } = {}) {
    const a = app(engine), told: string[] = [], props = { id: 'chat-a' as string | null, enabled: true, ...over };
    const hook = mount(() => useChatJobs(props.id, props.enabled, text => told.push(text), props.approvalMode));
    open.push(hook, a);
    return { a, told, props, render: () => hook.render(), get jobs() { return hook.out as ReturnType<typeof useChatJobs>; } };
}
/** The page goes away, and a look at the log that was on its way is over: the next test has a chat with the same name. */
const leave = async () => { for (const item of open.splice(0)) item.unmount(); await nap(300); };
const cards = (p: ReturnType<typeof page>) => p.jobs.cards.map(card => [card.title, card.status]);
const call = async (p: ReturnType<typeof page>) => { p.a.call.onStart(); await p.a.phase('ready'); };
const say = async (p: ReturnType<typeof page>) => { const before = engine.received.length; p.a.call.onTalk!('start'); mic.say(2048); p.a.call.onTalk!('send'); await until(() => engine.received.length > before); };

for (const count of [1, 4]) for (const own of [true, false]) test(`${count} agents in a call, ${own ? 'the App' : 'the Engine'} keeps the view: each has one card, then its result and the report, once and in order`, async () => {
    if (own) typed();
    const p = page();
    await call(p);
    const list = Array.from({ length: count }, (_, at) => engine.startJob('chat-a', `Agent ${at}`));
    p.jobs.poke();
    await until(() => p.jobs.cards.length === count && shown().length === count);
    assert.deepEqual(shown(), list.map(() => ['job', '', 'working']));
    engine.stepJob(list[0], 'Reading a page');
    p.jobs.poke();
    await until(() => p.jobs.cards.some(card => card.step === 'Reading a page'));
    // What an agent does is in its card and its own conversation, never a message of this chat
    assert.equal(rowsOf().length, count);
    for (const job of list) engine.endJob(job, 'completed', `Result of ${job.title}`);
    p.jobs.poke();
    await until(() => shown().length === count * 2 && rowsOf().every(row => !row.id.startsWith('voice-live')), 8000);
    await p.a.call.settled();
    const all = list.flatMap(job => [['job', `Result of ${job.title}`, 'completed'], ['assistant', `${job.agent_name} is done.`]]);
    assert.deepEqual(shown(), all);
    assert.deepEqual(engine.view('chat-a').slice(own ? 1 : 0).map(row => [row.sender, jobText(row), ...(row.job ? [row.job.status] : [])]), all);
    // The next question gives the results to the model as input, not as an answer of its own
    const sent = buildChatHistory(selectChatContext(rowsOf()) as any) as any[];
    assert.deepEqual(sent.map(item => item.role), list.flatMap(() => ['user', 'assistant']));
    // With the line for the model, as in the Engine's log: another text there would count as a message that the user has edited
    assert.deepEqual(sent.flatMap(item => item.role === 'user' ? [item.content] : []), list.map(job => `[Background job] ${job.title}: completed\n\nResult of ${job.title}`));
});

test('reload during the work and after it: the card and the result are there again, once', async () => {
    typed();
    let p = page();
    const job = engine.startJob('chat-a', 'Reader');
    p.jobs.poke();
    await until(() => shown().length === 1);
    const reload = async () => { for (const item of open.splice(0)) item.unmount(); useJobStore.setState({ jobs: {}, open: null }); p = page(); useChatStore.setState({ sessions: { 'chat-a': session('chat-a', engine.view('chat-a')) } }); p.jobs.poke(); };
    await reload();
    await until(() => shown().length === 2);
    assert.deepEqual([shown()[1], cards(p)], [['job', '', 'working'], [['Reader', 'working']]]);
    engine.endJob(job, 'completed', 'Found it', undefined, true);
    p.jobs.poke();
    await until(() => shown().some(row => row[2] === 'completed'), 5000);
    await reload();
    await nap(200);
    assert.deepEqual([shown().filter(row => row[0] === 'job'), cards(p)], [[['job', 'Found it', 'completed']], [['Reader', 'done']]]);
});

for (const own of [true, false]) test(`without a call: a result comes into the open chat, and into one that is opened later (${own ? 'the App' : 'the Engine'} keeps the view)`, async () => {
    if (own) typed();
    const p = page(), job = engine.startJob('chat-a', 'Reader');
    p.jobs.poke();
    await until(() => p.jobs.cards.length === 1);
    engine.endJob(job, 'completed', 'Found it');
    p.jobs.poke();
    await until(() => shown().at(-1)?.[2] === 'completed', 5000);
    assert.equal(shown().filter(([sender]) => sender === 'assistant').length, 0, 'the empty row behind it is not drawn');
    if (!own) return;
    const late = engine.startJob('chat-b', 'Late');
    typed('chat-b');
    engine.endJob(late, 'failed', 'No connection');
    engine.log('chat-b', 'message', { role: 'user', text: '[Background job] Late: failed\n\nNo connection', pos: 0, job: { task_id: late.task_id, title: 'Late', agent: 'late', session_id: late.session_id, status: 'failed' } });
    engine.log('chat-b', 'message', { role: 'assistant', text: '', pos: 1 });
    useChatStore.setState(state => ({ activeSessionId: 'chat-b', sessions: { ...state.sessions, 'chat-b': session('chat-b', engine.view('chat-b')) } }));
    p.props.id = 'chat-b'; p.render();
    await until(() => shown('chat-b').some(row => row[2] === 'failed'), 5000);
});

test('an approval: the card asks; yes and no go to the Engine once, and the agent goes on', async () => {
    const p = page(), job = engine.startJob('chat-a', 'Writer');
    const first = engine.askJob(job, 'write_file');
    p.jobs.poke();
    await until(() => p.jobs.approvals.length === 1);
    assert.deepEqual([cards(p), p.jobs.approvals[0].toolName], [[['Writer', 'waiting']], 'Writer: write_file']);
    assert.equal(await p.jobs.decide('another one', true), false);
    assert.equal(await p.jobs.decide(first, true), true);
    await until(() => !p.jobs.approvals.length && cards(p)[0][1] === 'working');
    const second = engine.askJob(job, 'delete_file');
    p.jobs.poke();
    await until(() => p.jobs.approvals.length === 1);
    await p.jobs.decide(second, false, 'Keep it');
    await until(() => cards(p)[0][1] === 'working');
    assert.deepEqual([engine.count('approvals.approve'), engine.count('approvals.reject'), p.told], [1, 1, []]);
});

test('an answered question is gone from every place at once, before the list is read again', async () => {
    const p = page(), job = engine.startJob('chat-a', 'Writer');
    const id = engine.askJob(job, 'write_file');
    p.jobs.poke();
    await until(() => p.jobs.cards[0]?.status === 'waiting');
    const reply = engine.reply.bind(engine);
    engine.reply = async body => { if (body.method === 'work.list') await nap(1500); return reply(body); };
    await p.jobs.decide(id, true);
    await nap(20);
    assert.deepEqual([p.jobs.cards.map(card => [card.status, card.approval]), p.jobs.approvals], [[['working', undefined]], []]);
});

test('the same list again draws nothing', async () => {
    const p = page();
    engine.startJob('chat-a', 'Reader');
    p.jobs.poke();
    await until(() => p.jobs.cards.length === 1);
    const before = useJobStore.getState().jobs, reads = engine.count('work.list');
    p.jobs.poke();
    await until(() => engine.count('work.list') > reads + 1, 5000);
    assert.equal(useJobStore.getState().jobs, before);
});

test('an error while the rows are drawn: the list is read on', async () => {
    const p = page();
    engine.startJob('chat-a', 'Reader');
    let throws = true;
    const stop = useChatStore.subscribe(() => { if (throws) { throws = false; throw new Error('a row could not be drawn'); } });
    p.jobs.poke();
    await until(() => !throws);
    engine.startJob('chat-a', 'Writer');
    await until(() => p.jobs.cards.length === 2, 6000).finally(stop);
});

test('an approval that nobody answered in time: its card goes, and the user is told', async () => {
    const p = page(), job = engine.startJob('chat-a', 'Writer'), id = engine.askJob(job, 'write_file');
    p.jobs.poke();
    await until(() => p.jobs.approvals.length === 1);
    Object.assign(job, { status: 'working', approval: null });
    assert.equal(await p.jobs.decide(id, true), true);
    assert.match(p.told[0], /That question is over/);
    assert.equal(p.jobs.approvals.length, 0);
});

test('Stop: the agent ends without a result, and its card says so; one that has just ended by itself is no error', async () => {
    const p = page(), one = engine.startJob('chat-a', 'One'), two = engine.startJob('chat-a', 'Two');
    p.jobs.poke();
    await until(() => p.jobs.cards.length === 2);
    await p.jobs.stop(one.task_id);
    engine.endJob(two, 'completed', 'Done');
    await p.jobs.stop(two.task_id);
    assert.deepEqual([Object.fromEntries(cards(p)), p.told], [{ One: 'stopped', Two: 'done' }, []]);
    p.jobs.poke();
    await nap(50);
    assert.equal(p.jobs.cards.length, 2);
});

test('an agent gets its next message: a lost reply starts one job, a busy agent is said, and the approval mode goes along', async () => {
    const p = page({ approvalMode: 'strict' }), job = engine.startJob('chat-a', 'Reader');
    p.jobs.poke();
    await until(() => p.jobs.list.length === 1);
    await assert.rejects(p.jobs.goOn(p.jobs.list[0], 'More'), /still works/);
    engine.endJob(job, 'completed', 'Done');
    engine.lose['work.start'] = 1;
    await p.jobs.goOn(p.jobs.list[0], 'More');
    assert.equal([...engine.jobs.values()].filter(item => item.title === 'More').length, 1);
    const asked = engine.asked.filter(item => item.method === 'work.start').map(item => item.params);
    assert.deepEqual([asked.at(-1).request_id === asked.at(-2).request_id, asked[0].request_id === asked[1].request_id, asked.at(-1).approval_mode, asked.at(-1).agent], [true, false, 'strict', 'reader']);
});

test('agents that are over stay for the whole chat: how each ended, also after a reload, and their steps can be read', async () => {
    let p = page();
    const [one, two, three] = ['One', 'Two', 'Three'].map(name => engine.startJob('chat-a', name));
    engine.startJob('chat-a', 'Four');
    p.jobs.poke();
    await until(() => p.jobs.cards.length === 4);
    engine.endJob(one, 'completed', 'Found it');
    engine.endJob(two, 'failed', 'No connection');
    engine.endJob(three, 'cancelled', '');
    const all = { One: 'done', Two: 'failed', Three: 'stopped', Four: 'working' };
    p.jobs.poke();
    await until(() => cards(p).filter(card => card[1] !== 'working').length === 3);
    assert.deepEqual(Object.fromEntries(cards(p)), all);
    for (const item of open.splice(0)) item.unmount();
    useJobStore.setState({ jobs: {}, open: null });
    p = page();
    p.jobs.poke();
    await until(() => p.jobs.cards.length === 4);
    assert.deepEqual(Object.fromEntries(cards(p)), all);
    assert.ok(p.jobs.cards.find(card => card.title === 'One')!.endedAt);
    assert.ok(Array.isArray(await p.jobs.steps(one.task_id)));
    await leave();
});

test('an agent that gets more work is one agent, with the state of its newest work; a question of older work is not hidden by it', async () => {
    const p = page(), first = engine.startJob('chat-a', 'Reader');
    p.jobs.poke();
    await until(() => p.jobs.list.length === 1);
    engine.endJob(first, 'failed', 'No connection');
    p.jobs.poke();
    await until(() => cards(p)[0][1] === 'failed');
    await p.jobs.goOn(p.jobs.list[0], 'Try again');
    await until(() => p.jobs.list.length === 2);
    assert.deepEqual(cards(p), [['Try again', 'working']]);
    const second = [...engine.jobs.values()].find(job => job.title === 'Try again')!;
    engine.endJob(second, 'completed', 'Found it');
    p.jobs.poke();
    await until(() => cards(p)[0][1] === 'done');
    assert.deepEqual(cards(p), [['Try again', 'done']]);
    const job = (task_id: string, status: string) => ({ ...p.jobs.list[0], task_id, status }) as any;
    assert.deepEqual(newestOfEach([job('new', 'failed'), job('old', 'input_required')]).map(item => item.task_id), ['old']);
    await leave();
});

for (const [what, set] of Object.entries({ 'an older Engine': () => { engine.agents = false; }, 'a sign-in without the right': () => { engine.refusesWork = { code: -32002, message: 'permission denied' }; } })) test(`${what}: nothing is shown, and nothing is asked again and again`, async () => {
    set();
    const p = page();
    await nap(2500);
    assert.deepEqual([p.jobs.cards, p.told, shown(), engine.count('work.list')], [[], [], [], 1]);
});

test('a private chat asks for no agents', async () => {
    const p = page({ enabled: false });
    await nap(50);
    assert.deepEqual([engine.count('work.list'), p.jobs.cards], [0, []]);
});

test('two chats: each shows its own agents, and a result goes into its own chat', async () => {
    typed(); typed('chat-b');
    const p = page(), mine = engine.startJob('chat-a', 'Mine');
    engine.startJob('chat-b', 'Theirs');
    p.jobs.poke();
    await until(() => cards(p).length === 1);
    useChatStore.setState(state => ({ activeSessionId: 'chat-b', sessions: { ...state.sessions, 'chat-b': session('chat-b') } }));
    p.props.id = 'chat-b'; p.render();
    await until(() => cards(p)[0]?.[0] === 'Theirs');
    engine.endJob(mine, 'completed', 'Mine is done');
    await nap(100);
    assert.deepEqual(shown('chat-b'), [['job', '', 'working']]);
    p.props.id = 'chat-a'; p.render();
    await until(() => shown().some(row => row[2] === 'completed'), 5000);
});

test('another Engine or another sign-in: the agents of the one before are gone at once', async () => {
    const p = page();
    engine.startJob('chat-a', 'Reader');
    p.jobs.poke();
    await until(() => p.jobs.cards.length === 1);
    engine.agents = false;
    useProfileAccess.setState(state => ({ credentialEpoch: (state as any).credentialEpoch + 1 }) as any);
    await until(() => !p.jobs.cards.length);
    engine.agents = true;
    useConnectionStore.setState({ port: 8012 });
    await until(() => p.jobs.cards.length === 1);
});

test('the Engine is away and starts again: the agent it ended says why, and is no result', async () => {
    const p = page(), job = engine.startJob('chat-a', 'Reader');
    p.jobs.poke();
    await until(() => p.jobs.cards.length === 1);
    engine.down = true;
    p.jobs.poke();
    await nap(50);
    assert.deepEqual(cards(p), [['Reader', 'working']]);
    engine.down = false;
    Object.assign(job, { status: 'failed', reason: 'engine_restarted', ended_at: new Date().toISOString() });
    await until(() => cards(p)[0][1] === 'failed', 5000);
    assert.ok(p.jobs.cards[0].step && !p.jobs.cards[0].step.includes('_'), p.jobs.cards[0].step);
    assert.equal(shown().length, 1);
});

test('the user begins to talk while a report begins: no word is lost, and the report is told later, once', async () => {
    typed();
    const p = page();
    engine.turns = [{ said: 'My question', answer: 'My answer', parts: [320] }];
    await call(p);
    const job = engine.startJob('chat-a', 'Reader');
    p.a.call.onTalk!('start');
    engine.endJob(job, 'completed', 'Found it', { answer: 'The reader is done.', deltas: ['The reader is done.'], parts: [1600], takes: 60 });
    await nap(45);
    mic.say(4096);
    p.a.call.onTalk!('send');
    await until(() => engine.received.length === 1);
    assert.equal(engine.received[0], 4096);
    await until(() => shown().some(row => row[1] === 'The reader is done.') && rowsOf().every(row => !row.id.startsWith('voice-live')), 8000);
    await p.a.call.settled();
    const texts = shown().map(row => row[1]);
    assert.deepEqual(texts, ['My question', 'My answer', 'Found it', 'The reader is done.']);
});

test('the user talks over a report that is heard already: it stays as far as it was told, and is not told again', async () => {
    speaker.speed = 1;
    const p = page();
    engine.turns = [{ said: 'Stop', answer: 'Yes.', parts: [160] }];
    await call(p);
    const job = engine.startJob('chat-a', 'Reader');
    engine.endJob(job, 'completed', 'Found it', { answer: 'One. Two.', deltas: ['One. ', 'Two.'], parts: [1600, 64000], gaps: [0, 50] });
    await until(() => engine.count('voice.played') >= 1, 5000);
    speaker.speed = 20;
    await say(p);
    await until(() => shown().some(row => row[1] === 'Yes.'), 8000);
    await p.a.call.settled();
    assert.equal(shown().filter(row => row[0] === 'job').length, 1);
    assert.equal(engine.calls.values().next().value!.reports.length, 0);
});

test('the call ends before a report was heard: the result comes into the chat without it', async () => {
    typed();
    speaker.speed = 1;
    const p = page();
    await call(p);
    const job = engine.startJob('chat-a', 'Reader');
    p.jobs.poke();
    engine.endJob(job, 'completed', 'Found it', { answer: 'One.', deltas: ['One.'], parts: [64000] });
    await p.a.phase('thinking');
    p.a.call.onEnd();
    p.jobs.poke();
    await until(() => shown().some(row => row[2] === 'completed') && rowsOf().every(row => !row.id.startsWith('voice-live')), 8000);
    assert.equal(shown().filter(row => row[0] === 'job').length, 1);
});

test('a new chat that a call has made: the agent the voice sends out is there from its start', async () => {
    const p = page();
    await call(p);
    engine.startJob('chat-a', 'Reader');
    // The event of the call asks for the list; the page passes it on
    await until(() => engine.asked.some(item => item.method === 'voice.events'));
    p.jobs.poke();
    await until(() => cards(p).length === 1 && shown().length === 1);
});
