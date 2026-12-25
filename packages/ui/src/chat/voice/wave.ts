import { HISTORY, WAVE } from './renderer';

/**
 * What the call does now; every one has its own movement along the message box.
 * `in`: the user can talk, all of it answers at once, and the sound runs on from both ends to the middle. `out`: the answer, from the middle to the ends.
 * `link`: connecting, two lights meet. `write`: the words are written down, pulses run to the right. `work`: thinking, one
 * light wanders. `make`: the voice is prepared, the light opens in the middle. `off`: nothing.
 */
export const VOICE_FLOWS = ['in', 'out', 'link', 'write', 'work', 'make', 'off'] as const;
export type VoiceFlow = typeof VOICE_FLOWS[number];
export const talks = (flow: VoiceFlow): boolean => flow === 'in' || flow === 'out';
/** How much of each movement is seen now, 0 to 1: one goes over into the next. */
export type VoiceShares = Record<VoiceFlow, number>;
export const sharesOf = (flow: VoiceFlow): VoiceShares => Object.fromEntries(VOICE_FLOWS.map(one => [one, one === flow ? 1 : 0])) as VoiceShares;

/** These show every single sound; the others get an even curve. */
const SHARP = new Set(['Bars', 'Dots']);
const REACH = 7, WEIGHTS = Array.from({ length: REACH * 2 + 1 }, (_, i) => Math.exp(-((i - REACH) ** 2) / 7)), WEIGHT = WEIGHTS.reduce((sum, weight) => sum + weight, 0);
const even = new Float32Array(HISTORY);
const bump = (distance: number, wide: number) => Math.exp(-((distance / wide) ** 2));

/** The height of the voice at WAVE places from the left end of the message box to the right one, 0 to 1. `history`: loudness, newest first. `since`: how far the next one is on its way, 0 to 1, so the wave runs evenly at any number of pictures a second. `shiver`: 1 to 0, a short quick trembling. */
export function writeWave(wave: Float32Array, style: string, shares: VoiceShares, history: Float32Array, seconds: number, since = 0, shiver = 0): Float32Array {
    const sharp = SHARP.has(style);
    for (let i = 0; i < HISTORY; i += 1) {
        if (sharp) { even[i] = history[i]; continue; }
        let sum = 0;
        for (let j = -REACH; j <= REACH; j += 1) sum += WEIGHTS[j + REACH] * history[Math.min(HISTORY - 1, Math.abs(i + j))];
        even[i] = sum / WEIGHT;
    }
    const before = (age: number) => { const at = Math.max(0, age - since), i = Math.floor(at); return even[i] + (even[i + 1] - even[i]) * (at - i); };
    const meet = (seconds * .5) % 1, near = 1 - meet * meet * (3 - 2 * meet), lit = Math.sin(Math.PI * Math.min(1, meet * 1.02)) ** .5;
    const wander = Math.sin(seconds * 1.35) * .78, open = .5 - .5 * Math.cos(seconds * 2.6);
    for (let i = 0; i < WAVE; i += 1) {
        const x = i / (WAVE - 1) * 2 - 1, far = Math.abs(x);
        let high = shares.out * before(far * 44) + shares.in * (.6 * before(0) + .4 * before((1 - far) * 15));
        if (shares.link > .01) high += shares.link * lit * (.42 * (bump(x - near, .13) + bump(x + near, .13)) + .2 * bump(x, .5) * (1 - near));
        if (shares.write > .01) { const run = (((x * 1.6 - seconds * 1.3) % 1) + 1) % 1 - .5; high += shares.write * .34 * bump(run, .17); }
        if (shares.work > .01) high += shares.work * (.4 * bump(x - wander, .2) + .1 * bump(x - wander, .55));
        if (shares.make > .01) high += shares.make * (.16 + .3 * open) * bump(x, .22 + .42 * open);
        if (shiver > .01) high += shiver * .3 * (.5 + .5 * Math.sin(x * 26 + Math.sin(seconds * 34) * 2.4)) * bump(x, .7);
        wave[i] = Math.min(1, high);
    }
    return wave;
}
