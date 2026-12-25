/**
 * Runs test/fixtures/speech-page.tsx in a real browser: node test/speech_browser.mjs [picture folder]
 * CHROME is the path of a Chromium; no Engine, no model and no network is needed. With a folder it also takes pictures.
 */
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';

const root = process.cwd(), chrome = process.env.CHROME, pictures = process.argv[2];
if (!chrome) throw Error('Set CHROME to the path of a Chromium.');
const require = createRequire(path.join(root, 'app/package.json'));
const { createServer } = await import(pathToFileURL(require.resolve('vite')));
const { default: tailwind } = await import(pathToFileURL(require.resolve('@tailwindcss/vite')));
let done;
const result = new Promise(resolve => { done = resolve; });
const answers = { name: 'speech-result', configureServer: server => { server.middlewares.use('/speech-result', async (request, response) => {
    const chunks = []; for await (const chunk of request) chunks.push(chunk);
    response.end('ok'); done(JSON.parse(Buffer.concat(chunks).toString()));
}); } };
const vite = await createServer({ root, configFile: false, envFile: false, publicDir: path.join(root, 'public'), cacheDir: path.join(root, 'node_modules/.cache/speech-browser'),
    plugins: [tailwind(), answers], esbuild: { jsx: 'automatic' }, clearScreen: false, logLevel: 'error', define: { __CLUAIZ_MODEL_REGISTRY_ORIGIN__: '"http://127.0.0.1:9"' },
    resolve: { alias: [{ find: /^@cluaiz\/ui\/(chat|markdown)$/, replacement: path.join(root, 'packages/ui/src/$1/index.ts') }] }, optimizeDeps: { exclude: ['monaco-editor'], entries: ['test/fixtures/speech-page.html'] },
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
await vite.listen();
const url = `http://127.0.0.1:${vite.httpServer.address().port}/test/fixtures/speech-page.html`, profile = await fs.mkdtemp(path.join(os.tmpdir(), 'speech-'));
// The page itself is at least 900 px high: a newer headless Chromium counts its own bars in the window size, and in a lower page
// the first row leaves the view and is hidden on purpose
const flags = ['--headless', '--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required', `--user-data-dir=${profile}`, '--window-size=1100,1040', '--enable-logging=stderr'];
let page;
try {
    page = spawn(chrome, [...flags, '--remote-debugging-port=0', url], { stdio: ['ignore', 'ignore', 'pipe'] });
    page.stderr.on('data', data => { if (process.env.LOUD || /Uncaught/.test(data)) process.stderr.write(data); });
    const checks = await Promise.race([result, new Promise((_, reject) => setTimeout(() => reject(Error('No result in 180 s.')), 180_000))]);
    for (const { name, passed, detail } of checks) console.log(`${passed ? 'ok' : 'NOT OK'} - ${name}\n    ${detail}`);
    if (checks.some(item => !item.passed)) process.exitCode = 1;
    page.kill();
    if (pictures) for (const look of ['dark', 'light']) for (const at of ['aloud', 'call'])
        await new Promise(resolve => spawn(chrome, [...flags.filter(flag => !flag.startsWith('--user-data')), '--virtual-time-budget=5000', `--screenshot=${path.resolve(pictures, `${at}-${look}.png`)}`, `${url}?look=${look}&at=${at}`], { timeout: 60_000, stdio: 'ignore' }).on('exit', resolve));
} finally { page?.kill(); await Promise.race([vite.close(), new Promise(resolve => setTimeout(resolve, 3000))]); await new Promise(resolve => setTimeout(resolve, 300)); await fs.rm(profile, { recursive: true, force: true, maxRetries: 5 }); }
process.exit();
