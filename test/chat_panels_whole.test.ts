import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';
import { useChatPanels } from '../src/features/chat/hooks/useChatPanels';
import { useChatStore } from '../src/store/chat/useChatStore';

// Bundle with --alias:react=./test/helpers/hookReact --alias:react-dom=./test/helpers/hookReact (see test/README.md):
// the hook runs with its effects and state. The saved chat read (historyMessages) and the network are stand-ins.
const mount = (runtime as any).mount as <T>(hook: () => T) => { out: T; unmount(): void; render(): void };
const tick = (ms = 10) => new Promise(resolve => setTimeout(resolve, ms));
const message = (id: string, sender = 'user', text = id) => ({ id, sender, text, time: '', date: 1 }) as any;
globalThis.fetch = (async () => { throw new Error('no network in this test'); }) as any;

function panelsFor(saved: Record<string, any[]>, delays: Record<string, number> = {}) {
    const reads: string[] = [];
    useChatStore.setState({ historyMessages: async (chatId: string) => {
        reads.push(chatId);
        await tick(delays[chatId] ?? 0);
        return saved[chatId];
    } } as any);
    const props = { chatId: 'a', messages: saved.a.slice(-2) };
    const view = mount(() => useChatPanels({ enabled: true, chatId: props.chatId, privateChat: false, draftText: '',
        messages: props.messages, getRequestOptions: () => undefined }));
    return { reads, props, view };
}

test('an open Context Diagnostics reads the saved chat once, not once per streamed token', async () => {
    const saved = { a: [message('a1'), message('a2', 'assistant'), message('a3'), message('a4', 'assistant')] };
    const { reads, props, view } = panelsFor(saved);
    view.out.openPanel('context_diagnostics');
    await tick(30);
    assert.equal(view.out.panels!.contextDiagnostics.historyCount, 4);
    // An answer streams: the loaded messages change on every token
    for (const text of ['o', 'on', 'one', 'one two']) {
        props.messages = [...saved.a.slice(-2), message('a5'), message('a6', 'assistant', text)];
        view.render();
        await tick(5);
    }
    await tick(30);
    assert.deepEqual(reads, ['a']);
    assert.equal(view.out.panels!.contextDiagnostics.historyCount, 6);
    view.unmount();
});

test('another chat never shows the count or the read error of the chat before it', async () => {
    const saved: Record<string, any[]> = { a: [message('a1'), message('a2', 'assistant'), message('a3'), message('a4', 'assistant')], b: [message('b1')] };
    const { props, view } = panelsFor(saved, { b: 80 });
    view.out.openPanel('context_diagnostics');
    await tick(30);
    assert.equal(view.out.panels!.contextDiagnostics.historyCount, 4);
    props.chatId = 'b';
    props.messages = [message('b1')];
    view.render();
    await tick(5);
    // While chat b is read, its own loaded messages are counted, not chat a's whole chat
    assert.equal(view.out.panels!.contextDiagnostics.historyCount, 1);
    view.unmount();

    useChatStore.setState({ historyMessages: async () => { throw new Error('disk unavailable'); } } as any);
    const failing = { chatId: 'a', messages: saved.a.slice(-2) };
    const second = mount(() => useChatPanels({ enabled: true, chatId: failing.chatId, privateChat: false, draftText: '',
        messages: failing.messages, getRequestOptions: () => undefined }));
    second.out.openPanel('context_diagnostics');
    await tick(30);
    assert.match(String(second.out.panels!.contextDiagnostics.previewError), /disk unavailable/);
    useChatStore.setState({ historyMessages: async () => saved.b } as any);
    failing.chatId = 'b';
    failing.messages = [message('b1')];
    second.render();
    await tick(5);
    assert.doesNotMatch(String(second.out.panels!.contextDiagnostics.previewError), /disk unavailable/);
    second.unmount();
});
