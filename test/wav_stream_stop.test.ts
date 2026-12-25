import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WavStreamPlayer } from '../src/services/audio/wavStreamPlayer';
import { appSound } from '../src/services/audio/appSound';

/** Read aloud is stopped while a part is still decoded. */
test('a part that is decoded after the stop is no sound of the App', async () => {
    let decoded = () => {}, started = 0;
    (globalThis as any).AudioContext = class {
        currentTime = 0; destination = {};
        decodeAudioData() { return new Promise(done => { decoded = () => done({ duration: 1 }); }); }
        createBufferSource() { return { connect() {}, start() { started++; }, stop() {} }; }
        async close() {}
    };
    const player = new WavStreamPlayer();
    player.push('AAAA');
    await new Promise(done => setTimeout(done, 5));
    player.stop();
    decoded();
    await new Promise(done => setTimeout(done, 5));
    assert.deepEqual([started, appSound.on], [0, false]);
});
