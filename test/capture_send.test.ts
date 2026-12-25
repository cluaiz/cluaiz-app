// Bundle as chat_waiting_send.test.ts (see test/README.md)
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';
import { newWindow, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { fakeCapture, wav, type FakeCapture } from './helpers/fakeCapture';
import { ChatWorkspace } from '../src/features/chat/components/ChatWorkspace';
import { clipFile } from '../src/features/chat/capture/clipParts';
import { recordClip } from '../src/features/chat/capture/nativeCapture';
import { compactSession } from '../src/features/chat/utils/compactChat';
import { useChatStore } from '../src/store/chat/useChatStore';
import { useProvidersStore } from '../src/store/cloud/useProvidersStore';
import { useConnectionStore } from '../src/store/engine/useConnectionStore';
import { useEngineStore } from '../src/store/engine/useEngineStore';
import { toast } from '../packages/ui/src/feedback';

/** The real ChatWorkspace, its Send and its chat store with a recording: what the Engine gets, and how often. */
const element = (type: unknown, props: object) => ({ type, props });
Object.assign((runtime as any).default, { jsx: element, jsxs: element, createElement: element });
Object.assign(globalThis, { requestAnimationFrame: (run: () => void) => setTimeout(run), cancelAnimationFrame: clearTimeout, CSS: { supports: () => false, escape: (text: string) => text }, document: Object.assign(new EventTarget(), { body: { style: {} }, documentElement: { classList: { contains: () => false } }, querySelector: () => null }) });
class Reader {
    result = ''; onload?: () => void; onerror?: (error: unknown) => void;
    async readAsDataURL(blob: Blob) {
        try { this.result = `data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString('base64')}`; } catch (error) { this.onerror?.(error); return; }
        this.onload?.();
    }
}
Object.assign(globalThis, { FileReader: Reader });
const find = (node: any, has: (props: any) => boolean): any => {
    if (Array.isArray(node)) { for (const child of node) { const hit = find(child, has); if (hit) return hit; } return null; }
    if (!node?.props) return null;
    return has(node.props) ? node.props : find(Object.values(node.props).filter(value => value && typeof value === 'object'), has);
};
const nap = (ms: number) => new Promise(done => setTimeout(done, ms));
const HEARS = 'hears', DEAF = 'deaf', BLIND = 'blind';

let view: any, capture: FakeCapture, said: string[], requests: any[], heard: number, listenMs: number;
const chat = () => find(view.out, props => 'onSend' in props && 'messages' in props);
const texts = (id: string) => useChatStore.getState().sessions[id].messages.filter(item => item.sender === 'user').map(item => item.text);
const kinds = (content: any) => Array.isArray(content) ? content.map(part => part.type) : content;
const choose = async (model: string) => {
    useEngineStore.setState({ permissions: { chat_models: { text: model }, stt_models: { audio: 'stt' } } } as any);
    await nap(80);
};

beforeEach(async () => {
    newWindow();
    capture = fakeCapture();
    said = []; requests = []; heard = 0; listenMs = 0;
    for (const kind of ['info', 'error'] as const) (toast as any)[kind] = (text: string) => { said.push(text); };
    const engine = new FakeVoiceEngine();
    globalThis.fetch = (async (url: unknown, options: any) => {
        const body = JSON.parse(String(options?.body ?? '{}')), model = body.params?.model;
        if (body.method === 'system.plan') return Response.json({ jsonrpc: '2.0', id: body.id, result: { execution_plan: { context_window: 65_536 },
            model_info: { attachment_processing: [{ input: 'video', formats: ['mp4'] }], inputs: [{ type: 'image', available: model !== BLIND }, { type: 'audio', available: model === HEARS }] } } });
        if (String(url).endsWith('/audio/transcriptions')) { heard++; await nap(listenMs); return Response.json({ text: 'Open the menu.' }); }
        if (String(url).endsWith('/chat/completions')) {
            requests.push(body);
            if (!body.stream) return Response.json({ choices: [{ message: { content: 'A summary' } }] });
            return new Response('data: {"choices":[{"delta":{"content":"Fine."}}]}\n\ndata: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
        }
        return engine.fetch(url, options);
    }) as typeof fetch;
    useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: 8011 });
    useEngineStore.setState({ initEngineSettings: async () => {}, installedModelsMap: {} } as any);
    useProvidersStore.setState({ providers: [], catalogue: [], chatModel: null } as any);
    const session = (id: string) => ({ id, title: id, messages: [], hasOlderMessages: false });
    for (const id of ['chat-a', 'chat-b']) engine.logs.set(id, []);
    useChatStore.setState({ activeSessionId: 'chat-a', streamingSessionId: null, sessions: { 'chat-a': session('chat-a'), 'chat-b': session('chat-b') } } as any);
    view = (runtime as any).mount(() => (ChatWorkspace as any)({}));
    await choose(DEAF);
});
afterEach(() => { view.unmount(); useChatStore.setState({ streamingSessionId: null }); });

const recording = async (seconds = 12) => {
    capture.record = { ...(capture.record as any), seconds, sound: { wav: wav(seconds), spoken: [{ start: 3.2, end: 4 }] } };
    const file = clipFile((await recordClip('area', 30, true))!, 'Screen.mp4');
    return { id: 'clip', name: file.name, size: file.size, type: file.type, file, seconds, sound: true } as any;
};
const send = (text: string, attachments: any[] = []) => chat().onSend(text, { attachments, skills: [], files: [] }) as Promise<boolean>;
const answered = async (count: number) => { await until(() => requests.length === count && !useChatStore.getState().streamingSessionId); await nap(50); };
/** No sound for the model in any message, and what the Engine compares, the texts, as they were. */
const deaf = (messages: any[]) => {
    for (const { content } of messages) if (Array.isArray(content)) for (const part of content) {
        assert.ok(!['audio_url', 'input_audio'].includes(part.type), part.type);
        if (part.type === 'video_url') assert.notEqual(part.video_url.include_audio, true);
    }
};
const words = (messages: any[]) => messages.map(({ content }) => Array.isArray(content) ? content.filter(part => part.type === 'text').map(part => `${part.text}\n`).join('').trimEnd() : content);

test('Enter twice while speech becomes text: the message goes out once, and the user reads why', async () => {
    listenMs = 300;
    const clip = await recording();
    const both = await Promise.all([send('What happens?', [clip]), nap(100).then(() => send('What happens?', [clip]))]);
    await answered(1);
    assert.deepEqual([both, texts('chat-a'), heard], [[true, false], ['What happens?'], 1]);
    assert.ok(said.some(text => /recording is still being prepared/.test(text)), said.join(' | '));
    // The lock is gone with the message
    assert.equal(await send('And then?'), true);
    await answered(2);
});

test('two Enters at the same moment send one message', async () => {
    const clip = await recording();
    const both = await Promise.all([send('x', [clip]), send('x', [clip])]);
    await answered(1);
    assert.deepEqual([both.filter(Boolean).length, texts('chat-a')], [1, ['x']]);
});

test('a message that could not be prepared leaves no lock', async () => {
    const clip = await recording();
    await choose(BLIND);
    const quiet = console.error;
    console.error = () => {};
    assert.equal(await send('x', [clip]), false);
    console.error = quiet;
    assert.equal(await send('y'), true);
    await answered(1);
});

test('the user opens another chat while speech becomes text: nothing is sent, at once, and the other chat can send', async () => {
    listenMs = 3000;
    const going = send('About A', [await recording()]);
    await nap(200);
    useChatStore.setState({ activeSessionId: 'chat-b' });
    await nap(20);
    const at = performance.now();
    assert.equal(await send('In B'), true);
    assert.equal(await going, false, 'the message box keeps it');
    assert.ok(performance.now() - at < 1000, 'not only when the words are there');
    await answered(1);
    assert.deepEqual([texts('chat-a'), texts('chat-b')], [[], ['In B']]);
    assert.ok(said.some(text => /another chat/.test(text)), said.join(' | '));
});

test('"Preparing your recording" is said for a recording, not for another file', async () => {
    const slow = new File(['x'], 'a.png', { type: 'image/png' });
    slow.arrayBuffer = async () => { await nap(1800); return new ArrayBuffer(1); };
    await send('x', [{ id: 'a', name: 'a.png', size: 1, type: 'image/png', file: slow }]);
    assert.ok(!said.some(text => /recording/i.test(text)), said.join(' | '));
    await answered(1);
    listenMs = 1800;
    await send('y', [await recording()]);
    assert.ok(said.some(text => /Preparing your recording/.test(text)), said.join(' | '));
    await answered(2);
});

for (const [form, seconds] of [['inside the MP4', 12], ['beside the pictures', 20]] as const) test(`a recording with sound ${form}, then a model without: later messages go without it, with the same texts`, async () => {
    await choose(HEARS);
    await send('What happens?', [await recording(seconds)]);
    await answered(1);
    const first = requests[0].messages.at(-1).content;
    assert.ok(first.some((part: any) => part.type === 'audio_url' || part.video_url?.include_audio), kinds(first).join());
    // The same model: nothing is taken away
    await send('Go on');
    await answered(2);
    assert.deepEqual(requests[1].messages[0].content, first);
    await choose(DEAF);
    await send('And now?');
    await answered(3);
    const { messages, model } = requests[2];
    assert.equal(model, DEAF);
    deaf(messages);
    assert.deepEqual(words(messages), [...words(requests[1].messages), 'Fine.', 'And now?']);
    assert.ok(messages[0].content.some((part: any) => part.type === 'video_url' || part.type === 'image_url'), 'the pictures stay');
    assert.deepEqual(useChatStore.getState().sessions['chat-a'].messages[0].parts, first, 'the chat keeps the sound');
    // Back to the first model: it hears it again
    await choose(HEARS);
    await send('Again');
    await answered(4);
    assert.deepEqual(requests[3].messages[0].content, first);
});

test('the same for a connection: sound stays only for one whose list names it', async () => {
    await choose(HEARS);
    await send('What happens?', [await recording(20)]);
    await answered(1);
    const connect = async (inputs: string[] | undefined) => {
        useProvidersStore.setState({ providers: [{ name: 'p', base_url: 'https://p.example/v1', models: [{ id: 'm', model: 'p/m', kind: 'chat', metadata: { name: 'M', inputs } }] }], chatModel: 'p/m' } as any);
        await nap(80);
    };
    let count = 1;
    for (const [inputs, sound] of [[['text', 'image'], false], [undefined, false], [['text', 'image', 'audio'], true]] as const) {
        await connect(inputs as string[] | undefined);
        await send('Next');
        await answered(++count);
        assert.equal(requests.at(-1).model, 'p/m');
        assert.equal(kinds(requests.at(-1).messages[0].content).includes('audio_url'), sound, String(inputs));
    }
});

test('a compaction by a model without sound goes without it too', async () => {
    await choose(HEARS);
    await send('What happens?', [await recording()]);
    await answered(1);
    await choose(DEAF);
    await compactSession('chat-a', false);
    const { messages } = requests.at(-1);
    assert.match(String(messages.at(-1).content), /^Summarize/);
    deaf(messages);
});
