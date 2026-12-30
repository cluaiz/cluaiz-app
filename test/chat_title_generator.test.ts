import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maybeGenerateChatTitle, sanitizeGeneratedTitle } from '../src/features/chat/utils/chatTitleGenerator';
import { parseRibbonTag, resolveRibbonColor } from '../packages/ui/src/display/ChatRibbon';
import { useChatStore } from '../src/store/chat/useChatStore';
import { useConnectionStore } from '../src/store/engine/useConnectionStore';
import { chatStorageManager } from '../src/services/storage/ChatStorageManager';
import { chatRecordsApi } from '../src/api/engine/chat/chatHistory.api';

test('sanitizeGeneratedTitle strips quotes, think tags, markdown, prefixes and rejects placeholders', () => {
    assert.equal(sanitizeGeneratedTitle('Title: "**Temp Folder Cleanup**"'), 'Temp Folder Cleanup');
    assert.equal(sanitizeGeneratedTitle('<think>reasoning step 1</think>\nQuick Greeting'), 'Quick Greeting');
    assert.equal(sanitizeGeneratedTitle('<think>unterminated reasoning'), '');
    assert.equal(sanitizeGeneratedTitle('Untitled chat'), '');
    assert.equal(sanitizeGeneratedTitle('New Chat'), '');
    assert.ok(sanitizeGeneratedTitle('A very detailed explanation about how memory allocation works in modern kernels').length <= 48);
});

test('the title request has only values that the Engine takes', async t => {
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata'] as const) t.mock.method(chatStorageManager, name, async () => {});
    t.mock.method(chatRecordsApi, 'saveHeader', async (id: string, title?: string) => ({ id, title, last_seq: 0 }));
    // `ThinkingBudget::parse` in the Engine's settings.rs
    const taken = (value: unknown) => value === undefined || /^(auto|low|minimal|medium|standard|high|max|extreme|\d+)?$/i.test(String(value).trim());
    t.mock.method(globalThis, 'fetch', async (_url: unknown, options: any) => {
        const body = JSON.parse(options.body);
        return taken(body.reasoning_effort) ? Response.json({ choices: [{ message: { content: 'Garden Watering Plan' } }] })
            : Response.json({ error: { message: `reasoning_effort '${body.reasoning_effort}': use auto, low, medium, high, max or a number of tokens` } }, { status: 422 });
    });
    useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: 8011 });
    const chat = { id: 's-title-3', title: '', createdAt: 1, updatedAt: 2, messages: [{ id: 'u', sender: 'user', text: 'When do I water tomatoes?', time: '', date: 1 }, { id: 'a', sender: 'assistant', text: 'In the morning.', time: '', date: 2 }] };
    useChatStore.setState({ activeSessionId: chat.id, sessions: { [chat.id]: chat } } as any);
    await maybeGenerateChatTitle({ sessionId: chat.id, model: 'test-model' });
    assert.equal(useChatStore.getState().sessions[chat.id].title, 'Garden Watering Plan');
});

test('a chat whose first answer was stopped is named after its question, and again after the next answer', async t => {
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata'] as const) t.mock.method(chatStorageManager, name, async () => {});
    t.mock.method(chatRecordsApi, 'saveHeader', async (id: string, title?: string) => ({ id, title, last_seq: 0 }));
    const fetched = t.mock.method(globalThis, 'fetch', async () => Response.json({ choices: [{ message: { content: 'Garden Watering Plan' } }] }));
    useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: 8011 });
    const question = { id: 'u', sender: 'user', text: 'When do I water tomatoes?', time: '', date: 1 };
    const titleOf = () => useChatStore.getState().sessions['s-title-4'].title;
    const show = (messages: unknown[], title = '') => useChatStore.setState({ activeSessionId: 's-title-4', sessions: { 's-title-4': { id: 's-title-4', title, createdAt: 1, updatedAt: 2, messages } } } as any);
    for (const rest of [[], [{ id: 'a', sender: 'assistant', text: '', thinking: 'The user asks', time: '', date: 2 }], [{ id: 'a', sender: 'assistant', text: 'No model', finishReason: 'error', time: '', date: 2 }]]) {
        show([question, ...rest]);
        await maybeGenerateChatTitle({ sessionId: 's-title-4', model: 'test-model' });
        assert.match(titleOf(), /tomatoes/i);
    }
    assert.equal(fetched.mock.callCount(), 0, 'no model is asked for a name without an answer');
    useChatStore.setState(state => ({ sessions: { ...state.sessions, 's-title-4': { ...state.sessions['s-title-4'], messages: [question, { id: 'b', sender: 'assistant', text: 'In the morning.', time: '', date: 3 }] } } }) as any);
    await maybeGenerateChatTitle({ sessionId: 's-title-4', model: 'test-model' });
    assert.equal(titleOf(), 'Garden Watering Plan');
    show([question], 'My own name');
    await maybeGenerateChatTitle({ sessionId: 's-title-4', model: 'test-model' });
    assert.equal(titleOf(), 'My own name');
});

test('maybeGenerateChatTitle uses active AI model, refines greeting turn, and respects manual rename', async (t) => {
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata', 'appendMessage', 'saveAllMessages'] as const) {
        t.mock.method(chatStorageManager, name, async () => {});
    }
    const savedHeaders: Array<{ id: string; title?: string }> = [];
    t.mock.method(chatRecordsApi, 'saveHeader', async (id: string, title?: string) => {
        savedHeaders.push({ id, title });
        return { id, title, last_seq: 0 };
    });

    const replies = ['Quick Greeting', 'Temp Folder Cleanup', 'Should Not Overwrite'];
    t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
        id: 'cmp-1',
        object: 'chat.completion',
        created: Date.now(),
        model: 'test-model',
        choices: [{ index: 0, message: { role: 'assistant', content: replies.shift() || '' }, finish_reason: 'stop' }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));

    useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: 8011 });
    const prev = useChatStore.getState();
    try {
        useChatStore.setState({
            activeSessionId: 's-title-1',
            sessions: {
                's-title-1': {
                    id: 's-title-1',
                    title: '',
                    messages: [
                        { id: 'u1', sender: 'user', text: 'hi', time: '10:00', date: 1 },
                        { id: 'a1', sender: 'assistant', text: 'Hello! How can I help?', time: '10:00', date: 2 },
                    ],
                    createdAt: 1,
                    updatedAt: 2,
                },
            },
        });

        await maybeGenerateChatTitle({ sessionId: 's-title-1', model: 'test-model' });
        assert.equal(useChatStore.getState().sessions['s-title-1'].title, 'Quick Greeting');

        // Follow-up real request replaces the greeting title with the real topic title
        useChatStore.getState().addMessage('s-title-1', { id: 'u2', sender: 'user', text: 'delete temp folder', time: '10:01', date: 3 });
        useChatStore.getState().addMessage('s-title-1', { id: 'a2', sender: 'assistant', text: 'The temp folder has been deleted.', time: '10:01', date: 4 });
        await maybeGenerateChatTitle({ sessionId: 's-title-1', model: 'test-model' });
        assert.equal(useChatStore.getState().sessions['s-title-1'].title, 'Temp Folder Cleanup');
        assert.equal(savedHeaders.at(-1)?.title, 'Temp Folder Cleanup');

        // Manual rename must never be overwritten
        useChatStore.getState().updateSession('s-title-1', (s) => ({ ...s, title: 'My Custom Name' }));
        await maybeGenerateChatTitle({ sessionId: 's-title-1', model: 'test-model' });
        assert.equal(useChatStore.getState().sessions['s-title-1'].title, 'My Custom Name');
    } finally {
        useChatStore.setState(prev);
    }
});

test('maybeGenerateChatTitle guarantees non-empty title even for greeting with empty model output', async (t) => {
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata', 'appendMessage', 'saveAllMessages'] as const) {
        t.mock.method(chatStorageManager, name, async () => {});
    }
    t.mock.method(chatRecordsApi, 'saveHeader', async (id: string, title?: string) => ({ id, title, last_seq: 0 }));
    t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
        id: 'cmp-empty',
        object: 'chat.completion',
        created: Date.now(),
        model: 'thinking-model',
        choices: [{ index: 0, message: { role: 'assistant', content: '<think>only thinking</think>' }, finish_reason: 'stop' }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));

    const prev = useChatStore.getState();
    try {
        useChatStore.setState({
            activeSessionId: 's-greet-empty',
            sessions: {
                's-greet-empty': {
                    id: 's-greet-empty',
                    title: '',
                    messages: [
                        { id: 'u1', sender: 'user', text: 'Hey', time: '10:00', date: 1 },
                        { id: 'a1', sender: 'assistant', text: "Hey man! Yeah, I'm ready — what's up?", time: '10:00', date: 2 },
                    ],
                    createdAt: 1,
                    updatedAt: 2,
                },
            },
        });
        await maybeGenerateChatTitle({ sessionId: 's-greet-empty', model: 'thinking-model' });
        const title = useChatStore.getState().sessions['s-greet-empty'].title;
        assert.ok(title && title !== 'Untitled chat' && title !== 'New Chat', `expected greeting fallback, got "${title}"`);
    } finally {
        useChatStore.setState(prev);
    }
});

test('resolveRibbonColor supports preset names and arbitrary custom hex colours with contrast', () => {
    // The text is whichever of black and white stands out more: 5.6:1 and 5.9:1 here, white would have 3.8:1 and 3.5:1
    assert.deepEqual(resolveRibbonColor('urgent'), { bg: '#ef4444', text: '#000' });
    assert.deepEqual(resolveRibbonColor('#ff00aa'), { bg: '#ff00aa', text: '#000' });
    assert.deepEqual(resolveRibbonColor('#1d4ed8'), { bg: '#1d4ed8', text: '#fff' });
    assert.deepEqual(resolveRibbonColor('#ffff00'), { bg: '#ffff00', text: '#000' });
    assert.deepEqual(parseRibbonTag('Custom:#12ab34'), { name: 'Custom', colorKey: '#12ab34' });
});

test('maybeGenerateChatTitle falls back cleanly when AI call fails or model is unset', async (t) => {
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata', 'appendMessage', 'saveAllMessages'] as const) {
        t.mock.method(chatStorageManager, name, async () => {});
    }
    t.mock.method(chatRecordsApi, 'saveHeader', async (id: string, title?: string) => ({ id, title, last_seq: 0 }));
    t.mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });

    const prev = useChatStore.getState();
    try {
        useChatStore.setState({
            activeSessionId: 's-fallback',
            sessions: {
                's-fallback': {
                    id: 's-fallback',
                    title: '',
                    messages: [
                        { id: 'u1', sender: 'user', text: 'fix sqlite migration lock bug', time: '10:00', date: 1 },
                        { id: 'a1', sender: 'assistant', text: 'Let us inspect WAL mode and busy_timeout.', time: '10:00', date: 2 },
                    ],
                    createdAt: 1,
                    updatedAt: 2,
                },
            },
        });
        await maybeGenerateChatTitle({ sessionId: 's-fallback', model: 'offline-model' });
        const title = useChatStore.getState().sessions['s-fallback'].title;
        assert.ok(title && title !== 'Untitled chat' && title !== 'New Chat', `expected fallback title, got "${title}"`);
    } finally {
        useChatStore.setState(prev);
    }
});
