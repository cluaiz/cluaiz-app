const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { harness, load } = require('./cepHarness.cjs');

const header = { id: 'session-a', title: 'Saved session', project_id: 'work-a',
    created: '2026-12-03T08:00:00Z', updated: '2026-12-03T08:01:00Z', last_seq: 2,
    app: { extensionId: 'owned.extension', note: 'keep' } };
const wire = (value) => JSON.parse(JSON.stringify(value));

function records(handler) {
    const transport = harness((url, body) => {
        assert.equal(url, '/v1/cep');
        return { jsonrpc: '2.0', id: body.id, ...handler(body.method, wire(body.params)) };
    });
    const api = load('src/api/engine/chat/chatHistory.api.ts', { '../../client/cep': transport });
    const history = load('src/api/engine/chat/history.ts', {
        '../../client/cep': transport, '../../client/errors': transport.errors,
    });
    const { EngineChatStorageDriver } = load('src/services/storage/EngineChatStorageDriver.ts', {
        '../../api/client/cep': transport,
        '../../api/engine/chat/chatHistory.api': api, '../../api/engine/chat/history': history,
        '../../utils/mimeSniffer': load('src/utils/mimeSniffer.ts', {}),
    }, { crypto: { randomUUID } });
    return new EngineChatStorageDriver();
}

test('session catalog preserves project identity and merges metadata into the current header', async () => {
    let saved;
    const driver = records((method, params) => {
        if (method === 'sessions.list') return { result: { sessions: [header], total: 1 } };
        if (method === 'sessions.header') return { result: header };
        assert.equal(method, 'sessions.set_header');
        saved = params;
        return { result: header };
    });
    const index = await driver.loadSessionsIndex();
    assert.equal(index.sessions[0].engineProjectId, 'work-a');
    assert.equal(index.sessions[0].extensionId, 'owned.extension');
    await driver.saveSessionsIndex({ ...index, sessions: [{ ...index.sessions[0], pinned: true }] });
    assert.deepEqual(saved, { session_id: 'session-a', app: { ...header.app, pinned: true } });
});

test('paging, append and deletion preserve messages outside the loaded page', async () => {
    const messages = [{ id: 'old', text: 'Keep' }, { id: 'edited', text: 'Before' }];
    const writes = [];
    const driver = records((method, params) => {
        assert.equal(params.session_id, 'session-a');
        if (method === 'sessions.messages') return { result: { messages: params.limit ? messages.slice(-params.limit) : messages, total: messages.length } };
        assert.equal(method, 'sessions.put_messages');
        writes.push(params);
        return { result: { written: 1, total: messages.length } };
    });
    assert.equal((await driver.loadSessionPage('session-a', 1)).messages[0].id, 'edited');
    await driver.appendMessage('session-a', { id: 'edited', text: 'After' });
    await driver.deleteMessage('session-a', 'edited');
    assert.equal(writes[0].replace, false);
    assert.equal(writes[0].messages[0].id, 'edited');
    assert.equal(writes[1].replace, true);
    assert.deepEqual(writes[1].messages, [messages[0]]);
    assert.ok(writes.every((request) => request.write_id));
});

test('only a missing session becomes an empty metadata result', async () => {
    for (const type of ['session_not_found', 'session_store_unavailable']) {
        const driver = records(() => ({ error: { code: -32004, message: 'Read failed', data: { type } } }));
        if (type === 'session_not_found') assert.equal(await driver.loadSessionMetadata('session-a'), null);
        else await assert.rejects(driver.loadSessionMetadata('session-a'), /Read failed/);
    }
});

test('binary attachments and session deletion go through sessions CEP', async () => {
    const png = Buffer.from('89504e470d0a1a0a', 'hex').toString('base64');
    const ref = 'sha256:' + 'a'.repeat(64);
    const driver = records((method, params) => {
        assert.equal(params.session_id, 'session-a');
        if (method === 'sessions.put_blob') {
            assert.equal(params.base64, png);
            return { result: { ref, size: 8 } };
        }
        if (method === 'sessions.get_blob') {
            assert.equal(params.ref, ref);
            return { result: { ref, size: 8, base64: png } };
        }
        assert.equal(method, 'sessions.delete');
        return { result: { session_id: 'session-a', ledger: true, saved_kv: false, folder_removed: true, events: { files: 1, bytes: 100 } } };
    });
    assert.equal(await driver.saveAsset('session-a', 'image.png', new Blob([Buffer.from(png, 'base64')])), ref);
    assert.equal(await driver.resolveAssetUrl('session-a', ref), 'data:image/png;base64,' + png);
    await driver.deleteSession('session-a');
});

test('batch deleteMessages removes multiple ids in one replace write and skips no-op deletes', async () => {
    const messages = [{ id: 'keep', text: 'A' }, { id: 'drop-1', text: 'B' }, { id: 'drop-2', text: 'C' }];
    const writes = [];
    const driver = records((method, params) => {
        if (method === 'sessions.messages') return { result: { messages, total: messages.length } };
        assert.equal(method, 'sessions.put_messages');
        writes.push(params);
        return { result: { written: params.messages.length, total: params.messages.length } };
    });
    await driver.deleteMessages('session-a', ['missing-id']);
    assert.equal(writes.length, 0, 'deleting a non-existent id must not perform a replace write');
    await driver.deleteMessages('session-a', ['drop-1', 'drop-2']);
    assert.equal(writes.length, 1);
    assert.equal(writes[0].replace, true);
    assert.deepEqual(writes[0].messages, [{ id: 'keep', text: 'A' }]);
});
