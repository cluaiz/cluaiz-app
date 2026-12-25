/**
 * The memory of the App over a long call: node test/long_call_browser.mjs [minutes] [speed] [sound | no-draw | no-check]
 * CHROME is the path of a Chromium. The Engine is test/helpers/fakeVoiceEngine.ts in this process, so what it keeps is not
 * counted. No model, no microphone and no network is needed. Prints one line for each part of the call: after a garbage
 * collection the JavaScript heap, the elements and listeners of the page, and the memory of its process. The last
 * word leaves a part out: `sound` only plays the sound of such a call, `no-draw` holds the call without the chat window, and
 * `no-check` holds it without the speech check.
 */
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';

const root = process.cwd(), chrome = process.env.CHROME, MINUTES = Number(process.argv[2] ?? 60), SPEED = Number(process.argv[3] ?? 20), EVERY = Math.max(MINUTES / 12, 0.5);
if (!chrome) throw Error('Set CHROME to the path of a Chromium.');
// As in the released App. React for development keeps a measurement of each drawn part in the browser: REACT=development shows it
const react = process.env.NODE_ENV = process.env.REACT ?? 'production';
const require = createRequire(path.join(root, 'app/package.json'));
const { createServer } = await import(pathToFileURL(require.resolve('vite')));
const { default: tailwind } = await import(pathToFileURL(require.resolve('@tailwindcss/vite')));
let engine;
const answers = { name: 'long-call-engine', configureServer: server => { server.middlewares.use('/v1/cep', async (request, response) => {
    const chunks = []; for await (const chunk of request) chunks.push(chunk);
    const asked = JSON.parse(Buffer.concat(chunks).toString());
    // The list of the chats, which the engine of the call tests does not keep
    const value = asked.method === 'sessions.list' ? { jsonrpc: '2.0', id: asked.id, result: { sessions: [], total: 0 } }
        : asked.method === 'sessions.set_header' ? { jsonrpc: '2.0', id: asked.id, result: { id: asked.params.session_id, last_seq: 1 } } : await engine.reply(asked);
    // What was asked is not needed here, and holds the sound of the whole call
    engine.asked.length = 0;
    response.setHeader('content-type', 'application/json'); response.end(JSON.stringify(value));
}); } };
const vite = await createServer({ root, mode: react, configFile: false, envFile: false, publicDir: path.join(root, 'public'), cacheDir: path.join(root, `node_modules/.cache/long-call-browser-${react}`),
    plugins: [tailwind(), answers], esbuild: { jsx: 'automatic', jsxDev: react === 'development' }, oxc: { jsx: { runtime: 'automatic', development: react === 'development' } }, define: { 'process.env.NODE_ENV': JSON.stringify(react) }, clearScreen: false, logLevel: 'error', worker: { format: 'es' },
    resolve: { alias: [{ find: /^@cluaiz\/ui\/(chat|markdown)$/, replacement: path.join(root, 'packages/ui/src/$1/index.ts') }] }, optimizeDeps: { entries: ['test/fixtures/long-call-page.html'] },
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
await vite.listen();
const { FakeVoiceEngine } = await vite.ssrLoadModule('/test/helpers/fakeVoiceEngine.ts');
engine = new FakeVoiceEngine();
engine.logs.set('chat-a', []);
const answer = at => ['The notes of the meeting are ready. ', `Point ${at} is still open, and two people wait for it. `, 'Shall I write to them today?'];
engine.turns = Array.from({ length: Math.ceil(MINUTES * 10) }, (_, at) => ({ said: `What is point ${at} of the meeting?`, answer: answer(at).join(''), deltas: answer(at), parts: [32_000, 32_000, 32_000] }));

const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'long-call-')), sleep = ms => new Promise(done => setTimeout(done, ms));
const address = `http://127.0.0.1:${vite.httpServer.address().port}/test/fixtures/long-call-page.html?speed=${SPEED}${process.argv[4] ? `&${process.argv[4]}` : ''}`;
let browser, id = 0, socket;
const waiting = new Map();
const send = (method, params = {}, sessionId) => new Promise((done, failed) => { waiting.set(++id, { done, failed }); socket.send(JSON.stringify({ id, method, params, sessionId })); });
try {
    browser = spawn(chrome, ['--headless=new', '--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', `--user-data-dir=${profile}`, '--window-size=1100,900', '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });
    let port;
    for (let tries = 0; !port && tries < 100; tries++) { await sleep(200); port = (await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '')).split('\n').filter(Boolean); if (port.length < 2) port = undefined; }
    if (!port) throw Error('The browser did not start.');
    socket = new WebSocket(`ws://127.0.0.1:${port[0]}${port[1]}`);
    await new Promise((done, failed) => { socket.onopen = done; socket.onerror = failed; });
    const errors = [];
    socket.onmessage = ({ data }) => { const { id, result, error, method, params } = JSON.parse(data); if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text); if (method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(params.type)) errors.push(params.args.map(arg => arg.value ?? arg.description).join(' ')); if (error) waiting.get(id)?.failed(Error(error.message)); else waiting.get(id)?.done(result); waiting.delete(id); };
    const open = async url => {
        const { targetId } = await send('Target.createTarget', { url }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
        await send('Runtime.enable', {}, sessionId); await send('Performance.enable', {}, sessionId);
        const js = async expression => { const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId); if (exceptionDetails) throw Error(exceptionDetails.exception?.description ?? exceptionDetails.text); return result.value; };
        for (let tries = 0; !await js('Boolean(window.longCall)').catch(() => false); tries++) { if (tries > 300) throw Error(`The page did not start. ${errors}`); await sleep(200); }
        return { js, sessionId, close: () => send('Target.closeTarget', { targetId }) };
    };
    const memoryOf = pid => { try { return process.platform === 'win32' ? Number(execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${pid}).PrivateMemorySize64`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })) : Number(execFileSync('ps', ['-o', 'rss=', '-p', pid], { encoding: 'utf8' })) * 1024; } catch { return NaN; } };
    const measure = async (page, name) => {
        for (let i = 0; i < 3; i++) await send('HeapProfiler.collectGarbage', {}, page.sessionId);
        const now = Object.fromEntries((await send('Performance.getMetrics', {}, page.sessionId)).metrics.map(({ name, value }) => [name, value]));
        const { processInfo } = await send('SystemInfo.getProcessInfo'), pages = processInfo.filter(({ type }) => type === 'renderer').map(({ id }) => memoryOf(id));
        const at = await page.js('({ minutes: longCall.minutes(), rows: longCall.rows(), turns: longCall.turns, measures: performance.getEntriesByType("measure").length, late: longCall.late, took: longCall.took, phase: longCall.phase() })');
        const mb = value => +(value / 1024 / 1024).toFixed(1), row = { name, minutes: +at.minutes.toFixed(1), turns: at.turns, late: at.late, turn_ms: Math.round(at.took / Math.max(1, at.turns)), rows: at.rows, phase: at.phase, heap_mb: mb(now.JSHeapUsedSize), elements: now.Nodes, listeners: now.JSEventListeners, audio: now.AudioHandlers, measures: at.measures, process_mb: mb(Math.max(...pages)) };
        console.log(JSON.stringify(row));
        return row;
    };
    const page = await open(address);
    await measure(page, 'before the call');
    await page.js(process.argv[4] === 'sound' ? 'longCall.sound()' : 'longCall.start()');
    for (let next = EVERY; next <= MINUTES + 0.01; next += EVERY) {
        while (await page.js('longCall.minutes()') < next) { if (await page.js('longCall.phase()') === 'ended') throw Error(`The call ended: ${await page.js('longCall.note()')} ${errors}`); await sleep(500); }
        await measure(page, 'in the call');
    }
    await page.js('longCall.end()');
    const after = await measure(page, 'after the call');
    // What the browser can give back, it keeps until memory is short
    await send('Memory.simulatePressureNotification', { level: 'critical' }, page.sessionId);
    await sleep(10_000);
    await measure(page, 'after the call, memory is short');
    await page.close();
    // The same chat without the call: what the rows alone need
    const rows = await open(`${address}&rows`);
    for (let tries = 0; await rows.js('longCall.rows()') < after.rows && tries < 100; tries++) await sleep(200);
    await sleep(1500);
    await measure(rows, 'only the chat');
    if (errors.length) console.log(`${errors.length} errors, the first: ${errors[0].slice(0, 600)}`);
} finally {
    socket?.close(); browser?.kill();
    await Promise.race([vite.close(), sleep(3000)]); await sleep(300);
    await fs.rm(profile, { recursive: true, force: true, maxRetries: 5 }).catch(() => { /* the browser still holds it */ });
}
process.exit();
