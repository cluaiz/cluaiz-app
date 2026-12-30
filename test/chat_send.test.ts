import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { useChatSend } from '../src/features/chat/hooks/useChatSend';
import { useChatStore } from '../src/store/chat/useChatStore';
import { useConnectionStore } from '../src/store/engine/useConnectionStore';
import { useEngineStore } from '../src/store/engine/useEngineStore';
import { chatStorageManager } from '../src/services/storage/ChatStorageManager';
import { chatRecordsApi } from '../src/api/engine/chat/chatHistory.api';
import { historyWithOlderSaved } from '../src/store/chat/sessionStorageSync';

test('delayed session creation cannot clear or send from a newer chat draft', async t => {
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata', 'appendMessage', 'saveAllMessages'] as const) {
        t.mock.method(chatStorageManager, name, async () => {});
    }
    const previous = useChatStore.getState();
    let resolve!: (value: any) => void;
    t.mock.method(chatRecordsApi, 'create', () => new Promise(done => { resolve = done; }));
    let requests = 0;
    t.mock.method(globalThis, 'fetch', async () => { requests++; throw Error('Unexpected request'); });
    const writes: unknown[] = [];
    let send!: ReturnType<typeof useChatSend>['handleSendMessage'];
    function Harness() {
        send = useChatSend({ inputValue: 'Original draft', setInputValue: value => writes.push(value),
            replyingTo: null, setReplyingTo: value => writes.push(value), isIncognito: false,
            messages: [], telemetry: {} as any }).handleSendMessage;
        return null;
    }
    try {
        useChatStore.setState({ activeSessionId: null, streamingSessionId: null, sessions: {} });
        renderToString(React.createElement(Harness));
        const pending = send(undefined, undefined, () => writes.push('accepted'));
        useChatStore.getState().switchSession('other-chat');
        resolve({ id: 'late-created', last_seq: 0 });
        await pending;
        assert.equal(useChatStore.getState().activeSessionId, 'other-chat');
        assert.equal(useChatStore.getState().sessions['late-created'].messages.length, 0);
        assert.deepEqual(writes, []);
        assert.equal(requests, 0);
    } finally { useChatStore.setState(previous); }
});

test('real chat hook shows SSE failure and the same chat recovers on the next hi', async t => {
    // Storage and network are boundaries; run the actual hook, adapter, SSE reader and store.
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata', 'appendMessage', 'saveAllMessages'] as const) {
        t.mock.method(chatStorageManager, name, async () => {});
    }
    t.mock.method(chatStorageManager, 'loadSessionMetadata', async () => null);
    t.mock.method(console, 'log', () => {});
    useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: 8011 });
    useChatStore.setState({ sessions: {}, activeSessionId: null });
    useEngineStore.setState({ permissions: null });
    const payloads: any[] = [], others: string[] = [];
    let sessionCount = 0;
    t.mock.method(chatRecordsApi, 'create', async (_projectId?: string, title?: string) => ({
        id: `engine-session-${++sessionCount}`, title, last_seq: 0,
    }));
    let otherSession = '';
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        assert.equal(new URL(String(url)).origin, 'http://127.0.0.1:8011');
        const sent = JSON.parse(String(options?.body));
        // After a failed first answer the chat gets a name, which is saved in a request of its own
        if (sent.jsonrpc || sent.stream === false) { others.push(sent.method ?? 'title from the model'); return new Response(JSON.stringify({ jsonrpc: '2.0', id: sent.id, result: {} })); }
        payloads.push(sent);
        if (payloads.length === 1) otherSession = await useChatStore.getState().createNewSession('Other chat');
        const body = payloads.length === 1
            ? 'data: {"processing":{"stage":"decoding","state":"running","elapsed_ms":1}}\n\n' +
              'data: {"error":{"message":"PDF extraction unavailable","type":"invalid_request_error"}}\n\n'
            : 'data: {"choices":[{"delta":{"tool_result":{"id":"call_math","name":"math","status":"denied","result":"User denied permission"}}}]}\n\n' +
              'data: {"choices":[{"delta":{"content":"Hello"}}]}\n\n';
        return new Response(body + 'data: [DONE]\n\n');
    });
    let tokenCount = 0;
    const toolStatuses: string[] = [];
    let send: ReturnType<typeof useChatSend>['handleSendMessage'];
    function Harness() {
        send = useChatSend({ inputValue: '', setInputValue: () => {}, replyingTo: null,
            setReplyingTo: () => {}, isIncognito: false, messages: [], telemetry: {
                startStreaming: () => {}, endStreaming: () => null, recordToken: () => tokenCount++,
                recordToolExecution: (_tool: string, _latency: number | undefined, status: string) => toolStatuses.push(status),
                setBreakdown: () => {}, syncSessionTokens: () => {}
            } as any }).handleSendMessage;
        return null;
    }
    renderToString(React.createElement(Harness));
    await send!('read this', { parts: [{ type: 'file_url', file_url: { url: 'data:text/plain;base64,SGVsbG8=' } }] });
    const id = payloads[0].session_id;
    assert.equal(id, 'engine-session-1');
    assert.equal(useChatStore.getState().activeSessionId, otherSession);
    assert.equal(useChatStore.getState().sessions[otherSession].messages.length, 0);
    let messages = useChatStore.getState().sessions[id].messages;
    assert.equal(messages[0].finishReason, 'error');
    assert.equal(messages[1].finishReason, 'error');
    assert.match(messages[1].text, /PDF extraction unavailable/);
    assert.equal(tokenCount, 0, 'progress/error must not create a false first token');
    assert.equal(payloads[0].return_progress, true);
    useChatStore.setState({ activeSessionId: id });
    await send!('hi');
    // Flush the chat store's debounced save while both boundaries are still mocked.
    await new Promise(resolve => setTimeout(resolve, 600));
    assert.deepEqual(payloads[1].messages, [{ role: 'user', content: 'hi' }]);
    messages = useChatStore.getState().sessions[id].messages;
    assert.equal(messages[messages.length - 1].text, 'Hello');
    assert.equal(messages[messages.length - 1].toolCalls?.[0]?.status, 'failed');
    assert.deepEqual(toolStatuses, ['failed']);
    assert.equal(tokenCount, 1);
    assert.ok(others.length > 0 && others.every(method => method === 'sessions.set_header'), others.join());
});

test('plain-text prompt survives 413 provider failure across model switch for continue and clean retry', async t => {
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata', 'appendMessage', 'saveAllMessages'] as const) {
        t.mock.method(chatStorageManager, name, async () => {});
    }
    t.mock.method(chatStorageManager, 'loadSessionMetadata', async () => null);
    t.mock.method(console, 'log', () => {});
    useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: 8011 });
    useChatStore.setState({ sessions: {}, activeSessionId: null });
    useEngineStore.setState({ permissions: null, loadedModels: ['groq/qwen3.8-27b'] as any });
    let created = 0;
    t.mock.method(chatRecordsApi, 'create', async (_projectId?: string, title?: string) => ({
        id: `engine-text-${++created}`, title, last_seq: 0,
    }));
    const payloads: any[] = [];
    t.mock.method(globalThis, 'fetch', async (_url, options) => {
        const parsed = JSON.parse(String(options?.body));
        if (!parsed.session_id || parsed.stream === false) {
            return new Response(JSON.stringify({ choices: [{ message: { content: 'Cluaiz Buyer Search' } }] }), {
                headers: { 'Content-Type': 'application/json' },
            });
        }
        payloads.push(parsed);
        const turn = payloads.length;
        const body = turn === 1
            ? 'data: {"error":{"message":"Request too large for model (ITPM): Limit 7000, Requested 8719","type":"rate_limit_error"}}\n\n'
            : turn === 2
                ? 'data: {"choices":[{"delta":{"content":"Resumed buyers list"}}]}\n\n'
                : turn === 3
                    ? 'data: {"error":{"message":"Temporary 503 overloaded","type":"server_error"}}\n\n'
                    : 'data: {"choices":[{"delta":{"content":"Clean retry answer"}}]}\n\n';
        return new Response(body + 'data: [DONE]\n\n');
    });
    let actions!: ReturnType<typeof useChatSend>;
    function Harness() {
        actions = useChatSend({ inputValue: '', setInputValue: () => {}, replyingTo: null,
            setReplyingTo: () => {}, isIncognito: false, messages: [], telemetry: {
                startStreaming: () => {}, endStreaming: () => null, recordToken: () => {},
                recordToolExecution: () => {}, setBreakdown: () => {}, syncSessionTokens: () => {}
            } as any });
        return null;
    }
    renderToString(React.createElement(Harness));
    await actions.handleSendMessage('Cluaiz buyer search');
    const id = payloads[0].session_id;
    let messages = useChatStore.getState().sessions[id].messages;
    assert.equal(messages[0].finishReason, undefined);
    assert.equal(messages[1].finishReason, 'error');
    useEngineStore.setState({ loadedModels: ['gemini-3.1-flash-lite'] as any });
    await actions.handleSendMessage('contine');
    assert.deepEqual(payloads[1].messages, [
        { role: 'user', content: 'Cluaiz buyer search' },
        { role: 'user', content: 'contine' }
    ]);
    // The Engine matches messages by position: every message of the failed request keeps its
    // place in the next one, so the failed prompt is logged once and never as edited.
    assert.deepEqual(payloads[1].messages.slice(0, payloads[0].messages.length), payloads[0].messages);
    await actions.handleSendMessage('aage batao');
    assert.equal(payloads.length, 3);
    messages = useChatStore.getState().sessions[id].messages;
    assert.equal(messages[messages.length - 1].finishReason, 'error');
    await actions.handleRetryMessage(messages.length - 1);
    await new Promise(resolve => setTimeout(resolve, 600));
    assert.deepEqual(payloads[3].messages.filter((m: any) => m.role === 'user').map((m: any) => m.content), [
        'Cluaiz buyer search',
        'contine',
        'aage batao'
    ]);
    // Retry sends the same conversation as the failed attempt: same prompt, same position, once
    assert.deepEqual(payloads[3].messages, payloads[2].messages);
    messages = useChatStore.getState().sessions[id].messages;
    assert.equal(messages.filter(m => m.sender === 'user' && m.text === 'aage batao').length, 1);
    assert.equal(messages[messages.length - 1].text, 'Clean retry answer');
});

test('storage write failures surface in saveErrors and clear on retrySaveMessages', async t => {
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata', 'loadSessionMetadata'] as const) {
        t.mock.method(chatStorageManager, name, async () => null);
    }
    // The first save fails, the Engine then recovers; the retry saves the message itself, never a replacing write
    let savedAll: any[] = [];
    let appends = 0;
    t.mock.method(chatStorageManager, 'appendMessage', async (_id: string, message: any) => {
        if (appends++ === 0) throw new Error('disk quota full');
        savedAll = [...savedAll.filter(item => item.id !== message.id), message];
    });
    t.mock.method(chatStorageManager, 'saveAllMessages', async () => { throw new Error('the retry must not replace the chat'); });
    // The retry saves through appendLatest (the content when its queued step runs); here it goes to the mock above
    t.mock.method(chatStorageManager, 'appendLatest', async (id: string, picks: (() => any)[]) => {
        const saved: boolean[] = [], errors: unknown[] = [];
        for (const pick of picks) { const m = pick(); try { if (m) await chatStorageManager.appendMessage(id, m); saved.push(Boolean(m)); } catch (error) { saved.push(false); errors.push(error); } }
        return { saved, errors };
    });
    useChatStore.setState({ sessions: {}, activeSessionId: 's-save-test', saveErrors: {} });
    useChatStore.setState({
        sessions: {
            's-save-test': {
                id: 's-save-test', title: 'Save Test', createdAt: 1, updatedAt: 1, unread: 0,
                pinned: false, archived: false, muted: false, tags: [], messages: [],
            },
        },
    });
    useChatStore.getState().addMessage('s-save-test', { sender: 'user', text: 'persist me', time: '09:00', date: 1 });
    await new Promise(resolve => setTimeout(resolve, 25));
    assert.match(useChatStore.getState().saveErrors['s-save-test'] || '', /disk quota full/);
    const ok = await useChatStore.getState().retrySaveMessages('s-save-test');
    assert.equal(ok, true);
    assert.equal(useChatStore.getState().saveErrors['s-save-test'], undefined);
    assert.equal(savedAll.length, 1);
    assert.equal(savedAll[0].text, 'persist me');
});

test('a reopened chat with more than one page sends its whole history so Engine positions do not shift', async t => {
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata', 'saveAllMessages'] as const) {
        t.mock.method(chatStorageManager, name, async () => {});
    }
    t.mock.method(console, 'log', () => {});
    // 60 saved messages (30 answered turns); the chat opens with the newest page of 50
    const saved: any[] = Array.from({ length: 60 }, (_, i) => ({
        id: `m${i}`, sender: i % 2 ? 'assistant' : 'user', text: `message ${i}`, time: '', date: i,
    }));
    // Saves land in the same list, as on the Engine (new ids appended, known ids updated)
    const upsert = async (_id: string, messages: any[]) => {
        for (const message of messages) {
            const at = saved.findIndex(item => item.id === message.id);
            if (at < 0) saved.push(message); else saved[at] = message;
        }
    };
    t.mock.method(chatStorageManager, 'appendMessage', async (id: string, message: any) => upsert(id, [message]));
    t.mock.method(chatStorageManager, 'saveMessages', upsert);
    // The manager's own deleteMessages runs (it drops the cached older messages); only the Engine call is replaced
    t.mock.method(chatStorageManager.getDriver(), 'deleteMessages', async (_id: string, ids: string[]) => {
        for (const target of ids) { const at = saved.findIndex(item => item.id === target); if (at >= 0) saved.splice(at, 1); }
    });
    const pages = { calls: 0 };
    const page = async (_id: string, limit?: number, offset = 0) => {
        pages.calls++;
        const end = saved.length - offset;
        return { messages: saved.slice(limit === undefined ? 0 : Math.max(0, end - limit), end), total: saved.length };
    };
    t.mock.method(chatStorageManager, 'loadSessionPage', page);
    const reads: (number | undefined)[][] = [];
    t.mock.method(chatStorageManager, 'loadSessionMessages', async (id: string, limit?: number, offset?: number) => {
        reads.push([limit, offset]);
        return (await page(id, limit, offset)).messages;
    });
    useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: 8011 });
    useEngineStore.setState({ permissions: null });
    const id = 'long-chat';
    useChatStore.setState({ activeSessionId: id, streamingSessionId: null, sessions: { [id]: {
        id, title: 'Long chat', createdAt: 1, updatedAt: 1, unread: 0, pinned: false, archived: false,
        muted: false, tags: [], messages: [], messageCount: 60,
    } } });
    await useChatStore.getState().loadMessages(id);
    assert.equal(useChatStore.getState().sessions[id].messages.length, 50);
    assert.equal(useChatStore.getState().sessions[id].hasOlderMessages, true);
    const payloads: any[] = [];
    t.mock.method(globalThis, 'fetch', async (_url, options) => {
        const parsed = JSON.parse(String(options?.body));
        if (parsed.stream === false) return new Response(JSON.stringify({ choices: [{ message: { content: 'Title' } }] }));
        payloads.push(parsed);
        return new Response('data: {"choices":[{"delta":{"content":"next answer"}}]}\n\ndata: [DONE]\n\n');
    });
    let send!: ReturnType<typeof useChatSend>['handleSendMessage'];
    function Harness() {
        send = useChatSend({ inputValue: '', setInputValue: () => {}, replyingTo: null,
            setReplyingTo: () => {}, isIncognito: false, messages: [], telemetry: {
                startStreaming: () => {}, endStreaming: () => null, recordToken: () => {},
                recordToolExecution: () => {}, setBreakdown: () => {}, syncSessionTokens: () => {}
            } as any }).handleSendMessage;
        return null;
    }
    renderToString(React.createElement(Harness));
    await send('message 60');
    await new Promise(resolve => setTimeout(resolve, 600));
    assert.equal(payloads.length, 1);
    // The Engine logged positions 0..59 from earlier requests: the next request must start at message 0
    assert.deepEqual(payloads[0].messages.map((m: any) => m.content),
        [...Array.from({ length: 60 }, (_, i) => `message ${i}`), 'message 60']);
    // Only the older messages, the join point and the next two were read: the chat holds 52 messages
    // from the join point (page of 50, new prompt, unsaved answer placeholder) and the skip is 52 - 3
    assert.deepEqual(reads, [[undefined, 49]]);
    // The chat view keeps its loaded page; older messages still load on scroll
    const session = useChatStore.getState().sessions[id];
    assert.equal(session.hasOlderMessages, true);
    assert.equal(session.messages[0].id, 'm10');
    // The next send reuses the older messages read once
    await send('message 62');
    await new Promise(resolve => setTimeout(resolve, 600));
    assert.equal(payloads.length, 2);
    assert.deepEqual(payloads[1].messages.slice(0, 10).map((m: any) => m.content), Array.from({ length: 10 }, (_, i) => `message ${i}`));
    assert.equal(payloads[1].messages.length, 63);
    assert.equal(reads.length, 1);
    // A delete drops them, and a missing join point fails with an error instead of a shifted chat
    // Deleting a loaded message (not the join point) still drops the cached older messages
    useChatStore.getState().deleteMessages(id, [5]);
    await new Promise(resolve => setTimeout(resolve, 25));
    saved.splice(0, saved.length);
    await assert.rejects(useChatStore.getState().historyMessages(id), /reopen the chat/);
    assert.equal(reads.length, 3);
});

test('retrying a failed save in a reopened 120-message chat deletes no older saved message', async t => {
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata'] as const) {
        t.mock.method(chatStorageManager, name, async () => {});
    }
    // The saved chat as the Engine keeps it: a replacing write deletes every id it does not list
    let saved: any[] = Array.from({ length: 120 }, (_, i) => ({
        id: `r${i}`, sender: i % 2 ? 'assistant' : 'user', text: `message ${i}`, time: '', date: i,
    }));
    const page = async (_id: string, limit?: number, offset = 0) => {
        const end = saved.length - offset;
        return { messages: saved.slice(limit === undefined ? 0 : Math.max(0, end - limit), end), total: saved.length };
    };
    t.mock.method(chatStorageManager, 'loadSessionPage', page);
    t.mock.method(chatStorageManager, 'loadSessionMessages', async (id: string, limit?: number, offset?: number) =>
        (await page(id, limit, offset)).messages);
    // The first save fails, the Engine then recovers; the retry saves the message itself, never a replacing write
    let appends = 0;
    t.mock.method(chatStorageManager, 'appendMessage', async (_id: string, message: any) => {
        if (appends++ === 0) throw new Error('Engine unreachable');
        saved = [...saved.filter(item => item.id !== message.id), message];
    });
    t.mock.method(chatStorageManager, 'saveAllMessages', async () => { throw new Error('the retry must not replace the chat'); });
    // The retry saves through appendLatest (the content when its queued step runs); here it goes to the mock above
    t.mock.method(chatStorageManager, 'appendLatest', async (id: string, picks: (() => any)[]) => {
        const saved: boolean[] = [], errors: unknown[] = [];
        for (const pick of picks) { const m = pick(); try { if (m) await chatStorageManager.appendMessage(id, m); saved.push(Boolean(m)); } catch (error) { saved.push(false); errors.push(error); } }
        return { saved, errors };
    });
    const id = 'long-save';
    useChatStore.setState({ activeSessionId: id, saveErrors: {}, sessions: { [id]: {
        id, title: 'Long save', createdAt: 1, updatedAt: 1, unread: 0, pinned: false, archived: false,
        muted: false, tags: [], messages: [], messageCount: 120,
    } } });
    await useChatStore.getState().loadMessages(id);
    assert.equal(useChatStore.getState().sessions[id].messages.length, 50);
    useChatStore.getState().addMessage(id, { sender: 'user', text: 'not saved yet', time: '', date: 200 });
    await new Promise(resolve => setTimeout(resolve, 25));
    assert.match(useChatStore.getState().saveErrors[id] || '', /Engine unreachable/);
    assert.equal(await useChatStore.getState().retrySaveMessages(id), true);
    assert.equal(saved.length, 121);
    assert.deepEqual(saved.slice(0, 120).map(m => m.id), Array.from({ length: 120 }, (_, i) => `r${i}`));
    assert.equal(saved[120].text, 'not saved yet');
    assert.equal(useChatStore.getState().saveErrors[id], undefined);
});

test('retrying after a failed delete of the first loaded message does not save it back', async t => {
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata'] as const) {
        t.mock.method(chatStorageManager, name, async () => {});
    }
    let saved: any[] = Array.from({ length: 120 }, (_, i) => ({
        id: `d${i}`, sender: i % 2 ? 'assistant' : 'user', text: `message ${i}`, time: '', date: i,
    }));
    const page = async (_id: string, limit?: number, offset = 0) => {
        const end = saved.length - offset;
        return { messages: saved.slice(limit === undefined ? 0 : Math.max(0, end - limit), end), total: saved.length };
    };
    t.mock.method(chatStorageManager, 'loadSessionPage', page);
    t.mock.method(chatStorageManager, 'loadSessionMessages', async (id: string, limit?: number, offset?: number) =>
        (await page(id, limit, offset)).messages);
    // The manager's own deleteMessages runs; the Engine write behind it fails once, then the Engine recovers
    let deletes = 0;
    t.mock.method(chatStorageManager.getDriver(), 'deleteMessages', async (_id: string, ids: string[]) => {
        if (deletes++ === 0) throw new Error('Engine unreachable');
        saved = saved.filter(item => !ids.includes(item.id));
    });
    t.mock.method(chatStorageManager, 'saveAllMessages', async () => { throw new Error('the retry must not replace the chat'); });
    const id = 'delete-retry';
    useChatStore.setState({ activeSessionId: id, saveErrors: {}, sessions: { [id]: {
        id, title: 'Delete retry', createdAt: 1, updatedAt: 1, unread: 0, pinned: false, archived: false,
        muted: false, tags: [], messages: [], messageCount: 120,
    } } });
    await useChatStore.getState().loadMessages(id);
    assert.equal(useChatStore.getState().sessions[id].messages[0].id, 'd70');
    useChatStore.getState().deleteMessages(id, [0]);
    await new Promise(resolve => setTimeout(resolve, 25));
    assert.match(useChatStore.getState().saveErrors[id] || '', /Engine unreachable/);
    assert.equal(await useChatStore.getState().retrySaveMessages(id), true);
    assert.equal(saved.length, 119);
    assert.ok(!saved.some(m => m.id === 'd70'), 'the deleted message is not saved back');
    assert.deepEqual(saved.slice(0, 70).map(m => m.id), Array.from({ length: 70 }, (_, i) => `d${i}`));
});

test('a reopened chat whose loaded messages were all deleted is read whole, never saved as empty', async t => {
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata'] as const) {
        t.mock.method(chatStorageManager, name, async () => {});
    }
    let saved: any[] = Array.from({ length: 60 }, (_, i) => ({ id: `e${i}`, sender: 'user', text: `message ${i}`, time: '', date: i }));
    t.mock.method(chatStorageManager, 'loadSessionMessages', async (_id: string, limit?: number, offset = 0) =>
        saved.slice(limit === undefined ? 0 : Math.max(0, saved.length - offset - limit), saved.length - offset));
    t.mock.method(chatStorageManager, 'saveAllMessages', async (_id: string, messages: any[]) => { saved = [...messages]; });
    const id = 'emptied';
    useChatStore.setState({ activeSessionId: id, saveErrors: {}, sessions: { [id]: {
        id, title: 'Emptied', createdAt: 1, updatedAt: 1, unread: 0, pinned: false, archived: false,
        muted: false, tags: [], messages: [], messageCount: 60, hasOlderMessages: true,
    } } });
    assert.equal(await useChatStore.getState().retrySaveMessages(id), true);
    assert.equal(saved.length, 60);
});

test('a join point removed while the older messages load fails instead of returning a stale chat', async t => {
    const older = [{ id: 'j0', sender: 'user', text: 'old', time: '', date: 0 }];
    t.mock.method(chatStorageManager, 'olderMessages', async () => older);
    const base = { id: 'join', title: '', createdAt: 1, updatedAt: 1, unread: 0, pinned: false, archived: false,
        muted: false, tags: [], hasOlderMessages: true } as any;
    const before = { ...base, messages: [{ id: 'j1', sender: 'user', text: 'a', time: '', date: 1 }] };
    const after = { ...base, messages: [{ id: 'j2', sender: 'user', text: 'b', time: '', date: 2 }] };
    let reads = 0;
    await assert.rejects(historyWithOlderSaved('join', () => (reads++ ? after : before)), /reopen the chat/);
    reads = 0;
    assert.deepEqual((await historyWithOlderSaved('join', () => before)).map(m => m.id), ['j0', 'j1']);
});

test('an older-messages read that started before a delete does not fill the cache', async t => {
    const saved = Array.from({ length: 5 }, (_, i) => ({ id: `c${i}`, sender: 'user', text: `m${i}`, time: '', date: i }));
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    let reads = 0;
    t.mock.method(chatStorageManager, 'loadSessionMessages', async () => { reads++; if (reads === 1) await gate; return saved; });
    t.mock.method(chatStorageManager.getDriver(), 'deleteMessages', async () => {});
    const pending = chatStorageManager.olderMessages('race', 'c3', 2);
    await new Promise(resolve => setTimeout(resolve, 5));
    await chatStorageManager.deleteMessages('race', ['c4']);
    release();
    assert.deepEqual((await pending)?.map(m => m.id), ['c0', 'c1', 'c2']);
    await chatStorageManager.olderMessages('race', 'c3', 2);
    assert.equal(reads, 2, 'the second call reads again: the first result was not kept');
    await chatStorageManager.olderMessages('race', 'c3', 2);
    assert.equal(reads, 2, 'a read with no clear in between is kept');
});
