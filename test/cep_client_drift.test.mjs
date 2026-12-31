import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const engineRoot = process.env.CLUAIZ_ENGINE_SOURCE || path.resolve(root, '../cluaiz');
const openRpcPath = path.join(engineRoot, 'docs/api/cep/openrpc.json');
const cepDistUrl = pathToFileURL(path.join(root, 'packages/cep/dist/index.js')).href;

test('@cluaiz/cep generated contract matches Engine openrpc.json with zero drift', async () => {
    const cep = await import(cepDistUrl);
    const openrpc = JSON.parse(await fs.readFile(openRpcPath, 'utf8'));

    assert.equal(cep.CEP_CONTRACT_VERSION, openrpc.info.version);
    assert.equal(cep.CEP_METHOD_COUNT, openrpc.methods.length);

    const generatedNames = Object.keys(cep.CEP_METHODS).sort();
    const specNames = openrpc.methods.map(m => m.name).sort();
    assert.deepEqual(generatedNames, specNames);

    for (const m of openrpc.methods) {
        const meta = cep.CEP_METHODS[m.name];
        assert.equal(meta.ownerOnly, Boolean(m['x-cep']?.owner_only), `ownerOnly mismatch for ${m.name}`);
        assert.equal(meta.scope, String(m['x-cep']?.scope || 'read'), `scope mismatch for ${m.name}`);
    }
});

test('createCepClient routes typed group calls through custom transport and checks extension access', async () => {
    const cep = await import(cepDistUrl);
    const seen = [];
    const client = cep.createCepClient({
        async call(method, params) {
            seen.push({ method, params });
            return { ok: true, method };
        },
    });

    const modelsRes = await client.models.list();
    assert.deepEqual(modelsRes, { ok: true, method: 'models.list' });

    const dayRes = await client.activity.day({ date: '2026-12-20' });
    assert.deepEqual(dayRes, { ok: true, method: 'activity.day' });

    assert.deepEqual(seen, [
        { method: 'models.list', params: {} },
        { method: 'activity.day', params: { date: '2026-12-20' } },
    ]);

    assert.equal(cep.isExtensionAllowed('models.list'), true);
    assert.equal(cep.isExtensionAllowed('tokens.create'), false);
    assert.equal(cep.isExtensionAllowed('config.set'), false);
    assert.equal(cep.isExtensionAllowed('security.access'), false);
    assert.equal(cep.isExtensionAllowed('activity.month'), false);
});

test('createCepClient HTTP transport sends JSON-RPC 2.0 and surfaces CepRpcError', async () => {
    const cep = await import(cepDistUrl);
    let captured;
    const client = cep.createCepClient({
        baseUrl: 'http://127.0.0.1:8011',
        token: 'test-token',
        async fetch(url, init) {
            captured = { url, init };
            return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, error: { code: -32602, message: 'bad params' } }), {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
            });
        },
    });

    await assert.rejects(
        () => client.models.list(),
        (err) => err instanceof cep.CepRpcError && err.code === -32602 && err.message === 'bad params',
    );
    assert.equal(captured.url, 'http://127.0.0.1:8011/v1/cep');
    assert.equal(captured.init.headers.Authorization, 'Bearer test-token');
});
