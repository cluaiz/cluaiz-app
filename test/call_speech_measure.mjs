/**
 * Counts how often sounds are taken for the user, with the speech check and by loudness alone:
 * node test/call_speech_measure.mjs <folder of WAV files, 16 kHz, mono, PCM16> [loudness, 0.1]
 * Sorts by the first word of the file name, so `noise-fan.wav` and `speech-hindi.wav` are two rows. See the README of the call.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const folder = process.argv[2], loud = Number(process.argv[3] ?? 0.1);
if (!folder) throw Error('Name a folder of WAV files.');
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'speech-measure-'));
await build({ stdin: { contents: `export * from './src/features/chat/call/turnDetector'; export * from './src/features/chat/call/silero'; export * from './test/helpers/roomSounds';`, resolveDir: process.cwd() }, bundle: true, platform: 'node', format: 'esm', outfile: path.join(out, 'all.mjs'), logLevel: 'error' });
const { TurnDetector, SpeechNet, WINDOW, at, join, quietRoom } = await import(pathToFileURL(path.join(out, 'all.mjs')));
fs.rmSync(out, { recursive: true, force: true });
const weights = fs.readFileSync('src/features/chat/call/silero_vad_16k.safetensors'), file = weights.buffer.slice(weights.byteOffset, weights.byteOffset + weights.length);
const rows = {};
for (const name of fs.readdirSync(folder).filter(item => item.endsWith('.wav')).sort()) {
    const bytes = fs.readFileSync(path.join(folder, name)), from = bytes.indexOf('data') + 8, sound = Float32Array.from({ length: (bytes.length - from) >> 1 }, (_, index) => bytes.readInt16LE(from + index * 2) / 0x8000);
    const scene = Int16Array.from(join(quietRoom(1500), at(loud, sound), quietRoom(1500)), value => value * 0x7fff), net = new SpeechNet(file), windows = [];
    for (let start = 0; start + WINDOW <= scene.length; start += WINDOW) { const samples = scene.slice(start, start + WINDOW); windows.push([samples, net.check(samples)]); }
    const row = rows[name.split(/[-_.]/)[0]] ??= { files: 0 };
    row.files++;
    for (const state of ['nobody answered', 'answer made', 'answer heard']) for (const check of [false, true]) {
        const detector = new TurnDetector(), answering = state === 'answer heard';
        // Up to the first turn: after it the answer is over
        const taken = windows.some(([samples, speech]) => detector.push(samples, answering, answering ? 0.07 : 0, check ? speech : undefined, state !== 'nobody answered').some(({ type }) => type === 'begin'));
        const key = `${state}, ${check ? 'check' : 'loudness'}`;
        row[key] = (row[key] ?? 0) + Number(taken);
    }
}
console.table(rows);
