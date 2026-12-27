import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { inProject } from '../src/api/engine/projects/inProject';
import { sendHttp, toolProblem } from '../src/api/engine/tools/httpRequest';
import { connectionRef, saveConnection } from '../src/api/engine/tools/connections';
import { EngineError, fakeEngine } from './helpers/fakeSourcesEngine';

const engine = fakeEngine();
beforeEach(() => engine.reset());
const key = { origin: 'https://api.acme.com', kind: 'bearer', methods: ['GET'], secret: 'test-secret' } as const;

test('work runs with the project open, and the workspace from before comes back, also after a failure', async () => {
    await assert.rejects(saveConnection(connectionRef('shop', 'a'), { ...key, methods: ['GET'] }), /registered project/);
    await inProject('shop', () => saveConnection(connectionRef('shop', 'a'), { ...key, methods: ['GET'] }));
    assert.deepEqual([[...engine.settings.keys()], engine.open.path], [['connection:shop:a'], '/home/workspace']);
    await assert.rejects(inProject('shop', async () => { throw new Error('no'); }), /no/);
    assert.equal(engine.open.path, '/home/workspace');
    await assert.rejects(inProject('gone', async () => 1), /not registered/);
});

test('two pieces of work do not mix, and a folder opened meanwhile stays open', async () => {
    const seen: string[] = [];
    const work = (name: string) => inProject('shop', async () => { seen.push(`${name} in`); await new Promise(done => setTimeout(done, 5)); seen.push(`${name} out`); });
    await Promise.all([work('a'), work('b')]);
    assert.deepEqual(seen, ['a in', 'a out', 'b in', 'b out']);
    await inProject('shop', async () => { engine.open.path = '/somewhere'; });
    assert.equal(engine.open.path, '/somewhere');
});

test('a call that needs a yes gives the question, and the yes goes with the same input', async () => {
    engine.on('tools.call', p => {
        if (p._meta?.approval !== 'ap_1') throw new EngineError(-32003, 'Approval required', { type: 'approval_required', approval_id: 'ap_1', target: 'POST https://a.b/x (2 bytes, request 1) via \\\\?\\C:\\tools\\http-request' });
        return { http_status: 404, json: { missing: true } };
    });
    const input = { method: 'POST', url: 'https://a.b/x', json: {} };
    assert.deepEqual(await sendHttp(input), { approval: 'ap_1', target: 'POST https://a.b/x (2 bytes, request 1)' });
    assert.deepEqual(await sendHttp(input, 'ap_1'), { http_status: 404, json: { missing: true } });
    await assert.rejects(sendHttp(input, 'used'), /Approval required/);
});

test('a missing tool says where to install it', async () => {
    engine.fail('tools.call', -32004, 'plugin not installed');
    const error = await sendHttp({ url: 'https://a.b' }).catch(reason => reason);
    assert.equal(toolProblem(error, 'HTTP Request'), 'Install HTTP Request in the Store, then try again.');
    assert.equal(toolProblem(new Error('offline'), 'HTTP Request'), 'offline');
});
