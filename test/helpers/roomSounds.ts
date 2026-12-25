import fs from 'node:fs';

/** Sounds of a room as samples from -1 to 1 at 16 kHz: noises that are worked out, the same in each run, and recorded words. */
const RATE = 16_000;
const samples = (ms: number, value: (at: number) => number) => Float32Array.from({ length: ms * RATE / 1000 }, (_, at) => value(at));
/** The same row of random numbers each time, -1 to 1. */
const random = (seed: number) => () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x40000000 - 1; };
/** Noise below a frequency: the lower, the duller. */
const dull = (seed: number, hz: number) => { const next = random(seed), part = Math.min(1, 2 * Math.PI * hz / RATE); let now = 0; return () => { now += part * (next() - now); return now; }; };
const rest = (ms: number, loud = 0.002, seed = 7) => { const next = random(seed); return samples(ms, () => next() * loud * 1.7); };
/** Loudness of the loud third, as one hears it, brought to a value. */
export function at(loud: number, sound: Float32Array): Float32Array {
    const parts: number[] = [];
    for (let from = 0; from + 320 <= sound.length; from += 320) parts.push(Math.sqrt(sound.subarray(from, from + 320).reduce((sum, value) => sum + value * value, 0) / 320));
    const top = parts.sort((a, b) => b - a).slice(0, Math.ceil(parts.length / 3)), by = loud * top.length / top.reduce((a, b) => a + b);
    return sound.map(value => Math.max(-1, Math.min(1, value * by)));
}
export const join = (...parts: Float32Array[]) => { const all = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0)); let from = 0; for (const part of parts) { all.set(part, from); from += part.length; } return all; };
export const mix = (a: Float32Array, b: Float32Array) => a.map((value, index) => value + (b[index % b.length] ?? 0));
/** Hits at these moments (ms), each a noise that dies away. */
const hits = (ms: number, moments: number[], hz: number, fades: number, seed: number) => {
    const next = dull(seed, hz);
    return samples(ms, i => { let sum = 0; for (const moment of moments) { const since = i / 16 - moment; if (since >= 0 && since < fades * 8) sum += Math.exp(-since / fades); } return sum * next(); });
};
const every = (ms: number, step: number, seed: number) => { const next = random(seed), all: number[] = []; for (let now = 100; now < ms; now += step * (1 + next() * 0.4)) all.push(now); return all; };

/** Noises, each of 4 to 8 s, as loud as somebody who talks. */
export const noises: Record<string, () => Float32Array> = {
    'typing, fast': () => hits(4000, every(4000, 110, 3), 7000, 22, 4),
    'typing, slow and heavy': () => hits(4000, every(4000, 220, 5), 2500, 60, 6),
    'claps': () => hits(4000, every(4000, 260, 8), 5000, 70, 9),
    'one door': () => hits(4000, [500, 620], 350, 160, 10),
    'knocking': () => hits(4000, [300, 520, 740, 1900, 2120, 2340], 900, 60, 11),
    'a chair that is moved': () => { const next = dull(12, 1200); return samples(4000, i => i < 12_000 ? next() * (0.6 + 0.4 * Math.sign(Math.sin(i / 60))) : 0); },
    // The noise that made up messages in a call with a real Engine: short bumps, each with a dull tone in it
    'bumps and rustling': () => {
        const next = random(16), sound = new Float32Array(8000 * 16);
        for (let from = 300; from < 7000; from += 1300) {
            const long = (0.45 + next() * 0.35) * RATE, hz = 600 + next() * 450;
            let now = 0;
            for (let i = 0; i < long; i++) { now = now * 0.9 + next() * 0.15; sound[from * 16 + i] = (now + Math.sin(i * 2 * Math.PI * hz / RATE) * 0.15) * Math.exp(-3 * i / long) * Math.min(1, i / 80); }
        }
        return sound;
    },
    'a fan that starts': () => { const next = dull(13, 600); return samples(4000, i => next() * Math.min(1, i / 8000) * (1 + 0.2 * Math.sin(i / 90))); },
    'hiss': () => { const next = random(14); return samples(4000, () => next()); },
    'a quiet room that is turned up': () => { const next = random(15); return samples(4000, i => next() * (i < 16_000 ? 0.05 : i < 32_000 ? 0.05 + (i - 16_000) / 16_000 : 1)); },
    'hum of a wire': () => samples(4000, i => Math.sin(i * 2 * Math.PI * 100 / RATE) + 0.5 * Math.sin(i * 2 * Math.PI * 200 / RATE)),
    'music without words': () => samples(4000, i => { const note = [262, 330, 392, 523, 392, 330, 294, 349][Math.floor(i / 5333) % 8], since = i % 5333; return [1, 2, 3, 0.5].reduce((sum, over) => sum + Math.sin(i * 2 * Math.PI * note * over / RATE) / (over + 1), 0) * Math.exp(-since / 6000); }),
    'a phone that rings': () => samples(4000, i => i % 16_000 < 8000 ? Math.sin(i * 2 * Math.PI * (i % 1600 < 800 ? 950 : 1200) / RATE) : 0),
};
export const quietRoom = rest;

/** Words of synthetic voices (Kokoro), Hindi and English: test/fixtures/speech. */
export const words = ['hi-haan', 'hi-ji', 'en-yes', 'en-no'] as const, sentences = ['hi-sentence', 'hi-question', 'en-sentence', 'en-question'] as const;
export function spoken(name: string): Float32Array {
    const file = fs.readFileSync(`test/fixtures/speech/${name}.wav`), data = file.indexOf('data') + 8;
    return Float32Array.from({ length: (file.length - data) >> 1 }, (_, index) => file.readInt16LE(data + index * 2) / 0x8000);
}
