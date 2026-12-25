// Bundle with --alias:react=./test/helpers/hookReact (see test/README.md)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TurnDetector } from '../src/features/chat/call/turnDetector';
import { LOW } from '../src/services/audio/appSound';

/** The turn detector alone, on made-up signals of 20 ms, with an App whose voice gets quieter as in a call. */
const FRAME = 320, STEP = 20, TAIL = 400;
/** Words with short gaps, 0 to 1. */
const words = (ms: number, beat = 260) => ms % beat < beat * 0.7 ? 0.6 + 0.4 * Math.abs(Math.sin(ms / 90)) : 0.05;
const frame = (loud: number) => Int16Array.from({ length: FRAME }, (_, at) => Math.round((at % 2 ? 1 : -1) * loud * 0x7fff));

interface Scene {
    ms: number;
    /** Loudness of the App's voice at full volume; 0: silent. */
    app?: (ms: number) => number;
    /** How much of it the microphone hears, `late` ms later. */
    echo?: (ms: number) => number;
    late?: number;
    user?: (ms: number) => number;
    room?: number;
}
/** What the detector says, with the time. The scene ends for the App when the user has the turn. */
function play({ ms, app = () => 0, echo = () => 0, late = 60, user = () => 0, room = 0.002 }: Scene) {
    const detector = new TurnDetector(), heard: { type: string; at: number }[] = [], volume: number[] = [], loud: number[] = [];
    let low = false, over = Infinity;
    for (let at = 0; at < ms; at += STEP) {
        volume.push(low ? LOW : 1);
        loud.push(at < over ? app(at) * volume.at(-1)! : 0);
        const past = loud.length - 1 - Math.round(late / STEP), echoed = (loud[past] ?? 0) * echo(at);
        const played = Math.max(...loud.slice(-TAIL / STEP - 1));
        for (const event of detector.push(frame(Math.hypot(room, echoed, user(at))), at < over && app(at) > 0, played)) {
            heard.push({ type: event.type, at });
            if (event.type === 'maybe' || event.type === 'nothing') low = event.type === 'maybe';
            if (event.type === 'begin') { over = Math.min(over, at); low = false; }
        }
    }
    return { heard, count: (type: string) => heard.filter(event => event.type === type).length, first: (type: string) => heard.find(event => event.type === type)?.at ?? NaN };
}
const voice = (loud: number, from = 0, to = Infinity) => (ms: number) => ms >= from && ms < to ? words(ms - from, 310) * loud : 0;
const answer = (ms: number) => words(ms) * 0.12;

for (const strength of [0.05, 0.3, 0.7, 1.2]) test(`the App alone, ${strength} of its voice in the microphone: nobody talks`, () => {
    for (const late of [20, 100, 240]) assert.equal(play({ ms: 15_000, app: answer, echo: () => strength, late }).count('begin'), 0, `${late} ms late`);
});

test('the loudspeaker is turned up in the middle of an answer: still nobody talks, and the new loudness is learned', () => {
    const scene = play({ ms: 15_000, app: answer, echo: ms => ms < 4000 ? 0.1 : 0.6 });
    assert.equal(scene.count('begin'), 0);
    assert.ok(scene.heard.filter(event => event.type === 'maybe' && event.at > 9000).length <= 1, JSON.stringify(scene.heard));
});

for (const strength of [0, 0.05, 0.3, 0.5]) test(`a normal voice over an answer, ${strength} of it in the microphone: heard within 1.5 s`, () => {
    const scene = play({ ms: 8000, app: answer, echo: () => strength, user: voice(0.12, 3000, 6000) });
    assert.equal(scene.count('begin'), 1, JSON.stringify(scene.heard));
    assert.ok(scene.first('begin') >= 3000 && scene.first('begin') < 4500, JSON.stringify(scene.heard));
    assert.equal(scene.count('end'), 1);
});

test('"hmm" over an answer: quieter for a moment, not cut', () => {
    for (const ms of [250, 350, 400]) {
        const scene = play({ ms: 6000, app: answer, user: at => at >= 3000 && at < 3000 + ms ? 0.1 : 0 });
        assert.deepEqual([scene.count('begin'), scene.count('maybe'), scene.count('nothing')], [0, 1, 1], `${ms} ms`);
    }
});

test('a "hmm" and then a sentence at the beginning of the first answer: the sentence is heard', () => {
    // A signal of the App of 0.3 s ends shortly before or after the user asks, so it is measured with the user in it. The answer
    // begins at 3 s, with the "hmm" over it. Where the blocks of the echo begin is luck: every place is tried
    for (let end = 700; end <= 1300; end += STEP) {
        const detector = new TurnDetector(), heard: { type: string; at: number }[] = [], loud: number[] = [];
        const user = (at: number) => (at >= 1000 && at < 1600) || (at >= 3000 && at < 3200) || at >= 3600 ? 0.2 : 0;
        let low = false;
        for (let at = 0; at < 4300; at += STEP) {
            // Talking over the first sound stops it
            const on = at >= 3000 || (at >= end - 300 && at < end && !heard.length);
            loud.push(on ? 0.071 * (low ? LOW : 1) : 0);
            for (const { type } of detector.push(frame(Math.hypot(0.002, user(at))), on, Math.max(...loud.slice(-TAIL / STEP - 1)))) {
                low = type === 'maybe';
                heard.push({ type, at });
            }
        }
        const over = heard.filter(event => event.at >= 3000), what = `${end}: ${JSON.stringify(heard)}`;
        assert.deepEqual(over.map(event => event.type), ['maybe', 'nothing', 'maybe', 'begin'], what);
        assert.ok(over[3].at <= 3600 + 500, what);
    }
});

test('a user who talks over every answer at once is heard in each of them', () => {
    const detector = new TurnDetector(), begins: number[] = [];
    for (let turn = 0; turn < 6; turn++) {
        // The answer begins, the user talks 100 ms later, and it is over when the user has the turn
        let on = true, low = false;
        const loud: number[] = [];
        for (let at = 0; at < 4000; at += STEP) {
            loud.push(on ? answer(at) * (low ? LOW : 1) : 0);
            for (const { type } of detector.push(frame(Math.hypot(0.002, voice(0.15, 100, 2500)(at))), on, Math.max(...loud.slice(-TAIL / STEP - 1)))) {
                if (type === 'maybe' || type === 'nothing') low = type === 'maybe';
                if (type === 'begin') { begins.push(turn); on = false; }
            }
        }
    }
    assert.deepEqual(begins, [0, 1, 2, 3, 4, 5]);
});

test('a loud fan from the first moment is a noise, not a turn; the user is heard over it', () => {
    for (const room of [0.03, 0.058]) {
        const scene = play({ ms: 9000, room, user: voice(0.35, 4000, 6500) });
        assert.deepEqual(scene.heard.map(event => event.type), ['begin', 'noise', 'begin', 'end'], `${room}: ${JSON.stringify(scene.heard)}`);
    }
});

test('typing is nobody who talks', () => {
    assert.equal(play({ ms: 10_000, user: ms => ms > 1000 && ms % 140 < 40 ? 0.3 : 0 }).count('begin'), 0);
});

test('a pause to think of 0.6 s stays in the turn, and a turn of 55 s is one', () => {
    assert.deepEqual(play({ ms: 8000, user: ms => voice(0.1, 1000, 3000)(ms) + voice(0.1, 3600, 6000)(ms) }).heard.map(event => event.type), ['begin', 'end']);
    assert.deepEqual(play({ ms: 60_000, user: voice(0.1, 1000, 56_000) }).heard.map(event => event.type), ['begin', 'end']);
});
