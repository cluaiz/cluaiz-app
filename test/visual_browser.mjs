/**
 * Runs test/fixtures/visual-page.tsx in a real browser: node test/visual_browser.mjs
 * CHROME is the path of a Chromium; no Engine, no model and no network is needed.
 */
import dgram from 'node:dgram';
import net from 'node:net';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';

const root = process.cwd(), chrome = process.env.CHROME;
if (!chrome) throw Error('Set CHROME to the path of a Chromium.');
const require = createRequire(path.join(root, 'app/package.json'));
const { createServer } = await import(pathToFileURL(require.resolve('vite')));
const { default: tailwind } = await import(pathToFileURL(require.resolve('@tailwindcss/vite')));
let done;
const result = new Promise(resolve => { done = resolve; });
const hits = [];
// Requests that never become one for the server above: over https (its first message names the host), and WebRTC
const secure = net.createServer(socket => { socket.on('error', () => {}); socket.on('data', data => { const host = /([a-z-]+)\.localhost/.exec(data.toString('latin1')); if (host) hits.push(host[1]); }); });
const calls = dgram.createSocket('udp4').on('message', () => hits.push('webrtc'));
await new Promise(ready => secure.listen(0, '127.0.0.1', ready));
await new Promise(ready => calls.bind(0, '127.0.0.1', ready));
// PAGE_HTML: another place of the document, while the native part is worked on
const frame = await fs.readFile(process.env.PAGE_HTML ?? path.join(root, 'app/src-tauri/src/features/page_frame/page.html'), 'utf8');
const answers = { name: 'visual-result', configureServer: server => {
    server.middlewares.use('/visual-hits', (_request, response) => response.end(JSON.stringify(hits)));
    // The closed address of the App, here with its real document (README, "The closed address"). The others: without the header, like an
    // old browser, and with requests of the measurement that fail. A name with "refused" gets the empty answer of a refusal.
    for (const [path, header, broken] of [['/visual-frame', true, []], ['/visual-old', false, []], ['/visual-cut', false, ['/probe']], ['/visual-dead', false, ['/probe', '/control']],
        ['/visual-lost', true, ['/control']]]) server.middlewares.use(path, (request, response) => {
        const own = `http://${request.headers.host}`, { pathname, search } = new URL(request.url, own), hosts = search.slice('?hosts='.length).split(',').filter(Boolean);
        if (broken.includes(pathname)) return request.socket.destroy();
        if (/^\/(control|probe)$/.test(pathname) && !search) { response.setHeader('Access-Control-Allow-Origin', '*'); return response.end('cluaiz-page'); }
        if (pathname !== '/' || search.includes('refused')) { response.statusCode = 403; return response.end(); }
        response.setHeader('content-type', 'text/html');
        if (header) response.setHeader('Connection-Allowlist', `("${own}${path}/control"${hosts.map(host => ` "https://${host}/*"`).join('')})`);
        response.end(frame.replace("'http://localhost:1420'", `'${own}'`)); });
    server.middlewares.use('/visual-hit', (request, response) => { hits.push(request.url.split('?')[1]); response.end('ok'); });
    server.middlewares.use('/visual-result', async (request, response) => {
    const chunks = []; for await (const chunk of request) chunks.push(chunk);
    response.end('ok'); done(JSON.parse(Buffer.concat(chunks).toString()));
}); } };
const vite = await createServer({ root, configFile: false, envFile: false, publicDir: path.join(root, 'public'), cacheDir: path.join(root, 'node_modules/.cache/visual-browser'),
    plugins: [tailwind(), answers], esbuild: { jsx: 'automatic' }, clearScreen: false, logLevel: 'error', define: { __CLUAIZ_MODEL_REGISTRY_ORIGIN__: '"http://127.0.0.1:9"' },
    resolve: { alias: [{ find: /^@cluaiz\/ui\/(chat|markdown)$/, replacement: path.join(root, 'packages/ui/src/$1/index.ts') }] }, optimizeDeps: { exclude: ['monaco-editor'], entries: ['test/fixtures/visual-page.html'] },
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
await vite.listen();
const url = `http://127.0.0.1:${vite.httpServer.address().port}/test/fixtures/visual-page.html?run&tls=${secure.address().port}&udp=${calls.address().port}`, profile = await fs.mkdtemp(path.join(os.tmpdir(), 'visual-'));
const flags = ['--headless', '--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required', `--user-data-dir=${profile}`, '--window-size=1100,900', '--enable-logging=stderr'];
let page;
try {
    page = spawn(chrome, [...flags, '--remote-debugging-port=0', url], { stdio: ['ignore', 'ignore', 'pipe'] });
    page.stderr.on('data', data => { if (process.env.LOUD || /Uncaught/.test(data)) process.stderr.write(data); });
    const checks = await Promise.race([result, new Promise((_, reject) => setTimeout(() => reject(Error('No result in 300 s.')), 300_000))]);
    for (const { name, passed, open, detail } of checks) console.log(`${open ? 'OPEN' : passed ? 'ok' : 'NOT OK'} - ${name}\n    ${detail}`);
    if (checks.some(item => !item.passed)) process.exitCode = 1;
    page.kill();
} finally { page?.kill(); await Promise.race([vite.close(), new Promise(resolve => setTimeout(resolve, 3000))]); await new Promise(resolve => setTimeout(resolve, 300)); await fs.rm(profile, { recursive: true, force: true, maxRetries: 5 }); }
process.exit();
