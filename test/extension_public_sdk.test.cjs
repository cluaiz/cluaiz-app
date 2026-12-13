const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./cepHarness.cjs');

function fixture(available = true) {
    let starts = 0, closes = 0, signal;
    const data = new Map();
    const calls = [];
    const theme = { variables: { '--accent': 'blue' }, classes: [] };
    const sdk = {
        call(method, params) { calls.push({ method, params }); return { result: Promise.resolve({ exact: true }) }; },
        storage: { get: async key => data.get(key) ?? null, set: async (key, value) => { data.set(key, value); }, remove: async key => { data.delete(key); } },
        theme: { current: () => theme, subscribe: listener => { listener(theme); return () => calls.push('unsubscribed'); } },
    };
    class ExtensionError extends Error {}
    const { cluaiz } = load('packages/extension-sdk/src/client.ts', {
        '../../../src/extensions/guest/contract': { ExtensionError },
        '../../../src/extensions/guest/bootstrap': { bootstrapExtension: async options => {
            starts++; signal = options.signal;
            return available ? { sdk, close: () => { closes++; } } : null;
        } },
    }, { AbortController });
    return { cluaiz, calls, theme, starts: () => starts, closes: () => closes, signal: () => signal };
}

test('public SDK imports are lazy and concurrent operations share one App connection', async () => {
    const f = fixture();
    assert.equal(f.starts(), 0);
    const [reply] = await Promise.all([f.cluaiz.call('tools.list', { kind: 'skill' }), f.cluaiz.app.storage.set('view', { tab: 'tools' })]);
    assert.deepEqual(reply, { exact: true });
    assert.deepEqual(f.calls, [{ method: 'tools.list', params: { kind: 'skill' } }]);
    assert.equal(f.starts(), 1);
    assert.deepEqual(await f.cluaiz.app.storage.get('view'), { tab: 'tools' });
    await f.cluaiz.app.storage.remove('view');
    assert.equal(await f.cluaiz.app.storage.get('view'), null);
});

test('public theme and connection cleanup retain their existing contracts', async () => {
    const f = fixture();
    assert.deepEqual(await f.cluaiz.app.theme.current(), f.theme);
    let observed;
    const unsubscribe = await f.cluaiz.app.theme.subscribe(value => { observed = value; });
    assert.deepEqual(observed, f.theme);
    unsubscribe();
    f.cluaiz.close();
    await Promise.resolve();
    assert.equal(f.signal().aborted, true);
    assert.equal(f.closes(), 1);
    await f.cluaiz.connect();
    assert.equal(f.starts(), 2);
    f.cluaiz.close();
});

test('public client fails outside an App endpoint and permits a later connection attempt', async () => {
    const f = fixture(false);
    await assert.rejects(f.cluaiz.connect());
    await assert.rejects(f.cluaiz.call('tools.list'));
    assert.equal(f.starts(), 2);
    assert.equal(f.calls.length, 0);
});
