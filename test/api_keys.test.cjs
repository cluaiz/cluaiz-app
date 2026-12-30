// API keys and the login: the key contract, the key the App itself uses, and the login switch.
const { test } = require('node:test'), assert = require('node:assert/strict');
const { harness, load } = require('./cepHarness.cjs');
const plain = value => JSON.parse(JSON.stringify(value));
const reply = (body, result) => ({ jsonrpc: '2.0', id: body.id, result });
const key = (name, more = {}) => ({ name, hint: 'sk-cluaiz-…1111', stored: 'plain', ...more });
const list = (names, more = {}) => ({ tokens: names.map(name => key(name)), api_auth_required: false, key_storage: 'plain', ...more });
const keysOf = h => load('src/api/engine/permission/tokens.ts', { '../../client/cep': h, '../../client/errors': h.errors });

test('list, create, show, rotate and revoke send the name and return what the Engine said', async () => {
    const answers = { 'tokens.list': list(['a']), 'tokens.create': { ...list(['a', 'b']), token: 'sk-b', name: 'b', user: 'u_token_b' },
        'tokens.show': { token: 'sk-a', name: 'a' }, 'tokens.rotate': { ...list(['a']), token: 'sk-a2', name: 'a' },
        'tokens.revoke': { ...list(['b'], { api_auth_required: true }), revoked: 'a' } };
    const h = harness((url, body) => reply(body, answers[body.method])), keys = keysOf(h);
    assert.deepEqual(plain(await keys.listKeys()).tokens.map(item => item.name), ['a']);
    assert.deepEqual(plain(await keys.createKey('b', { expires_in_days: 7 })), { token: 'sk-b', name: 'b', user: 'u_token_b' });
    assert.equal((await keys.showKey('a')).token, 'sk-a');
    assert.equal((await keys.rotateKey('a')).token, 'sk-a2');
    assert.equal((await keys.revokeKey('a')).api_auth_required, true, 'the login stays as the Engine says, also after a removal');
    assert.deepEqual(plain(h.requests.map(r => [r.body.method, r.body.params])), [['tokens.list', {}], ['tokens.create', { name: 'b', expires_in_days: 7 }],
        ['tokens.show', { token: 'a' }], ['tokens.rotate', { token: 'a' }], ['tokens.revoke', { token: 'a' }]]);
});

test('an answer that does not fit is an error, and the error holds no key', async () => {
    const secret = 'sk-cluaiz-secret';
    const cases = [
        ['listKeys', [], [null, {}, { tokens: ['sk-old-format'], api_auth_required: true }, { tokens: [key('a'), key('a')], api_auth_required: true }, { tokens: [key('a')] }]],
        ['createKey', ['a'], [{ ...list(['b']), token: secret, name: 'a' }, { ...list(['a']), token: secret, name: 'b' }, { ...list(['a']), name: 'a' }]],
        ['showKey', ['a'], [{ token: secret, name: 'b' }, { name: 'a' }, { token: ' ', name: 'a' }]],
        ['rotateKey', ['a'], [{ token: secret, name: 'b' }]],
        ['revokeKey', ['a'], [{ ...list(['a']), revoked: 'a' }, { ...list([]), revoked: 'b' }, list([])]],
    ];
    for (const [call, args, answers] of cases) for (const value of answers) {
        const keys = keysOf(harness((url, body) => reply(body, value)));
        await assert.rejects(keys[call](...args), error => error.statusText === 'INVALID_TOKENS_RESPONSE' && !JSON.stringify([error.message, error.details ?? null]).includes(secret), call);
    }
    const none = harness(() => { throw Error('Must not send'); });
    for (const name of ['', '  ', ' a']) await assert.rejects(keysOf(none).revokeKey(name), error => error.status === 400);
});

test('a refusal of the Engine keeps its own words: limit reached, hashed key, not the owner, not saved', async () => {
    for (const [call, code, type] of [['createKey', -32005, 'token_limit'], ['showKey', -32005, 'key_hashed'], ['listKeys', -32002, 'forbidden'], ['revokeKey', -32010, 'settings_not_saved']]) {
        const h = harness((url, body) => ({ jsonrpc: '2.0', id: body.id, error: { code, message: `why ${type}`, data: { type } } }));
        await assert.rejects(keysOf(h)[call](call === 'listKeys' ? undefined : 'a'), error => error.code === code && error.message === `why ${type}`);
    }
});

// The real HTTP client and the real 401 rule of the permission store, against a small Engine
function app({ saved, savedHost, desktop = false, session = null, host = '0.0.0.0', engine, blocked = false }) {
    const { create } = require('zustand');
    const store = new Map(Object.entries({ ...(saved && { cluaiz_api_token: saved }), ...(savedHost && { cluaiz_api_token_host: savedHost }) }));
    const listeners = {}, sent = [], events = [];
    const localStorage = blocked ? { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); }, removeItem() { throw Error('blocked'); } }
        : { getItem: name => store.get(name) ?? null, setItem: (name, value) => void store.set(name, value), removeItem: name => void store.delete(name) };
    const window = { addEventListener: (name, run) => { listeners[name] = run; }, dispatchEvent: event => void events.push(event.type) };
    const connection = create((set, get) => ({ protocol: 'http', host, port: 8011,
        getBaseUrl: () => `http://${get().host === '0.0.0.0' ? '127.0.0.1' : get().host}:${get().port}` }));
    const errors = load('src/api/client/errors.ts', {});
    const web = { URL, URLSearchParams, Headers, Response, Event, window, localStorage };
    const { http } = load('src/api/client/http.ts', { './errors': errors, '../../store/engine/useConnectionStore': { useConnectionStore: connection },
        './transport': { engineFetch: async (url, init) => {
            const bearer = new Headers(init.headers).get('authorization')?.replace('Bearer ', '') ?? null;
            sent.push(bearer);
            const status = engine(bearer);
            if (status === 0) throw new TypeError('Failed to fetch');
            return new Response(JSON.stringify(status === 200 ? { ok: true } : { code: 'unauthorized', message: 'refused' }), { status, headers: { 'content-type': 'application/json' } });
        } } }, web);
    const permission = load('src/api/engine/permission/permission.store.ts', { zustand: { create }, '../../client': { http, errorMessage: errors.errorMessage },
        './permission.api': { permissionApi: {} }, '../../client/errors': errors, '../../../store/engine/useConnectionStore': { useConnectionStore: connection },
        '../../app/native/native.api': { nativeApi: { isDesktop: () => desktop, getSessionToken: async () => session } } }).usePermissionStore;
    return { http, connection, sent, events, store, listeners, modal: () => permission.getState().isAuthModalOpen };
}
const loginOn = (...good) => bearer => good.includes(bearer) ? 200 : 401;
const loginOff = (...good) => bearer => bearer === null || good.includes(bearer) ? 200 : 401;

test('login off and a saved key that was revoked: the App drops the key and goes on without one', async () => {
    const a = app({ saved: 'sk-revoked', engine: loginOff() });
    assert.deepEqual(plain(await a.http.get('/v1/x')), { ok: true });
    assert.deepEqual(a.sent, ['sk-revoked', null, null, null], 'the check with the key, the question without one, the check again, the call');
    assert.equal(a.http.getToken(), null); assert.equal(a.store.size, 0); assert.equal(a.modal(), false);
    assert.deepEqual(a.events, ['engine-credential-changed']);
});

test('login on and a revoked, expired or rotated key: asked for a key once, and the wrong one is never sent again', async () => {
    const a = app({ saved: 'sk-revoked', engine: loginOn('sk-good') });
    await assert.rejects(a.http.get('/v1/x'), error => error.status === 401);
    assert.equal(a.modal(), true);
    await assert.rejects(a.http.get('/v1/x'), error => error.status === 401);
    assert.equal(a.sent.filter(bearer => bearer === 'sk-revoked').length, 1);
    a.http.setToken('sk-good');
    assert.deepEqual(plain(await a.http.get('/v1/x')), { ok: true });
});

test('an App start with a dead key and many calls at once: the key is sent once, and every call is answered', async () => {
    const a = app({ saved: 'sk-revoked', engine: loginOff() });
    const all = await Promise.all(Array.from({ length: 30 }, () => a.http.get('/v1/x')));
    assert.ok(all.every(value => value.ok)); assert.equal(a.sent.filter(bearer => bearer === 'sk-revoked').length, 1);
    const good = app({ saved: 'sk-good', engine: loginOn('sk-good') });
    await Promise.all(Array.from({ length: 5 }, () => good.http.get('/v1/x')));
    assert.deepEqual(good.sent, Array(6).fill('sk-good'), 'one small call more than without the check');
    // A key that dies while the App runs: calls already on the way still get their answer
    const later = app({ engine: loginOff() }); later.http.setToken('sk-died');
    assert.ok((await Promise.all([1, 2, 3].map(() => later.http.get('/v1/x')))).every(value => value.ok));
});

test('login turned on by someone else while this browser has no key: it asks for one', async () => {
    const a = app({ engine: loginOn('sk-good') });
    await assert.rejects(a.http.get('/v1/x'), error => error.status === 401);
    assert.equal(a.modal(), true); assert.deepEqual(a.sent, [null]);
});

test('the Engine stops while the key is being checked: the key is kept and nothing is asked', async () => {
    const a = app({ saved: 'sk-mine', engine: bearer => bearer === null ? 0 : 401 });
    await assert.rejects(a.http.get('/v1/x'), error => error.status === 401);
    assert.equal(a.http.getToken(), 'sk-mine'); assert.equal(a.modal(), false);
    const off = app({ saved: 'sk-mine', engine: () => 0 });
    await assert.rejects(off.http.get('/v1/x'), error => error.statusText === 'OFFLINE');
    assert.equal(off.http.getToken(), 'sk-mine'); assert.equal(off.modal(), false);
});

test('desktop: a new session token after an Engine restart is read and used without asking', async () => {
    const a = app({ saved: 'session-old', desktop: true, session: 'session-new', engine: loginOn('session-new') });
    assert.deepEqual(plain(await a.http.get('/v1/x')), { ok: true });
    assert.deepEqual(a.sent, ['session-old', 'session-new', 'session-new']); assert.equal(a.modal(), false);
});

test('desktop: a session token the Engine does not know is tried once, then a key is asked for', async () => {
    const a = app({ saved: 'session-old', desktop: true, session: 'session-old', engine: loginOn('sk-good') });
    await assert.rejects(a.http.get('/v1/x'), error => error.status === 401);
    assert.deepEqual(a.sent, ['session-old', null, null]); assert.equal(a.modal(), true);
});

test('the session token of this computer never goes to an Engine on another one', async () => {
    const a = app({ desktop: true, session: 'session-here', host: '192.168.1.20', engine: loginOn('session-here') });
    await assert.rejects(a.http.get('/v1/x'), error => error.status === 401);
    assert.deepEqual(a.sent, [null]); assert.equal(a.modal(), true);
});

test('a key belongs to the computer it was given for; ports and loopback names of this one are the same', () => {
    const a = app({ engine: () => 200 });
    a.http.setToken(' sk-here ');
    assert.equal(a.http.getToken(), 'sk-here');
    a.connection.setState({ host: 'localhost', port: 9000 }); assert.equal(a.http.getToken(), 'sk-here');
    a.connection.setState({ host: '192.168.1.20' }); assert.equal(a.http.getToken(), null); assert.equal(a.http.getHeaders().Authorization, undefined);
    a.connection.setState({ host: '127.0.0.1' }); assert.equal(a.http.getToken(), 'sk-here');
    // After an App start: with the computer written down, and a key saved before that existed
    assert.equal(app({ saved: 'k', savedHost: '192.168.1.20', engine: () => 200 }).http.getToken(), null);
    assert.equal(app({ saved: 'k', savedHost: '192.168.1.20', host: '192.168.1.20', engine: () => 200 }).http.getToken(), 'k');
    assert.equal(app({ saved: 'k', engine: () => 200 }).http.getToken(), 'k');
    // A browser that keeps nothing still works until it is closed
    const closed = app({ blocked: true, engine: () => 200 }); closed.http.setToken('k'); assert.equal(closed.http.getToken(), 'k');
});

test('a key given or dropped in another window counts in this one', () => {
    const a = app({ saved: 'old', engine: () => 200 });
    assert.equal(a.http.getToken(), 'old');
    a.store.set('cluaiz_api_token', 'new'); a.listeners.storage({ key: 'cluaiz_api_token' }); assert.equal(a.http.getToken(), 'new');
    a.store.clear(); a.listeners.storage({ key: null }); assert.equal(a.http.getToken(), null);
    a.http.setToken('mine'); a.listeners.storage({ key: 'theme' }); assert.equal(a.http.getToken(), 'mine');
});

test('checking a pasted key uses only that key, and every refusal says what to do', async () => {
    let answer; const h = harness((url, body) => answer(body));
    const connect = load('src/api/engine/permission/connectKey.ts', { '../../client/cep': h, '../../client/errors': h.errors });
    answer = body => reply(body, { user: { id: 'u_owner' } });
    assert.equal((await connect.checkKey('sk-a')).owner, true);
    assert.equal(h.requests[0].options.authToken, 'sk-a');
    answer = body => reply(body, { user: { id: 'u_token_a' } }); assert.equal((await connect.checkKey('sk-a')).owner, false);
    answer = body => ({ jsonrpc: '2.0', id: body.id, error: { code: -32002, message: 'Not allowed' } });
    assert.equal((await connect.checkKey('sk-limited')).owner, false, 'a key limited to other methods still works');
    const failure = (status, code, seconds) => new h.errors.ApiError('raw', status, '', '', { code }, seconds);
    answer = () => { throw failure(401, 'unauthorized'); }; await assert.rejects(connect.checkKey('sk-a'), error => error.status === 401);
    for (const [error, words] of [[failure(401, 'unauthorized'), /does not know this key/], [failure(401, 'token_expired'), /expired/], [failure(403, 'source_not_allowed'), /only on the computer/],
        [failure(403, 'app_access_off'), /auth\.app_access/], [failure(429, 'too_many_failed_auth', 42), /42 seconds/], [failure(0), /No answer from the Engine at http:\/\/e/], [failure(500), /raw/]]) {
        assert.match(connect.connectProblem(error, 'http://e'), words);
    }
    for (const text of [' sk-a ', 'Bearer sk-a', 'bearer  sk-a\n', '"sk-a"']) assert.equal(connect.cleanKey(text), 'sk-a');
});

function switchOf(auth, save) {
    const connection = { protocol: 'http', host: '127.0.0.1', port: 8011 }, sent = [], said = [];
    const { useEngineStore: store } = load('src/store/engine/useEngineStore.ts', { '../../features/api/utils/modelFilter': load('src/features/api/utils/modelFilter.ts', { './requestPayload': {} }), zustand: require('zustand'), '../../core/tauri-api': { isTauri: () => false }, '@tauri-apps/api/event': {},
        './useConnectionStore': { useConnectionStore: { getState: () => connection } },
        '../../api': { systemApi: { getPermission: async () => ({ permission: { api_auth: auth } }), updatePermission: async patch => { sent.push(plain(patch)); return { permission: { api_auth: save(patch.api_auth, connection) } }; } } },
        '@cluaiz/ui/feedback': { toast: { promise: async (run, words) => { try { return await run(); } catch (error) { said.push(words.error(error)); throw error; } } } } });
    store.setState({ permissions: { api_auth: auth }, initEngineSettings: async () => {} });
    return { store, sent, said };
}

test('the login switch: a new Engine gets the switch alone, an older one its own keys back', async () => {
    const hidden = { required: false, tokens: [{ name: 'a', hint: 'sk-…1111' }] };
    const fresh = switchOf(hidden, patch => ({ ...hidden, ...patch })); await fresh.store.getState().toggleApiAuth();
    assert.deepEqual(fresh.sent, [{ api_auth: { required: true } }]);
    const full = { required: true, tokens: [{ name: 'a', token: 'sk-a' }, { name: 'b', hash: 'ff', hint: 'x' }] };
    const older = switchOf(full, patch => patch); await older.store.getState().toggleApiAuth();
    assert.deepEqual(older.sent, [{ api_auth: { required: false, tokens: full.tokens } }]);
});

test('the login switch: a refusal, a lost key, an ignored change and another Engine are errors with their reason', async () => {
    const auth = { required: false, tokens: [{ name: 'a', hint: 'x' }] };
    for (const [save, words] of [[() => { throw Error('Not allowed: needs owner'); }, /needs owner/], [() => ({ required: true, tokens: [] }), /did not save/], [() => auth, /did not save/],
        [(patch, connection) => { connection.port = 9000; return { ...auth, required: true }; }, /connection changed/]]) {
        const s = switchOf(auth, save);
        await assert.rejects(s.store.getState().toggleApiAuth()); assert.match(s.said[0], words);
        assert.equal(s.store.getState().pendingKeys.api_auth, false);
    }
});
