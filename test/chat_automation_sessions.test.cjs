// The App's chat list asks the Engine for chats only, and a chat an automation's steps keep carries that automation
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { harness, load } = require('./cepHarness.cjs');

const wire = (value) => JSON.parse(JSON.stringify(value));

function driverWith(handler) {
    const transport = harness((url, body) => ({ jsonrpc: '2.0', id: body.id, ...handler(body.method, wire(body.params)) }));
    const api = load('src/api/engine/chat/chatHistory.api.ts', { '../../client/cep': transport });
    const history = load('src/api/engine/chat/history.ts', { '../../client/cep': transport, '../../client/errors': transport.errors });
    const { EngineChatStorageDriver } = load('src/services/storage/EngineChatStorageDriver.ts', {
        '../../api/client/cep': transport,
        '../../api/engine/chat/chatHistory.api': api, '../../api/engine/chat/history': history,
        '../../utils/mimeSniffer': load('src/utils/mimeSniffer.ts', {}),
    }, { crypto: { randomUUID } });
    return new EngineChatStorageDriver();
}

test('the chat list shows chats only: an automation, its runs and agents are sessions, not chats', async () => {
    let asked;
    const at = { created: '2026-12-22T08:00:00Z', updated: '2026-12-22T08:01:00Z', last_seq: 1 };
    const sessions = [
        { id: 's_20261222_080000_aa11', title: 'no kind', ...at },
        { id: 's_20261222_080000_bb22', title: 'a chat', kind: 'chat', ...at },
        { id: 'auto_ab12_daily', title: 'daily', kind: 'automation', ...at },
        { id: 'auto_ab12_daily/runs/run_1', title: 'run', kind: 'run', parent: 'auto_ab12_daily', ...at },
        { id: 's_20261222_080000_cc33/agents/helper', title: 'helper', kind: 'agent', ...at },
    ];
    const driver = driverWith((method, params) => {
        assert.equal(method, 'sessions.list');
        asked = params;
        return { result: { sessions, total: sessions.length } };
    });
    const index = await driver.loadSessionsIndex();
    // An Engine from before the `kind` filter refuses an unknown field, so the App never sends it
    assert.equal('kind' in asked, false);
    assert.equal(asked.limit, 5000);
    assert.deepEqual(index.sessions.map(item => item.id).sort(), ['s_20261222_080000_aa11', 's_20261222_080000_bb22']);
});

test('a chat kept by an automation step carries the automation from its header', async () => {
    const chat = { id: 'auto_ab12_daily/agents/mails', title: 'mails', kind: 'chat', parent: 'auto_ab12_daily', project_id: 'work-a',
        created: '2026-12-22T08:00:00Z', updated: '2026-12-22T08:01:00Z', last_seq: 4, app: { source: 'automation', automation: 'daily' } };
    const plain = { id: 's_20261222_080000_ab12', title: 'plain', created: '2026-12-22T08:00:00Z', updated: '2026-12-22T08:01:00Z', last_seq: 2 };
    const driver = driverWith(() => ({ result: { sessions: [chat, plain], total: 2 } }));
    const index = await driver.loadSessionsIndex();
    const [kept, other] = index.sessions;
    assert.equal(kept.automation, 'daily');
    assert.equal(kept.engineProjectId, 'work-a');
    assert.equal(other.automation, undefined);
    const { sessionFromIndexItem } = load('src/store/chat/sessionStorageSync.ts', { '../../services/storage/ChatStorageManager': { chatStorageManager: {} }, './pendingWrites': {} });
    assert.equal(sessionFromIndexItem(kept).automation, 'daily');
    assert.equal(sessionFromIndexItem(other).automation, undefined);
});

test('a chat begun beside a website widget keeps that widget through its header and the chat list', async () => {
    const at = { created: '2026-12-26T08:00:00Z', updated: '2026-12-26T08:01:00Z', last_seq: 2 };
    const driver = driverWith(() => ({ result: { total: 2, sessions: [
        { id: 's_20261226_080000_ab12', title: 'leads today', ...at, app: { widget: 'default-widget' } },
        // Marked by an earlier App: listed like any other chat
        { id: 's_20261226_080000_cd34', title: 'old', ...at, app: { scope: 'widget_studio' } },
    ] } }));
    const items = Object.fromEntries((await driver.loadSessionsIndex()).sessions.map(item => [item.title, item]));
    const { sessionFromIndexItem } = load('src/store/chat/sessionStorageSync.ts', { '../../services/storage/ChatStorageManager': { chatStorageManager: {} }, './pendingWrites': {} });
    assert.equal(sessionFromIndexItem(items['leads today']).widget, 'default-widget');
    assert.ok(items.old);
    assert.equal(sessionFromIndexItem(items.old).widget, undefined);
});
