import { useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/styles/index.css';
import { ChatWindow } from '../../packages/ui/src/chat';
import { useVoiceCall } from '../../src/features/chat/hooks/useVoiceCall';
import { toWindowMessage } from '../../src/features/chat/utils/toWindowMessage';
import { chatStorageManager } from '../../src/services/storage/ChatStorageManager';
import { useChatStore } from '../../src/store/chat/useChatStore';
import { useConnectionStore } from '../../src/store/engine/useConnectionStore';

/**
 * A long call in a real browser, so many times faster than it is spoken (`speed`): the App's own call, chat store and
 * chat window. The microphone hands on as many samples as the whole call has, and the sound of the answers has all its
 * samples and is played faster. Run by long_call_browser.mjs, which reads the memory. `?rows` shows only the chat,
 * and `?sound` plays the same sound and makes the same samples without the App's call, so what the browser and this page need is seen alone.
 * `?no-draw` leaves the chat window out and `?no-check` the worker of the speech check.
 */
const query = new URLSearchParams(location.search), SPEED = Number(query.get('speed') ?? 20), CHAT = 'chat-a', RATE = 16_000, PART = 128, /** Seconds of a question, its answer and the pause behind it. */ TURN = 12;
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
useConnectionStore.setState({ protocol: 'http', host: location.hostname, port: Number(location.port) });

const createBuffer = BaseAudioContext.prototype.createBuffer;
BaseAudioContext.prototype.createBuffer = function (channels, length, rate) { return createBuffer.call(this, channels, length, rate * SPEED); };
/** The page puts the samples in, in the place of the device. */
let microphone: { onmessage: ((event: { data: Float32Array }) => void) | null } | undefined;
const Worklet = window.AudioWorkletNode;
window.AudioWorkletNode = class extends Worklet { constructor(context: BaseAudioContext, name: string, options?: AudioWorkletNodeOptions) { super(context, name, options); Object.defineProperty(this, 'port', { value: microphone = { onmessage: null } }); } };
navigator.mediaDevices.getUserMedia = async () => new AudioContext().createMediaStreamDestination().stream;

if (query.has('no-check')) window.Worker = class { constructor() { throw Error('left out'); } } as never;

let call: ReturnType<typeof useVoiceCall>, heard = 0;
const setup = { privateChat: false, chatModel: 'chat', sttModel: 'stt', ttsModel: 'tts', isCloud: () => false };
function Page() {
    const rows = useChatStore(state => state.sessions[CHAT]?.messages);
    call = useVoiceCall({ chatId: CHAT, setup, handsFree: true });
    const messages = useMemo(() => (rows ?? []).map((row, at) => toWindowMessage(row, at, { streaming: Boolean(row.live) })), [rows]);
    return <div style={{ height: 800, width: 900 }}>{!query.has('no-draw') && <ChatWindow messages={messages} onSend={() => {}} call={call} />}</div>;
}

/** So many samples of the sound, or silence, at the speed of the call. The page stays free between them. */
async function hears(sound: Float32Array | number) {
    const length = typeof sound === 'number' ? sound : sound.length, began = performance.now();
    for (let at = 0; at < length; at += PART) {
        // A little noise: a room is never quite silent
        microphone?.onmessage?.({ data: typeof sound === 'number' ? Float32Array.from({ length: PART }, () => (Math.random() - 0.5) * 0.002) : sound.slice(at, at + PART) });
        heard += PART;
        const ahead = (at + PART) / RATE / SPEED * 1000 - (performance.now() - began);
        if (ahead > 8 || at % (PART * 32) === 0) await wait(Math.max(0, ahead));
    }
}

const state = { phase: () => call.phase, note: () => call.note?.title, minutes: () => heard / RATE / 60, rows: () => useChatStore.getState().sessions[CHAT].messages.length, turns: 0, late: 0, /** Together (ms). */ took: 0,
    async start() {
        const file = await (await fetch('./speech/en-sentence.wav')).arrayBuffer(), said = Float32Array.from(new Int16Array(file.slice(44)), sample => sample / 0x8000);
        call.onStart();
        while (call.phase !== 'ready') { if (call.phase === 'blocked') throw Error(`blocked: ${call.note?.title} ${call.note?.hint}`); await wait(20); }
        void (async () => {
            while (!state.stopped) {
                const before = state.rows(), from = heard, began = performance.now();
                await hears(said);
                await hears(RATE);
                // The Engine, the log and the speaker have their own time; the samples of the rest of the turn come after it
                while ((state.rows() < before + 2 || call.phase !== 'ready') && !state.stopped) { if (performance.now() - began > 15_000) { state.late++; break; } await hears(PART * 4); await wait(20); }
                state.turns++;
                state.took += performance.now() - began;
                // The room still has the answer for 0.4 s
                await wait(450);
                await hears(Math.max(RATE, RATE * TURN - (heard - from)));
            }
        })();
    },
    /** The sound of a call without the call: three parts for each answer, as `CallPlayer` plays them. */
    async sound() {
        const file = await (await fetch('./speech/en-sentence.wav')).arrayBuffer(), said = Float32Array.from(new Int16Array(file.slice(44)), sample => sample / 0x8000);
        const context = new AudioContext(), meter = context.createAnalyser();
        meter.connect(context.destination);
        void (async () => {
            while (!state.stopped) {
                const from = heard, began = performance.now();
                await hears(said);
                let at = context.currentTime + 0.06, ended: Promise<unknown> = Promise.resolve();
                for (let part = 0; part < 3; part++) {
                    const buffer = context.createBuffer(1, 32_000, RATE), channel = buffer.getChannelData(0), source = context.createBufferSource();
                    for (let i = 0; i < channel.length; i++) channel[i] = Math.sin(i / 8) * 0.1;
                    source.buffer = buffer; source.connect(meter); source.start(at); at += buffer.duration;
                    ended = new Promise(done => { source.onended = done; });
                }
                await ended;
                state.turns++;
                state.took += performance.now() - began;
                await wait(450);
                await hears(Math.max(RATE, RATE * TURN - (heard - from)));
            }
        })();
    },
    stopped: false,
    async end() { state.stopped = true; await wait(1500); call.onEnd?.(); await wait(6000); } };
// The App reads its list of chats before it saves one
await chatStorageManager.loadSessionsIndex();
useChatStore.setState({ activeSessionId: CHAT, sessions: { [CHAT]: { id: CHAT, title: 'Long call', messages: [], hasOlderMessages: undefined, createdAt: 0, updatedAt: 0 } as never } });
if (query.has('rows')) void useChatStore.getState().loadMessages(CHAT).then(async () => { while (useChatStore.getState().sessions[CHAT].hasOlderMessages) await useChatStore.getState().loadOlderMessages(CHAT); });
createRoot(document.getElementById('root')!).render(<Page />);
Object.assign(window, { longCall: state });
