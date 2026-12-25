import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { clipFacts, clipForm, clipPictures, clipSeconds, soundForm, spread, type ClipModel } from '../src/features/chat/capture/clipPlan.ts';
import { clipFile, serializeForModel } from '../src/features/chat/capture/clipParts.ts';
import { cutWav, wordsOf } from '../src/features/chat/capture/clipSound.ts';
import { useClipSetting } from '../src/features/chat/capture/clipSetting.ts';
import { recordClip, type CaptureMode } from '../src/features/chat/capture/nativeCapture.ts';
import { useCapture } from '../src/features/chat/capture/useCapture.ts';
import { useChatStore } from '../src/store/chat/useChatStore.ts';
import { toWindowMessage } from '../src/features/chat/utils/toWindowMessage.ts';
import { chatStorageManager } from '../src/services/storage/ChatStorageManager.ts';
import { toast } from '../packages/ui/src/feedback/index.ts';
import { fakeCapture, wav, type FakeCapture } from './helpers/fakeCapture.ts';

// Bundle with the hook runtime (test/README.md, "Screen capture").

class BrowserFileReader {
    result: string | null = null;
    onload: (() => void) | null = null;
    onerror: ((error: unknown) => void) | null = null;
    async readAsDataURL(blob: Blob) {
        this.result = `data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString('base64')}`;
        this.onload?.();
    }
}
Object.defineProperty(globalThis, 'FileReader', { value: BrowserFileReader, configurable: true });

const local: ClipModel = { pictures: true, videoFormats: [], context: 32_768 };
const withPackage: ClipModel = { ...local, videoFormats: ['mkv', 'mp4'], context: 65_536 };
const cloud: ClipModel = { pictures: true, videoFormats: [], context: 200_000 };
const blind: ClipModel = { pictures: false, videoFormats: [], context: 32_768 };

test('the form of a clip for each kind of model', () => {
    const table: [string, ClipModel, number, number, string | null][] = [
        ['installed, no media package', local, 12, 1000, 'pictures'],
        ['installed, media package', withPackage, 12, 1000, 'mp4'],
        ['the last length with 16 pictures in it', withPackage, 15, 1000, 'mp4'],
        ['a 17th picture is an error in the Engine', withPackage, 16, 1000, 'pictures'],
        ['more pictures than the context holds', { ...withPackage, context: 8192 }, 12, 1000, 'pictures'],
        ['short enough for the small context', { ...withPackage, context: 8192 }, 1.5, 1000, 'mp4'],
        ['package without mp4', { ...withPackage, videoFormats: ['webm'] }, 5, 1000, 'pictures'],
        ['larger than the file limit', { ...withPackage, maxFileBytes: 999 }, 5, 1000, 'pictures'],
        ['connection', cloud, 25, 1000, 'pictures'],
        ['reads no pictures', blind, 5, 1000, null],
        ['reads no pictures, with the package', { ...blind, videoFormats: ['mp4'] }, 5, 1000, null],
    ];
    for (const [name, model, seconds, bytes, form] of table) assert.equal(clipForm({ seconds, bytes }, model), form, name);
});

test('the longest recording follows the context and the setting', () => {
    assert.deepEqual([2048, 8192, 32_768, 200_000, undefined].map(context => [clipPictures({ ...local, context }), clipSeconds({ ...local, context }, 30)]),
        [[1, 4], [2, 8], [10, 30], [16, 30], [10, 30]]);
    assert.equal(clipSeconds(cloud, 60), 60);
    assert.equal(clipSeconds(cloud, 10), 10);
    // Without a limit of the user's own the model alone decides
    assert.deepEqual([2048, 8192, 32_768, 200_000].map(context => clipSeconds({ ...local, context }, null)), [4, 8, 40, 64]);
    assert.equal(useClipSetting.getInitialState().longest, null, 'as long as the model allows');
});

test('pictures left out are left out evenly', () => {
    const all = Array.from({ length: 16 }, (_, i) => i);
    assert.deepEqual(spread(all, 4), [0, 5, 10, 15]);
    assert.deepEqual(spread(all, 16), all);
    assert.deepEqual(spread(all, 1), [15]);
    assert.deepEqual(spread([], 3), []);
});

test('video, sound and context come from the Engine plan, and may be missing', () => {
    assert.deepEqual(clipFacts({ execution_plan: { context_window: 8192 }, model_info: { attachment_processing: [{ input: 'video', formats: ['mp4'] }] } }), { context: 8192, videoFormats: ['mp4'], sound: false });
    assert.deepEqual(clipFacts({ model_info: {} }), { context: undefined, videoFormats: [], sound: false });
    const inputs = (available: boolean) => clipFacts({ model_info: { inputs: [{ type: 'text', available: true }, { type: 'audio', available, formats: ['wav'] }] } }).sound;
    assert.deepEqual([inputs(true), inputs(false)], [true, false]);
    assert.deepEqual(clipFacts(null), { context: undefined, videoFormats: [], sound: false });
});

let fake: FakeCapture;
let said: string[] = [];
beforeEach(() => {
    fake = fakeCapture();
    said = [];
    (toast as any).error = (text: string) => { said.push(text); };
    (toast as any).info = (text: string) => { said.push(text); };
    useChatStore.setState({ activeSessionId: 'chat-a' });
    useClipSetting.setState({ longest: 30, microphone: true });
});

const staged = (file: File, extra = {}) => ({ id: file.name, name: file.name, size: file.size, type: file.type, file, ...extra }) as any;
const kinds = (parts: any[]) => parts.map(part => part.type);

test('one message with several files: each clip in the form of the model that answers', async () => {
    const clip = (await recordClip('area', 30, true))!;
    assert.equal(fake.held.size, 0, 'the native copy is freed as soon as it is read');
    const card = staged(clipFile(clip, 'Screen.mp4'), { seconds: 12 });
    const picture = staged(new File(['p'], 'a.png', { type: 'image/png' })), sound = staged(new File(['s'], 'b.wav', { type: 'audio/wav' }));

    const asPictures = await serializeForModel([card, picture, sound], ' What happens? ', local);
    assert.deepEqual(kinds(asPictures.parts), ['image_url', 'audio_url', 'text', ...Array(10).fill(['text', 'image_url']).flat(), 'text']);
    assert.equal(asPictures.parts[2].text, 'Screen recording of 12.0 seconds, as 10 pictures in order.\n');
    assert.equal(asPictures.parts[3].text, 'Picture 1, at 0.0 s:\n', 'a line of its own');
    assert.equal(asPictures.parts.at(-2)!.image_url!.url, `data:image/jpeg;base64,${Buffer.from([11]).toString('base64')}`, 'the end of the clip is there');
    assert.equal(asPictures.parts.at(-1)!.text, 'What happens?');
    assert.deepEqual(asPictures.attachmentsMeta.map(meta => meta.name), ['a.png', 'b.wav', 'Screen.mp4']);

    // Another model is chosen before Send: the same card, another form
    const asVideo = await serializeForModel([card, picture], '', withPackage);
    assert.deepEqual(kinds(asVideo.parts), ['image_url', 'video_url']);
    assert.equal(asVideo.parts[1].video_url!.url, 'data:video/mp4;base64,CQk=');
    await assert.rejects(serializeForModel([card], '', blind), /reads no pictures/);
});

test('a message without a recording is serialized as before', async () => {
    const upload = staged(new File(['v'], 'own.mp4', { type: 'video/mp4' }));
    assert.deepEqual(kinds((await serializeForModel([upload], 'Hi', local)).parts), ['video_url', 'text']);
});

test('a sent recording keeps its film and length for the chat history', async () => {
    const card = staged(clipFile((await recordClip('area', 30, true))!, 'Screen.mp4'), { seconds: 12 });
    const { parts, attachmentsMeta } = await serializeForModel([card], 'x', local);
    const reloaded = JSON.parse(JSON.stringify({ sender: 'user', text: 'x', parts, attachments: attachmentsMeta }));
    const [shown] = toWindowMessage(reloaded, 0, { streaming: false }).attachments!;
    assert.deepEqual([shown.previewUrl, shown.seconds, shown.type], ['data:video/mp4;base64,CQk=', 12, 'video/mp4']);
});

const MENU = ['upload', 'skills', 'settings'].map(id => ({ id, label: id }));
async function mounted(model: ClipModel = local) {
    const got: { files: File[]; extra: any }[] = [];
    const composer: any = { current: { stageFiles: (files: File[], extra: any) => got.push({ files, extra }), focus() { } } };
    const view = (React as any).mount(() => useCapture(composer, model));
    await settle();
    const rows = () => view.out?.(MENU) ?? MENU;
    const click = async () => { rows().find((row: any) => row.id === 'capture_screen').onSelect(); await settle(); };
    return { got, composer, view, rows, click, pick: async (take: 'screenshot' | 'record' | null, mode: CaptureMode = 'area') => { fake.choice = take && { take, mode }; await click(); } };
}
const settle = async () => { for (let i = 0; i < 20; i++) await new Promise(done => setImmediate(done)); };
/** A promise the test opens later. */
function gate() {
    let open = () => { };
    const wait = new Promise<void>(done => { open = done; });
    return { open, wait: () => wait };
}

// First: what the machine can do is asked once per App start, so later tests keep this answer
test('one row stands behind Upload', async () => {
    const { rows } = await mounted();
    assert.deepEqual(rows().map((row: any) => row.id), ['upload', 'capture_screen', 'skills', 'settings']);
    assert.ok(rows().every((row: any) => !row.disabled && !row.hint));
});

test('a model without pictures: the row is off, with one sentence', async () => {
    const [, row] = (await mounted(blind)).rows();
    assert.equal(row.disabled, true);
    assert.match(row.hint, /reads no pictures/);
});

test('a screenshot is attached at once; a clip with its length, and for no longer than the model takes', async () => {
    const { got, pick } = await mounted({ ...local, context: 8192, maxFileBytes: 5000 });
    await pick('screenshot');
    assert.deepEqual(fake.calls.find(call => call.command === 'capture_choose'), { command: 'capture_choose', options: { record: true, seconds: 8, microphone: true } });
    assert.equal(got[0].files[0].type, 'image/png');
    assert.equal(got[0].extra.seconds, undefined);
    await pick('record');
    assert.equal(got[1].files[0].type, 'video/mp4');
    assert.equal(got[1].extra.seconds, 12);
    assert.deepEqual(fake.calls.find(call => call.command === 'capture_record')!.options, { max_seconds: 8, microphone: true });
    assert.equal(fake.calls.find(call => call.command === 'capture_take')!.options.max_bytes, 5000);
});

test('every mode of the bar reaches the native part, for a picture and for a video', async () => {
    const { got, pick } = await mounted();
    for (const mode of ['area', 'window', 'screen', 'free'] as const) await pick('screenshot', mode);
    for (const mode of ['area', 'window', 'screen'] as const) await pick('record', mode);
    const sent = (command: string) => fake.calls.filter(call => call.command === command).map(call => call.mode);
    assert.deepEqual(sent('capture_screenshot'), ['area', 'window', 'screen', 'free']);
    assert.deepEqual(sent('capture_record'), ['area', 'window', 'screen']);
    assert.equal(got.length, 7);
    // The bar does not offer it; asked for all the same, the user reads why and nothing is attached
    await pick('record', 'free');
    assert.deepEqual(said, ['A video is always a rectangle. Choose an area, a window or the full screen.']);
    assert.equal(got.length, 7);
});

test('a closed bar, a cancel or an error at any step attaches nothing and leaves no clip behind', async () => {
    const { got, pick } = await mounted();
    await pick(null);
    assert.ok(!fake.calls.some(call => ['capture_screenshot', 'capture_record'].includes(call.command)));
    fake.screenshot = 'cancel'; fake.record = 'cancel';
    await pick('screenshot'); await pick('record');
    assert.deepEqual(said, [], 'the user cancelled: nothing to say');
    fake.screenshot = { error: 'A capture is already running.' };
    await pick('screenshot');
    fake.record = { seconds: 5, mp4: new Uint8Array([1]), pictures: [] }; fake.takeError = 'The clip is too large.';
    await pick('record');
    assert.deepEqual(said, ['A capture is already running.', 'The clip is too large.']);
    assert.equal(got.length, 0);
    assert.equal(fake.held.size, 0);
});

test('the capture goes to the chat that is open when it is done, in the form its model allows', async () => {
    const first = await mounted({ ...local, context: 8192 });
    const bar = gate();
    fake.whileOpen = bar.wait;
    await first.pick('record');
    first.view.unmount();
    const second = await mounted(cloud);
    assert.ok(!fake.calls.some(call => call.command === 'capture_stop'), 'the bar stays open');
    bar.open();
    await settle();
    assert.deepEqual([first.got.length, second.got.length], [0, 1]);
    assert.deepEqual(fake.calls.find(call => call.command === 'capture_record')!.options, { max_seconds: 30, microphone: true }, 'the limit of the model that is chosen now, not the one the bar showed');
    assert.equal(fake.calls.find(call => call.command === 'capture_choose')!.options.seconds, 8);
});

test('done while no chat is open: it waits for the next one, and is attached once', async () => {
    const first = await mounted();
    const area = gate();
    fake.during = area.wait;
    await first.pick('screenshot');
    first.view.unmount();
    area.open();
    await settle();
    assert.match(said[0], /Open a chat/);
    const second = await mounted();
    assert.equal(second.got.length, 1);
    second.view.unmount();
    assert.equal((await mounted()).got.length, 0);
});

test('the row again closes the bar, but never touches a running recording', async () => {
    const { got, click, pick } = await mounted();
    const bar = gate();
    fake.whileOpen = bar.wait;
    await pick(null);
    await click();
    assert.deepEqual(fake.calls.at(-1), { command: 'capture_stop', cancel: true });
    bar.open();
    await settle();
    fake.whileOpen = undefined;
    const film = gate();
    fake.during = film.wait;
    await pick('record');
    const calls = fake.calls.length;
    await click();
    assert.equal(fake.calls.length, calls);
    film.open();
    await settle();
    assert.equal(got.length, 1);
});

// ---- Sound

const TWO = { wav: wav(12), spoken: [{ start: 3.2, end: 4 }, { start: 9.5, end: 11 }] };
const heardClip = async (sound = TWO) => {
    fake.record = { ...(fake.record as any), sound };
    return staged(clipFile((await recordClip('area', 30, true))!, 'Screen.mp4'), { seconds: 12, sound: true });
};
const never = async (): Promise<string> => { throw new Error('the sound must not be sent to speech recognition'); };
const texts = (parts: any[]) => parts.filter(part => part.type === 'text').map(part => part.text.trimEnd());

test('how sound reaches each kind of model', () => {
    assert.deepEqual([{ ...local, sound: true, speechToText: true }, { ...local, sound: true }, { ...local, speechToText: true }, local].map(soundForm), ['sound', 'sound', 'words', 'none']);
});

test('a model that takes sound gets it: inside the MP4, or beside the pictures', async () => {
    const card = await heardClip();
    const video = await serializeForModel([card], 'x', { ...withPackage, sound: true }, never);
    assert.deepEqual(video.parts[0], { type: 'video_url', video_url: { url: 'data:video/mp4;base64,CQk=', include_audio: true } });
    const pictures = await serializeForModel([card], 'x', { ...cloud, sound: true }, never);
    assert.deepEqual(kinds(pictures.parts).slice(-4), ['image_url', 'text', 'audio_url', 'text']);
    const sent = (pictures.parts.at(-2) as any).audio_url.url;
    assert.ok(sent.startsWith('data:audio/wav;base64,'));
    assert.deepEqual(new Uint8Array(Buffer.from(sent.split(',')[1], 'base64')), TWO.wav);
    for (const made of [video, pictures]) assert.deepEqual([made.notice, made.attachmentsMeta[0].note], [undefined, 'With sound']);
});

test('any other model gets the words, each before the picture that comes after it', async () => {
    const card = await heardClip();
    const lengths: number[] = [];
    const listen = async (file: string) => {
        const data = Buffer.from(file.split(',')[1], 'base64');
        assert.equal(data.readUInt32LE(40), data.length - 44, 'a whole WAV of its own');
        lengths.push((data.length - 44) / 32_000);
        return [' Open the menu. ', 'Then save.'][lengths.length - 1];
    };
    const model = { ...cloud, speechToText: true };
    const made = await serializeForModel([card], 'x', model, listen);
    assert.deepEqual(lengths.map(length => Number(length.toFixed(2))), [0.8, 1.5], 'only what was spoken');
    const all = texts(made.parts);
    assert.deepEqual([all[all.indexOf('Said at 3.2 s: Open the menu.') + 1], all[all.indexOf('Said at 9.5 s: Then save.') + 1]], ['Picture 5, at 4.0 s:', 'Picture 11, at 10.0 s:']);
    assert.deepEqual([made.notice, made.attachmentsMeta[0].note], [undefined, 'Sound as text']);
    assert.ok(!made.parts.some(part => part.type === 'audio_url'));
    // A video for a model without sound: the Engine would refuse include_audio; the words follow it
    const video = await serializeForModel([card], 'x', { ...withPackage, speechToText: true }, never);
    assert.deepEqual(video.parts[0], { type: 'video_url', video_url: { url: 'data:video/mp4;base64,CQk=' } });
    assert.deepEqual(texts(video.parts), ['Said at 3.2 s: Open the menu.', 'Said at 9.5 s: Then save.', 'x'], 'heard once, used again');
});

test('without a speech model the pictures go, the user reads why, and the model knows that sound is missing', async () => {
    const made = await serializeForModel([await heardClip()], 'x', local, never);
    assert.match(made.notice!, /does not take sound/);
    assert.equal(kinds(made.parts).filter(kind => kind === 'image_url').length, 10);
    assert.deepEqual(texts(made.parts).slice(-2), ['The recording has sound that is not part of this message.', 'x']);
    assert.equal(made.attachmentsMeta[0].note, 'Sound not sent');
});

test('failed or endless speech recognition never holds the message back', async () => {
    const model = { ...cloud, speechToText: true };
    const failed = await serializeForModel([await heardClip()], 'x', model, async () => { throw new Error('500'); });
    assert.match(failed.notice!, /could not be turned into text/);
    assert.equal(kinds(failed.parts).filter(kind => kind === 'image_url').length, 12);
    assert.deepEqual([texts(failed.parts).at(-2), failed.attachmentsMeta[0].note], ['The recording has sound that is not part of this message.', 'Sound not sent']);
    let calls = 0;
    const half = await serializeForModel([await heardClip()], 'x', model, async () => { if (calls++) throw new Error('500'); return 'Open the menu.'; });
    assert.match(half.notice!, /^Only a part/);
    assert.deepEqual([texts(half.parts).includes('Said at 3.2 s: Open the menu.'), texts(half.parts).at(-2)], [true, 'Only a part of what was said in the recording is in this message.']);
    let stopped = false;
    const endless = await wordsOf({ wav: new Blob([TWO.wav]), spoken: TWO.spoken }, (_, signal) => new Promise(() => signal.addEventListener('abort', () => { stopped = true; })), 30);
    assert.deepEqual([endless, stopped], [{ words: [], complete: false }, true]);
});

test('a recording in which nobody was heard adds nothing, for every model', async () => {
    const card = staged(clipFile((await recordClip('area', 30, true))!, 'Screen.mp4'), { seconds: 12, sound: false });
    assert.ok(!fake.calls.some(call => call.command === 'capture_take' && call.options.as === 'sound'));
    for (const model of [local, { ...local, speechToText: true }, { ...withPackage, sound: true }, { ...cloud, sound: true }]) {
        const made = await serializeForModel([card], 'x', model, never);
        assert.ok(!made.parts.some(part => part.type === 'audio_url' || (part.type === 'video_url' && part.video_url.include_audio !== undefined)));
        assert.ok(!texts(made.parts).some(text => /sound|Said/.test(text)));
        assert.deepEqual([made.notice, made.attachmentsMeta[0].note], [undefined, 'No sound']);
    }
    // Sound without a word in it: speech recognition finds nothing, and nothing is made up
    const hum = await serializeForModel([await heardClip()], 'x', { ...local, speechToText: true }, async () => ' ');
    assert.ok(!texts(hum.parts).some(text => /Said/.test(text)));
    assert.equal(hum.attachmentsMeta[0].note, 'No sound');
});

test('a part of a WAV is a whole WAV', async () => {
    const cut = new DataView(await (await cutWav(new Blob([wav(2)], { type: 'audio/wav' }), 0.5, 9)).arrayBuffer());
    assert.deepEqual([cut.byteLength, cut.getUint32(4, true), cut.getUint32(40, true), cut.getInt16(44, true)], [44 + 48_000, 36 + 48_000, 48_000, 1000]);
});

test('the microphone is on at first, and as it was left the next time', async () => {
    assert.equal(useClipSetting.getInitialState().microphone, true);
    const { got, pick } = await mounted();
    const asked = () => fake.calls.filter(call => call.command === 'capture_choose').at(-1)!.options.microphone;
    const recorded = () => fake.calls.filter(call => call.command === 'capture_record').at(-1)!.options.microphone;
    // Off in the bar, and on again while recording: the clip began without sound, and the next bar opens with it on
    fake.whileOpen = () => fake.switchMicrophone(false);
    fake.choice = { take: 'record', mode: 'area', microphone: false };
    fake.during = () => fake.switchMicrophone(true);
    await pick('record');
    assert.deepEqual([asked(), useClipSetting.getState().microphone], [true, true]);
    fake.during = undefined;
    // Off and then closed: also remembered
    await pick(null);
    fake.whileOpen = undefined;
    await pick('record');
    assert.deepEqual([asked(), recorded(), useClipSetting.getState().microphone], [false, false, false]);
    assert.equal(got.length, 2);
});

test('a recording whose microphone failed is kept, and the user reads one sentence', async () => {
    const { got, pick } = await mounted();
    const notice = 'No microphone was found, so the recording has no sound.';
    fake.record = { ...(fake.record as any), notice };
    await pick('record');
    assert.deepEqual([got.length, got[0].extra, said], [1, { seconds: 12, sound: false }, [notice]]);
    fake.record = { ...(fake.record as any), notice: undefined, sound: TWO };
    await pick('record');
    assert.deepEqual([got[1].extra, said.length], [{ seconds: 12, sound: true }, 1]);
});

test('a private chat writes nothing of a recording; a normal chat saves it like any sent file', async () => {
    const saved: any[] = [];
    for (const name of Object.getOwnPropertyNames(Object.getPrototypeOf(chatStorageManager))) {
        if (name !== 'constructor' && typeof (chatStorageManager as any)[name] === 'function') (chatStorageManager as any)[name] = async (...args: any[]) => { saved.push([name, JSON.stringify(args)]); };
    }
    const { parts, attachmentsMeta } = await serializeForModel([staged(clipFile((await recordClip('area', 30, true))!, 'Recording.mp4'), { seconds: 12 })], 'x', local);
    const send = async (id: string, isIncognito: boolean) => {
        saved.length = 0;
        useChatStore.setState({ activeSessionId: id, sessions: { [id]: { id, title: 't', messages: [], isIncognito } as any } });
        useChatStore.getState().addMessage(id, { sender: 'user', text: 'x', parts, attachments: attachmentsMeta } as any);
        await settle();
        assert.equal(useChatStore.getState().sessions[id].messages.length, 1);
        return saved.filter(([, args]) => args.includes('Recording.mp4') || args.includes('data:'));
    };
    assert.deepEqual(await send('private', true), []);
    assert.ok((await send('normal', false)).length > 0, 'the check sees a save');
});
