/**
 * Runs test/fixtures/call-page.tsx in a real browser: node test/call_browser.mjs
 * CHROME is the path of a Chromium; no Engine, no model, no microphone and no network is needed.
 */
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
const answers = { name: 'call-result', configureServer: server => { server.middlewares.use('/call-result', async (request, response) => {
    const chunks = []; for await (const chunk of request) chunks.push(chunk);
    response.end('ok'); done(JSON.parse(Buffer.concat(chunks).toString()));
}); } };
const vite = await createServer({ root, configFile: false, envFile: false, publicDir: path.join(root, 'public'), cacheDir: path.join(root, 'node_modules/.cache/call-browser'),
    plugins: [tailwind(), answers], esbuild: { jsx: 'automatic' }, clearScreen: false, logLevel: 'error',
    resolve: { alias: [{ find: /^@cluaiz\/ui\/(chat|markdown)$/, replacement: path.join(root, 'packages/ui/src/$1/index.ts') }] }, optimizeDeps: { entries: ['test/fixtures/call-page.html'] },
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
await vite.listen();
const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'call-'));
let page;
try {
    page = spawn(chrome, ['--headless', '--no-sandbox', '--mute-audio', `--user-data-dir=${profile}`, '--window-size=1100,900', '--enable-logging=stderr', '--remote-debugging-port=0',
        `http://127.0.0.1:${vite.httpServer.address().port}/test/fixtures/call-page.html`], { stdio: ['ignore', 'ignore', 'pipe'] });
    page.stderr.on('data', data => { if (process.env.LOUD || /Uncaught/.test(data)) process.stderr.write(data); });
    const checks = await Promise.race([result, new Promise((_, reject) => setTimeout(() => reject(Error('No result in 180 s.')), 180_000))]);
    for (const { name, passed, detail } of checks) console.log(`${passed ? 'ok' : 'NOT OK'} - ${name}\n    ${detail}`);
    if (!checks.length || checks.some(item => !item.passed)) process.exitCode = 1;
} finally { page?.kill(); await Promise.race([vite.close(), new Promise(resolve => setTimeout(resolve, 3000))]); await new Promise(resolve => setTimeout(resolve, 300)); await fs.rm(profile, { recursive: true, force: true, maxRetries: 5 }); }
process.exit();
