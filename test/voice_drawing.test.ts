import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_VOICE_LOOK } from '../packages/ui/src/chat/voice/look';
import { HISTORY, WAVE } from '../packages/ui/src/chat/voice/renderer';
import { VOICE_FLOWS, sharesOf, writeWave, type VoiceFlow } from '../packages/ui/src/chat/voice/wave';

const STYLES = ['Silk', 'Bars'], silence = new Float32Array(HISTORY), loud = new Float32Array(HISTORY).fill(1);
const wave = (flow: VoiceFlow, history: Float32Array, seconds: number, style = 'Silk') => [...writeWave(new Float32Array(WAVE), style, sharesOf(flow), history, seconds)];
const most = (values: number[]) => Math.max(...values);

test('silence is flat while somebody could talk', () => {
    for (const flow of ['in', 'out', 'off'] as const) for (const style of STYLES) assert.equal(most(wave(flow, silence, 3, style)), 0, `${flow} ${style}`);
});

test('every busy state has a movement of its own', () => {
    const busy = ['link', 'write', 'work', 'make'] as const, pictures = busy.map(flow => wave(flow, silence, 1.3));
    busy.forEach((flow, i) => {
        const later = wave(flow, silence, 1.6);
        assert.ok(most(pictures[i]) > .1, `${flow} is seen`);
        assert.ok(most(pictures[i].map((high, at) => Math.abs(high - later[at]))) > .05, `${flow} moves`);
        for (const other of pictures.slice(i + 1)) assert.ok(most(pictures[i].map((high, at) => Math.abs(high - other[at]))) > .05, `${flow} is not the same as another one`);
    });
});

test('a sound of the answer starts in the middle, a sound of the user at both ends', () => {
    // It was heard for the last 0.2 seconds only
    const start = Float32Array.from({ length: HISTORY }, (_, i) => i < 6 ? 1 : 0);
    for (const style of STYLES) {
        const out = wave('out', start, 0, style), own = wave('in', start, 0, style), middle = WAVE / 2;
        assert.ok(out[middle] > .8 && out[0] < .05 && out[WAVE - 1] < .05, `out ${style}`);
        assert.ok(own[0] > own[middle] + .3 && own[WAVE - 1] > own[middle] + .3, `in ${style}`);
    }
});

test('no height is less than 0 or more than 1, also from one state into the next', () => {
    const all = Object.fromEntries(VOICE_FLOWS.map(flow => [flow, 1])) as Record<VoiceFlow, number>;
    for (const style of STYLES) for (let seconds = 0; seconds < 9; seconds += .13) {
        for (const high of [...VOICE_FLOWS.flatMap(flow => wave(flow, loud, seconds, style)), ...writeWave(new Float32Array(WAVE), style, all, loud, seconds)]) assert.ok(high >= 0 && high <= 1, `${style} ${seconds} ${high}`);
    }
});

/** A page with one plain canvas. */
async function drawing() {
    const paint = new Proxy({}, { get: (_, name) => name === 'getImageData' ? () => ({ data: [90, 90, 200, 255] }) : name === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
    const page = globalThis as Record<string, unknown>;
    page.window = { devicePixelRatio: 1 };
    page.getComputedStyle = () => ({ getPropertyValue: () => '#5a5ac8' });
    page.document = { hidden: false, createElement: () => ({ clientWidth: 400, clientHeight: 140, width: 0, height: 0, remove() {}, getContext: (kind: string) => kind === '2d' ? paint : null }) };
    const { VoiceDrawing } = await import('../packages/ui/src/chat/voice/VoiceDrawing');
    return new VoiceDrawing();
}
const moment = { look: DEFAULT_VOICE_LOOK, flow: 'out', level: .8, calm: false, place: { x: 0, y: 0, width: 400, height: 76, box: 400 } } as const;

test('a picture with an earlier time than the one before changes nothing', async () => {
    const voice = await drawing();
    voice.draw(moment, 5000, 32);
    const first = voice.shine;
    voice.draw(moment, 3000, 32);
    assert.ok(first > 0 && first <= .5);
    assert.equal(voice.shine, first);
});

test('the light rises with the voice and falls in silence', async () => {
    const voice = await drawing();
    let now = 1000;
    const run = (level: number, pictures: number) => { for (let i = 0; i < pictures; i += 1) voice.draw({ ...moment, level }, now += 32, 32); return voice.shine; };
    const quiet = run(0, 60), talking = run(.8, 30), after = run(0, 120);
    assert.ok(talking > quiet * 4, `${quiet} ${talking}`);
    assert.ok(after < talking / 4, `${talking} ${after}`);
    // The sound of a room without a voice
    assert.ok(Math.abs(run(.04, 120) - after) < .005);
});

/** Talks for so long (ms) into a new drawing, after a second of `before`, and gives the heights along the message box. `sound`: loudness at a time (ms). */
async function heights(sound: (at: number) => number, long: number, style = 'Silk', before = 0) {
    const voice = await drawing(), own = voice as unknown as { wave: Float32Array };
    let now = 1000;
    const draw = (level: number) => voice.draw({ ...moment, flow: 'in', level, look: { ...DEFAULT_VOICE_LOOK, style } }, now += 16, 16);
    for (let i = 0; i < 60; i += 1) draw(before);
    let highest = 0;
    for (let at = 0; at < long; at += 16) { draw(sound(at)); highest = Math.max(highest, own.wave[WAVE / 2]); }
    return { highest, last: [...own.wave] };
}
/** Words of a third of a second with a short gap between them. */
const words = (loudness: number) => (at: number) => at % 480 < 330 ? loudness : .02;

test('a voice at a third of the scale is drawn nearly as high as a loud one', async () => {
    for (const style of STYLES) {
        const normal = (await heights(words(.33), 3000, style)).highest, strong = (await heights(words(1), 3000, style)).highest;
        assert.ok(strong > .6, `${style} loud ${strong}`);
        assert.ok(normal > strong * .85, `${style} normal ${normal}, loud ${strong}`);
    }
});

test('the even noise of a room is nearly flat after a few seconds, and a voice over it is still seen', async () => {
    for (const noise of [.05, .08, .11]) {
        const { last } = await heights(() => noise, 6000, 'Silk', noise);
        assert.ok(most(last) < .06, `${noise} ${most(last)}`);
        const { highest } = await heights(at => at < 6000 ? noise : words(.33)(at) + noise, 8000);
        assert.ok(highest > .4, `voice over ${noise} ${highest}`);
    }
});

test('the first sound of the user is seen in the middle within 100 ms', async () => {
    for (const style of STYLES) for (const loudness of [.33, 1]) {
        const { last } = await heights(() => loudness, 100, style);
        assert.ok(last[WAVE / 2] > .1, `${style} ${loudness} ${last[WAVE / 2]}`);
    }
});
