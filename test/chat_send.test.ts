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
    const payloads: any[] = [];
    let sessionCount = 0;
    t.mock.method(chatRecordsApi, 'create', async (_projectId?: string, title?: string) => ({
        id: `engine-session-${++sessionCount}`, title, last_seq: 0,
    }));
    let otherSession = '';
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        assert.equal(new URL(String(url)).origin, 'http://127.0.0.1:8011');
        payloads.push(JSON.parse(String(options?.body)));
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
});
