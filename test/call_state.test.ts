import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_CALL, nextCall, type CallEvent, type CallState } from '../src/features/chat/utils/callState';

const run = (events: CallEvent[], from: CallState = NO_CALL) => events.reduce(nextCall, from);
const ready = run([{ type: 'start' }, { type: 'connected', at: 100 }]);

test('a call is open only after the Engine answered', () => {
    assert.equal(run([{ type: 'start' }]).phase, 'starting');
    assert.equal(run([{ type: 'start' }]).connectedAt, null);
    assert.deepEqual(ready, { phase: 'ready', note: null, connectedAt: 100, turnAt: null, muted: false });
    // A reply without a start (the chat was changed meanwhile) opens nothing
    assert.equal(run([{ type: 'connected', at: 1 }]), NO_CALL);
});

test('a refused start says why, and closing it leaves no call', () => {
    const note = { title: 'Calls need a newer Engine' };
    const blocked = run([{ type: 'start' }, { type: 'blocked', note }]);
    assert.equal(blocked.phase, 'blocked');
    assert.equal(blocked.note, note);
    assert.equal(blocked.connectedAt, null);
    assert.equal(run([{ type: 'talk', at: 5 }], blocked), blocked);
    assert.equal(run([{ type: 'close' }], blocked), NO_CALL);
    assert.equal(run([{ type: 'start' }], blocked).phase, 'starting');
});

test('one turn: talk, send, words, answer, voice, listen again', () => {
    const phases: unknown[] = [];
    let state = ready;
    for (const event of [{ type: 'talk', at: 200 }, { type: 'send' }, { type: 'transcript' }, { type: 'answer' }, { type: 'audio' }, { type: 'listen' }] as CallEvent[]) {
        state = nextCall(state, event);
        phases.push(state.phase);
    }
    assert.deepEqual(phases, ['listening', 'transcribing', 'thinking', 'voicing', 'speaking', 'ready']);
    assert.equal(state.connectedAt, 100);
});

test('cancel drops the recording; stop ends the answer; talking over an answer records', () => {
    const talking = run([{ type: 'talk', at: 1 }], ready);
    assert.equal(run([{ type: 'cancel' }], talking).phase, 'ready');
    const speaking = run([{ type: 'send' }, { type: 'transcript' }, { type: 'answer' }, { type: 'audio' }], talking);
    assert.equal(run([{ type: 'stopped' }], speaking).phase, 'ready');
    assert.equal(run([{ type: 'talk', at: 9 }], speaking).phase, 'listening');
});

test('a late event of the turn before changes nothing', () => {
    const talking = run([{ type: 'talk', at: 1 }], ready);
    for (const event of [{ type: 'transcript' }, { type: 'answer' }, { type: 'audio' }] as CallEvent[]) {
        assert.equal(nextCall(ready, event), ready);
        assert.equal(nextCall(talking, event), talking);
    }
    assert.equal(nextCall(ready, { type: 'send' }), ready);
});

test('pause and a lost Engine take no talk until they are over', () => {
    const paused = run([{ type: 'pause' }], ready);
    assert.equal(paused.phase, 'paused');
    assert.equal(run([{ type: 'talk', at: 1 }], paused), paused);
    assert.equal(run([{ type: 'resume' }], paused).phase, 'ready');
    const lost = run([{ type: 'lost' }], ready);
    assert.equal(run([{ type: 'talk', at: 1 }], lost), lost);
    assert.equal(run([{ type: 'restored', to: 'ready' }], lost).phase, 'ready');
    // The Engine went on answering meanwhile
    assert.equal(run([{ type: 'restored', to: 'speaking' }], lost).phase, 'speaking');
});

test('the microphone off: the answer goes on, and a call that waits is shown as paused', () => {
    const speaking = run([{ type: 'talk', at: 1 }, { type: 'send' }, { type: 'transcript' }, { type: 'answer' }, { type: 'audio' }, { type: 'mute' }], ready);
    assert.deepEqual([speaking.phase, speaking.muted], ['speaking', true]);
    const waiting = run([{ type: 'listen' }], speaking);
    assert.deepEqual([waiting.phase, waiting.muted], ['paused', true]);
    // The result of an agent, an outage, and the microphone on again
    assert.equal(run([{ type: 'report' }, { type: 'audio' }], waiting).phase, 'speaking');
    assert.equal(run([{ type: 'lost' }, { type: 'restored', to: 'ready' }], waiting).phase, 'paused');
    assert.deepEqual([run([{ type: 'unmute' }], speaking).phase, run([{ type: 'unmute' }], waiting).phase, run([{ type: 'unmute' }], waiting).muted], ['speaking', 'ready', false]);
    // A lost microphone is a pause of the call itself: nothing comes before it is over
    assert.equal(run([{ type: 'pause' }, { type: 'report' }], waiting).phase, 'paused');
    assert.equal(run([{ type: 'mute' }]), NO_CALL);
});

test('an ended call stays ended until it is closed', () => {
    const ended = run([{ type: 'end', at: 5100 }], ready);
    assert.deepEqual([ended.phase, ended.connectedAt, ended.turnAt], ['ended', 100, 5100]);
    for (const event of [{ type: 'talk', at: 1 }, { type: 'listen' }, { type: 'audio' }, { type: 'connected', at: 1 }, { type: 'lost' }] as CallEvent[]) assert.equal(nextCall(ended, event), ended);
    assert.equal(run([{ type: 'close' }], ended), NO_CALL);
    const note = { title: 'The Engine closed the call' };
    assert.equal(run([{ type: 'end', at: 1, note }], ready).note, note);
    // Ended before the Engine answered: there was no call, so nothing says "Call ended"
    assert.equal(run([{ type: 'start' }, { type: 'end', at: 1 }]), NO_CALL);
});
