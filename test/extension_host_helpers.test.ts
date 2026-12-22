import test from 'node:test';
import assert from 'node:assert/strict';
import { createExtensionSession, type ExtensionServices } from '../src/extensions/sdk';
import { EXTENSION_CAPABILITIES, type ExtensionCapability } from '../src/extensions/manifest';
import { attachExtensionHost } from '../src/extensions/guest/host';
import { connectExtension } from '../src/extensions/guest/client';
import { messagePortTransport } from '../src/extensions/guest/transport';

function memoryStorage() {
    const data = new Map<string, string>();
    return {
        getItem: (k: string) => data.get(k) ?? null,
        setItem: (k: string, v: string) => { data.set(k, v); },
        removeItem: (k: string) => { data.delete(k); },
    };
}

function makeServices(calls: string[]): ExtensionServices {
    return {
        listModels: async () => ({ status: 'success', count: 0, installed: [] }),
        generate: async (v) => ({ id: 'x', object: 'chat.completion', created: 0, model: v.model, choices: [] }),
        stream: async () => {},
        speak: async () => new Blob([]),
        transcribe: async () => ({ text: '' }),
        notify: async (req) => { calls.push(`notify:${req.tone ?? 'info'}:${req.message}`); },
        openExternal: async (url) => { calls.push(`open:${url}`); },
        copyText: async (text) => { calls.push(`copy:${text.length}`); },
        pickFile: async (opts) => {
            calls.push(`pick:${opts?.accept ?? ''}:${Boolean(opts?.multiple)}`);
            return [{ name: 'notes.md', type: 'text/markdown', size: 5, text: 'hello' }];
        },
        saveFile: async (req) => { calls.push(`save:${req.name}:${req.content.length}`); },
    };
}

async function setup(t: test.TestContext, grants: readonly ExtensionCapability[]) {
    const calls: string[] = [];
    const channel = new MessageChannel();
    const manifest = {
        hub_type: 'extension', id: 'test.helpers', name: 'Helpers', version: '1.0.0', host_api: 1,
        capabilities: [...EXTENSION_CAPABILITIES],
        contributes: { views: [{ id: 'main', title: 'Main', slot: 'workspace' }] },
    };
    const host = attachExtensionHost({
        transport: messagePortTransport(channel.port1),
        session: createExtensionSession(manifest, grants, makeServices(calls), memoryStorage()),
        kind: 'desktop',
        supportedCapabilities: EXTENSION_CAPABILITIES,
    });
    const conn = await connectExtension(messagePortTransport(channel.port2));
    t.after(() => { conn.close(); host.close(); });
    return { sdk: conn.sdk, calls };
}

test('ui.notify, ui.openExternal, clipboard.write, dialog.pickFile, and dialog.saveFile work when granted', async (t) => {
    const { sdk, calls } = await setup(t, ['ui.notify', 'ui.open-external', 'clipboard.write', 'dialog.pick-file', 'dialog.save-file']);
    await sdk.ui.notify({ message: 'Saved', tone: 'success' });
    await sdk.ui.openExternal('https://cluaiz.com/docs');
    await sdk.clipboard.write('copied-value');
    const files = await sdk.dialog.pickFile({ accept: '.md', multiple: true });
    await sdk.dialog.saveFile({ name: 'report.md', content: '# OK', mimeType: 'text/markdown' });

    assert.equal(files.length, 1);
    assert.equal(files[0].name, 'notes.md');
    assert.deepEqual(calls, [
        'notify:success:Saved',
        'open:https://cluaiz.com/docs',
        'copy:12',
        'pick:.md:true',
        'save:report.md:4',
    ]);
});

test('host denies missing capabilities and rejects unsafe URLs, filenames, and oversized payloads', async (t) => {
    const { sdk: limited } = await setup(t, ['storage.read']);
    await assert.rejects(() => limited.ui.notify({ message: 'nope' }), (e: { code?: string }) => e.code === 'DENIED');
    await assert.rejects(() => limited.ui.openExternal('https://cluaiz.com'), (e: { code?: string }) => e.code === 'DENIED');
    await assert.rejects(() => limited.clipboard.write('nope'), (e: { code?: string }) => e.code === 'DENIED');
    await assert.rejects(() => limited.dialog.pickFile(), (e: { code?: string }) => e.code === 'DENIED');
    await assert.rejects(() => limited.dialog.saveFile({ name: 'a.txt', content: 'x' }), (e: { code?: string }) => e.code === 'DENIED');

    const { sdk: full } = await setup(t, ['ui.notify', 'ui.open-external', 'clipboard.write', 'dialog.save-file']);
    await assert.rejects(() => full.ui.openExternal('javascript:alert(1)'), (e: { code?: string }) => e.code === 'DENIED');
    await assert.rejects(() => full.ui.openExternal('file:///etc/passwd'), (e: { code?: string }) => e.code === 'DENIED');
    await assert.rejects(() => full.dialog.saveFile({ name: '../evil.txt', content: 'x' }), (e: { code?: string }) => e.code === 'INVALID_REQUEST');
    await assert.rejects(() => full.ui.notify({ message: 'a'.repeat(300) }), (e: { code?: string }) => e.code === 'INVALID_REQUEST');
    await assert.rejects(() => full.clipboard.write('a'.repeat(65 * 1024)), (e: { code?: string }) => e.code === 'INVALID_REQUEST');
});
