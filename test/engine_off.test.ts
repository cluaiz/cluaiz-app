// Bundle as chat_waiting_send.test.ts (see test/README.md)
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';
import { useEngineReconnect } from '../src/features/chat/hooks/useEngineReconnect';
import { useConnectionStore } from '../src/store/engine/useConnectionStore';
import { useEngineStore } from '../src/store/engine/useEngineStore';
import { useSystemEventsStore } from '../src/store/engine/useSystemEventsStore';
import { watchEngine } from '../src/store/engine/engineWatch';

/** An Engine that ends while the App is open: the App sees it, one press starts it, and nothing starts it by itself. */
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
Object.assign(globalThis, { window: globalThis, location: { pathname: '/', search: '', hash: '', href: 'http://app/', origin: 'http://app' } });
const until = async (what: () => boolean, ms = 6000) => { const end = performance.now() + ms; while (!what()) { if (performance.now() > end) assert.fail(`not in ${ms} ms: ${what}`); await wait(20); } };
const status = () => useEngineStore.getState().fetchStatus;

/** `starts`: what the launcher does when it is asked for an Engine that is off. */
async function setup(t: TestContext, starts: () => Response) {
    const engine = { up: true, seq: 5, launches: 0 };
    for (const name of ['log', 'warn', 'error'] as const) t.mock.method(console, name, () => {});
    t.mock.method(globalThis, 'fetch', async (url: unknown, options: any = {}) => {
        const address = String(url);
        if (address.endsWith('/__cluaiz/engine')) {
            engine.launches++;
            return engine.up ? Response.json({ state: 'ready', port: 8011 }) : starts();
        }
        if (!engine.up) throw new TypeError('Failed to fetch');
        const { id, method, params } = JSON.parse(options.body ?? '{}');
        if (method === 'system.events') {
            for (let left = params.wait_ms ?? 0; left > 0; left -= 20) { await wait(20); if (!engine.up) throw new TypeError('Failed to fetch'); options.signal?.throwIfAborted(); }
            return Response.json({ jsonrpc: '2.0', id, result: { events: [], next: engine.seq, latest_seq: engine.seq } });
        }
        if (method === 'config.get') return Response.json({ jsonrpc: '2.0', id, result: { [params.section]: { lazy_load_model: true } } });
        return Response.json(method ? { jsonrpc: '2.0', id, error: { code: -32601, message: 'no such method' } } : {});
    });
    useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: 8011, launcherPort: 8011 });
    useSystemEventsStore.setState({ lost: false });
    const view = (runtime as any).mount(() => useEngineReconnect()), over = watchEngine(), stop = useSystemEventsStore.getState().startWatching();
    t.after(() => { stop(); over(); view.unmount(); });
    await useEngineStore.getState().initEngineSettings();
    assert.equal(status(), 'success');
    await wait(100);
    return { engine, line: () => view.out, press: () => view.out.onRetry(), ready: (): Promise<boolean> => view.out.ready() };
}

test('the Engine ends: the App shows it, starts nothing by itself, and one press brings it back', async t => {
    const start = { up: false } as { up: boolean }, { engine, line, press } = await setup(t, () => { start.up = true; engine.up = true; return Response.json({ state: 'ready', port: 8011 }); });
    engine.up = false;
    await until(() => status() === 'error');
    assert.match(line().message, /off.*start/i);
    await wait(2500);
    assert.equal(engine.launches, 0, 'an Engine that the user stopped stays stopped');
    await press();
    assert.deepEqual([engine.launches, status(), start.up], [1, 'success', true]);
});

test('an Engine that ends at its start: each press tries once and says why', async t => {
    const { engine, line, press } = await setup(t, () => Response.json({ error: 'Engine exited before readiness (exit code: 1).' }, { status: 500 }));
    engine.up = false;
    await until(() => status() === 'error');
    await press();
    await wait(1500);
    assert.deepEqual([engine.launches, status()], [1, 'error']);
    assert.match(line().message, /exited before readiness/);
});

test('an Engine at another address is only asked again', async t => {
    const { engine, line, press } = await setup(t, () => assert.fail('not ours to start'));
    useConnectionStore.setState({ host: '192.168.1.20' });
    engine.up = false;
    await until(() => status() === 'error');
    assert.doesNotMatch(line().message ?? '', /start/i);
    await press();
    assert.equal(engine.launches, 0);
    assert.match(line().message, /still offline/);
});

test('an Engine that was started elsewhere is seen without a press', async t => {
    const { engine } = await setup(t, () => assert.fail('nobody asked'));
    engine.up = false;
    await until(() => status() === 'error');
    engine.up = true;
    await until(() => status() === 'success', 12_000);
    assert.equal(engine.launches, 0);
});

test('one lost request, or an Engine that is busy for a moment, changes nothing', async t => {
    const { engine } = await setup(t, () => assert.fail('nobody asked'));
    engine.up = false;
    await wait(60);
    engine.up = true;
    await wait(2500);
    assert.equal(status(), 'success');
});

test('Resume Generating asks for the Engine: one that is off is started once, also when the App has not seen its end yet', async t => {
    const { engine, ready } = await setup(t, () => { engine.up = true; return Response.json({ state: 'ready', port: 8011 }); });
    assert.equal(await ready(), true);
    assert.equal(engine.launches, 0, 'it runs: nothing is started');
    engine.up = false;
    assert.equal(status(), 'success');
    assert.deepEqual(await Promise.all([ready(), ready()]).then(all => all.filter(Boolean).length), 1, 'two presses are one');
    assert.deepEqual([engine.launches, status()], [1, 'success']);
});

test('Resume Generating with an Engine that does not start: no, with the reason in the line, and no second try', async t => {
    const { engine, line, ready } = await setup(t, () => Response.json({ error: 'Engine exited before readiness (exit code: 1).' }, { status: 500 }));
    engine.up = false;
    assert.equal(await ready(), false);
    await wait(2500);
    assert.deepEqual([engine.launches, status()], [1, 'error']);
    assert.match(line().message, /exited before readiness/);
});
