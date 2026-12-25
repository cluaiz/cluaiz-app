/**
 * Runs the speech check of a call in a real browser: node test/speech_check_browser.mjs
 * CHROME is the path of a Chromium. It takes sound files as its microphone; no Engine, microphone or network is needed.
 */
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import assert from 'node:assert/strict';

const root = process.cwd(), chrome = process.env.CHROME;
if (!chrome) throw Error('Set CHROME to the path of a Chromium.');
const require = createRequire(path.join(root, 'app/package.json'));
const { createServer } = await import(pathToFileURL(require.resolve('vite')));
const { build } = await import(pathToFileURL(require.resolve('esbuild')));
const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'speech-check-'));
await build({ entryPoints: ['test/helpers/roomSounds.ts'], bundle: true, platform: 'node', format: 'esm', outfile: path.join(folder, 'sounds.mjs'), logLevel: 'error' });
const { at, join, noises, quietRoom, spoken, sentences } = await import(pathToFileURL(path.join(folder, 'sounds.mjs')));

const wav = samples => {
    const file = Buffer.alloc(44 + samples.length * 2);
    file.write('RIFF', 0); file.writeUInt32LE(36 + samples.length * 2, 4); file.write('WAVEfmt ', 8); file.writeUInt32LE(16, 16); file.writeUInt16LE(1, 20); file.writeUInt16LE(1, 22);
    file.writeUInt32LE(16_000, 24); file.writeUInt32LE(32_000, 28); file.writeUInt16LE(2, 32); file.writeUInt16LE(16, 34); file.write('data', 36); file.writeUInt32LE(samples.length * 2, 40);
    samples.forEach((value, index) => file.writeInt16LE(Math.round(value * 0x7fff), 44 + index * 2));
    return file;
};
const loud = name => at(0.15, noises[name]());
const scenes = {
    noise: join(quietRoom(2000), ...['typing, fast', 'claps', 'knocking', 'a fan that starts'].flatMap(name => [loud(name), quietRoom(800)])),
    speech: join(quietRoom(2000), ...sentences.flatMap(name => [at(0.1, spoken(name)), quietRoom(2000)])),
};
let done;
const answers = { name: 'speech-check-result', configureServer: server => { server.middlewares.use('/speech-check-result', async (request, response) => {
    const chunks = []; for await (const chunk of request) chunks.push(chunk);
    response.end('ok'); done(JSON.parse(Buffer.concat(chunks).toString()));
}); } };
const vite = await createServer({ root, configFile: false, envFile: false, publicDir: false, cacheDir: path.join(root, 'node_modules/.cache/speech-check-browser'), plugins: [answers], clearScreen: false, logLevel: 'error',
    optimizeDeps: { entries: ['test/fixtures/speech-check-page.html'] }, server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
await vite.listen();
let page;
try {
    for (const [name, samples] of Object.entries(scenes)) {
        const file = path.join(folder, `${name}.wav`), seconds = Math.ceil(samples.length / 16_000) + 1, result = new Promise(resolve => { done = resolve; });
        await fs.writeFile(file, wav(samples));
        page = spawn(chrome, ['--headless', '--no-sandbox', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${file}%noloop`,
            `--user-data-dir=${path.join(folder, name)}`, '--enable-logging=stderr', '--remote-debugging-port=0', `http://127.0.0.1:${vite.httpServer.address().port}/test/fixtures/speech-check-page.html?seconds=${seconds}`], { stdio: ['ignore', 'ignore', 'pipe'] });
        page.stderr.on('data', data => { if (process.env.LOUD || /Uncaught|speech check/.test(data)) process.stderr.write(data); });
        const got = await Promise.race([result, new Promise((_, reject) => setTimeout(() => reject(Error('No result.')), (seconds + 25) * 1000))]);
        page.kill();
        const begins = got.turns.filter(turn => turn.type === 'begin').length, ends = got.turns.filter(turn => turn.type === 'end').length;
        console.log(`${name}: ${begins} turns, ${got.windows} windows checked, ${got.unchecked} not, highest ${got.highest.toFixed(2)}; first answer after ${got.ready} ms, then ${got.wait.toFixed(1)} ms (99 of 100: ${got.wait99.toFixed(1)}); page held up for ${got.longest} ms at most`);
        assert.equal(got.unchecked, 0, 'the check runs');
        assert.ok(got.windows > seconds * 20, 'the whole file was heard');
        assert.deepEqual([begins, ends], name === 'noise' ? [0, 0] : [sentences.length, sentences.length], JSON.stringify(got.turns));
    }
    console.log('ok');
} finally { page?.kill(); await Promise.race([vite.close(), new Promise(resolve => setTimeout(resolve, 3000))]); await new Promise(resolve => setTimeout(resolve, 500)); await fs.rm(folder, { recursive: true, force: true, maxRetries: 5 }); }
process.exit();
