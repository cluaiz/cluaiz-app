import test from 'node:test';
import assert from 'node:assert/strict';
import { TurnDetector } from '../src/features/chat/call/turnDetector';
import { CallSounds, momentsBetween, type CallMoment, type CallScene } from '../src/features/chat/sounds/callSounds';
import { CALL_NOTES, CALL_VOLUME, type SynthNote } from '../src/services/sound/synthSounds';

const RATE = 16_000, scene = (over: Partial<CallScene> = {}): CallScene => ({ chatId: 'a', phase: 'ready', jobs: [], ...over });
const job = (id: string, status: 'working' | 'waiting' | 'done' | 'failed' | 'stopped', startedAt = Date.now()) => ({ id, status, startedAt });
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));

/** The notes as soundManager plays them (scheduleNotes): a sine with a rise of 8 ms and an exponential fall. */
function rendered(notes: SynthNote[], volume: number): Float32Array {
    const out = new Float32Array(RATE);
    for (const { freq, to, at, len, gain = 0.6 } of notes) {
        let turn = 0;
        for (let i = 0; i < len * RATE; i++) {
            const t = i / RATE, loud = t < 0.008 ? 0.0001 * (gain / 0.0001) ** (t / 0.008) : gain * (0.0001 / gain) ** ((t - 0.008) / (len - 0.008));
            turn += 2 * Math.PI * (to ? freq * (to / freq) ** (t / len) : freq) / RATE;
            out[Math.round(at * RATE) + i] += Math.sin(turn) * loud * volume;
        }
    }
    return out;
}

test('a microphone that hears a sound at full volume does not take it for the user', () => {
    for (const [name, notes] of Object.entries(CALL_NOTES)) {
        assert.ok(Math.max(...(notes as SynthNote[]).map(note => note.at + note.len)) <= 0.3, `${name} is longer than 300 ms`);
        for (const answering of [false, true]) {
            const detector = new TurnDetector(), quiet = new Int16Array(RATE).map(() => Math.round((Math.random() - 0.5) * 60));
            // App volume 100%, and no echo cancelling at all
            const sound = Int16Array.from(rendered(notes, 0.35 * CALL_VOLUME), value => Math.round(value * 0x7fff));
            const heard = [...detector.push(quiet, answering), ...detector.push(sound, answering), ...detector.push(quiet, answering)];
            assert.deepEqual(heard, [], `${name} answering=${answering}`);
        }
    }
    // The check itself hears: a tone as loud as that, held for half a second, is a voice
    const tone = Int16Array.from({ length: RATE / 2 }, (_, i) => Math.sin(i / 5) * 0.08 * 0x7fff), detector = new TurnDetector();
    detector.push(new Int16Array(RATE), false);
    assert.equal(detector.push(tone, false)[0]?.type, 'begin');
});

test('what happened between two pictures', () => {
    const now = Date.now(), between = (a: Partial<CallScene>, b: Partial<CallScene>) => momentsBetween(scene(a), scene(b), now);
    assert.deepEqual(between({ phase: 'starting' }, { phase: 'ready' }), ['call-start']);
    assert.deepEqual(between({ phase: 'speaking' }, { phase: 'ended' }), ['call-end']);
    assert.deepEqual(between({ phase: 'ready' }, { phase: null }), ['call-end']);
    assert.deepEqual(between({ phase: 'ended' }, { phase: null }), []);
    assert.deepEqual(between({ phase: 'ready' }, { phase: 'paused' }), ['microphone-off']);
    assert.deepEqual(between({ phase: 'paused' }, { phase: 'ready' }), ['microphone-on']);
    // Off while the answer is spoken: no second sound when the answer is over
    assert.deepEqual(between({ phase: 'speaking' }, { phase: 'speaking', muted: true }), ['microphone-off']);
    assert.deepEqual(between({ phase: 'speaking', muted: true }, { phase: 'paused', muted: true }), []);
    assert.deepEqual(between({ phase: 'paused', muted: true }, { phase: 'thinking', muted: true }), []);
    assert.deepEqual(between({ phase: 'thinking', muted: true }, { phase: 'thinking' }), ['microphone-on']);
    assert.deepEqual(between({ phase: 'starting' }, { phase: 'blocked' }), ['failed']);
    assert.deepEqual(between({ phase: 'ready' }, { phase: 'lost' }), ['failed']);
    assert.deepEqual(between({ phase: 'ready' }, { phase: 'ready', note: { title: 'x', failed: true } }), ['failed']);
    // The turns of a conversation make no sound
    for (const [a, b] of [['ready', 'listening'], ['listening', 'transcribing'], ['thinking', 'voicing'], ['voicing', 'speaking'], ['speaking', 'ready'], ['lost', 'ready']] as const) assert.deepEqual(between({ phase: a }, { phase: b }), []);
    assert.deepEqual(between({}, { jobs: [job('1', 'working')] }), ['agent-start']);
    assert.deepEqual(between({}, { jobs: [job('1', 'working', now - 60_000), job('2', 'done', now - 60_000)] }), [], 'agents of a chat that was opened');
    assert.deepEqual(between({ jobs: [job('1', 'working')] }, { jobs: [job('1', 'waiting')] }), ['asks']);
    assert.deepEqual(between({ jobs: [job('1', 'waiting')] }, { jobs: [job('1', 'working')] }), []);
    assert.deepEqual(between({ jobs: [job('1', 'working')] }, { jobs: [job('1', 'done')] }), ['agent-done']);
    assert.deepEqual(between({ jobs: [job('1', 'working')] }, { jobs: [job('1', 'stopped')] }), [], 'the user did it');
});

test('several moments give one sound, and none lies over a voice', async () => {
    const played: CallMoment[] = [], sounds = new CallSounds(moment => played.push(moment));
    sounds.see(scene());
    sounds.see(scene({ jobs: [job('1', 'working')] }));
    sounds.see(scene({ jobs: [job('1', 'working'), job('2', 'working')] }));
    await wait(220);
    assert.deepEqual(played.splice(0), ['agent-start']);
    // Two end and one asks while the answer is spoken: one sound after it, for what matters most
    sounds.see(scene({ phase: 'speaking', jobs: [job('1', 'working'), job('2', 'working')] }));
    sounds.see(scene({ phase: 'speaking', jobs: [job('1', 'done'), job('2', 'waiting')] }));
    await wait(220);
    assert.deepEqual(played, []);
    sounds.see(scene({ phase: 'ready', jobs: [job('1', 'done'), job('2', 'waiting')] }));
    await wait(220);
    assert.deepEqual(played.splice(0), ['asks']);
    // Another chat is opened
    sounds.see(scene({ chatId: 'b', phase: null, jobs: [job('9', 'working')] }));
    await wait(220);
    assert.deepEqual(played, []);
    sounds.see(scene({ chatId: 'b', phase: null, jobs: [job('9', 'done')] }));
    sounds.stop();
    await wait(220);
    assert.deepEqual(played, []);
});
