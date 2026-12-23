import { afterEach } from 'node:test';
import { mount } from './hookReact';
import { FakeVoiceEngine } from './fakeVoiceEngine';
import { useVoiceCall } from '../../src/features/chat/hooks/useVoiceCall';
import type { CallSetup } from '../../src/features/chat/utils/callRefusal';
import { useChatStore } from '../../src/store/chat/useChatStore';
import { useConnectionStore } from '../../src/store/engine/useConnectionStore';

/** Browser parts Node does not have. One `sessionStorage` is one window. */
const store = () => { const map = new Map<string, string>(); return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) }; };
const page = new EventTarget();
Object.assign(globalThis, { window: globalThis, localStorage: store(), sessionStorage: store(), location: { pathname: '/', search: '', hash: '', href: 'http://app/' }, history: { pushState() {}, replaceState() {}, state: null },
    addEventListener: page.addEventListener.bind(page), removeEventListener: page.removeEventListener.bind(page) });
/** The microphone and the speaker: `mic.say(samples)` is heard by the App; sound "plays" on a clock of its own. */
export const mic = { open: 0, track: null as any, port: null as any, say(samples: number) { for (let left = samples; left > 0; left -= 128) mic.port?.onmessage?.({ data: new Float32Array(Math.min(128, left)).fill(0.2) }); } };
export const speaker = { played: 0, stopped: 0, speed: 20 };
class FakeAudioContext {
    get currentTime() { return performance.now() / 1000 * speaker.speed; }
    createBuffer(_: number, length: number, rate: number) { return { duration: length / rate, length, getChannelData: () => new Float32Array(length) }; }
    createBufferSource() {
        const source = { buffer: null as any, onended: null as any, timer: undefined as any, connect() {},
            start: (at: number) => { source.timer = setTimeout(() => { speaker.played += source.buffer.length; source.onended?.(); }, Math.max(0, (at + source.buffer.duration - this.currentTime) * 1000 / speaker.speed)); },
            stop: () => { clearTimeout(source.timer); speaker.stopped++; source.onended?.(); } };
        return source;
    }
    sampleRate: number; state = 'running'; destination = {}; audioWorklet = { addModule: async () => {} };
    constructor(options?: { sampleRate?: number }) { this.sampleRate = options?.sampleRate ?? 48_000; }
    createMediaStreamSource() { return { connect() {} }; }
    createAnalyser() { return { fftSize: 0, connect() {}, getByteTimeDomainData(wave: Uint8Array) { wave.fill(160); } }; }
    async resume() {}
    async close() { this.state = 'closed'; }
}
Object.assign(globalThis, { AudioContext: FakeAudioContext, AudioWorkletNode: class { port = mic.port = { onmessage: null }; } });
export const devices = { getUserMedia: async () => {
    mic.open++;
    let live = true;
    const track = mic.track = { onended: null, stop() { if (live) { live = false; mic.open--; } } };
    return { getTracks: () => [track] };
} };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { language: 'en-IN', userAgent: 'node', platform: 'node', mediaDevices: devices } });

export const newWindow = () => Object.assign(globalThis, { sessionStorage: store() });
export const leavePage = () => page.dispatchEvent(new Event('pagehide'));

export const until = async (what: () => unknown, ms = 3000) => {
    for (const end = Date.now() + ms; !what();) {
        if (Date.now() > end) throw new Error(`Not reached: ${what}`);
        await new Promise(done => setTimeout(done, 3));
    }
};

export const setup: CallSetup = { privateChat: false, chatModel: 'chat', cloudChatModel: null, sttModel: 'stt', ttsModel: 'tts', isCloud: () => false };

/** A call that a failed test left open would keep the process running. */
const mounted = new Set<{ unmount(): void }>();
afterEach(() => { for (const hook of mounted) hook.unmount(); mounted.clear(); });

/** The App's own hook and API client over a fake Engine. */
export function app(engine: FakeVoiceEngine, chatId: string | null = 'chat-a', over: Partial<CallSetup> = {}) {
    useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: 8011 });
    globalThis.fetch = engine.fetch as typeof fetch;
    if (chatId && !engine.logs.has(chatId)) engine.logs.set(chatId, []);
    const props = { chatId, setup: { ...setup, ...over } };
    useChatStore.setState({ activeSessionId: chatId, sessions: chatId ? { [chatId]: { id: chatId, title: '', messages: [], hasOlderMessages: false } as any } : {} });
    const hook = mount(() => useVoiceCall(props));
    mounted.add(hook);
    return { get call() { return hook.out as ReturnType<typeof useVoiceCall>; }, props, unmount: () => hook.unmount(), render: () => hook.render(),
        phase: (phase: string | null) => until(() => hook.out.phase === phase) };
}
