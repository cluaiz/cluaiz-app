import { callCep, CepError } from '../../client/cep';
import type { VoiceCommand, VoiceCommandReply, VoiceLease, VoiceOpened, VoicePacket, VoicePage, VoiceStart } from './voice.types';

export type * from './voice.types';

/** The methods a call uses (`docs/api/cep/ai-inference/voice` in the Engine). */
export const VOICE_METHODS = ['voice.start', 'voice.input', 'voice.events', 'voice.played', 'voice.interrupt', 'voice.pause', 'voice.resume', 'voice.end'];

type Method = { name?: string; params?: unknown };
/** Parameter names of `voice.input`, as the Engine named them last. An unknown one would be refused. */
let inputNames: string[] = [];
const namesOf = (params: unknown): string[] => Array.isArray(params) ? params.map(param => String(param?.name)) : Object.keys((params as { properties?: object } | null)?.properties ?? {});

export const voiceApi = {
    /** The Engine can tell an echo of what the App reads aloud. Known after `available`. */
    takesHeard: (): boolean => inputNames.includes('heard'),

    /** Whether the connected Engine offers voice calls to this sign-in: `rpc.discover` lists only what the caller may use. */
    available: async (signal?: AbortSignal): Promise<boolean> => {
        try {
            const found = await callCep<{ methods?: Method[] }>('rpc.discover', { group: 'voice' }, { signal });
            const names = Array.isArray(found?.methods) ? found.methods.map(method => method?.name) : [];
            inputNames = namesOf(Array.isArray(found?.methods) ? found.methods.find(method => method?.name === 'voice.input')?.params : null);
            return VOICE_METHODS.every(name => names.includes(name));
        } catch (error) {
            if (error instanceof CepError && error.code === -32601) return false;
            throw error;
        }
    },

    start: (start: VoiceStart) => callCep<VoiceOpened>('voice.start', { version: 1, ...start }, { timeoutMs: 30_000 }),

    /** Waits up to `wait_ms` for something new. The request also keeps the call open. */
    events: (lease: VoiceLease, from: { after: number; wait_ms: number; generation?: number; after_chunk?: number }, signal?: AbortSignal) =>
        callCep<VoicePage>('voice.events', { ...lease, ...from }, { signal, timeoutMs: from.wait_ms + 10_000 }),

    input: (lease: VoiceLease, packet: VoicePacket) => callCep<{ accepted_seq: number; credit_frames: number }>('voice.input', { ...lease, ...packet }),

    /** A chunk was heard to its end. Reports come in the order of the chunks. */
    played: (lease: VoiceLease, heard: { generation: number; chunk: number; samples: number }) =>
        callCep<{ through_chunk: number }>('voice.played', { ...lease, ...heard, complete: true }),

    interrupt: (lease: VoiceLease, command: VoiceCommand, turn: { turn: number; generation: number; reason: 'manual' | 'speech' }) =>
        callCep<VoiceCommandReply>('voice.interrupt', { ...lease, ...command, ...turn }),

    pause: (lease: VoiceLease, command: VoiceCommand, reason: 'mute' | 'device_lost' | 'transport') =>
        callCep<VoiceCommandReply>('voice.pause', { ...lease, ...command, reason }),

    resume: (lease: VoiceLease, command: VoiceCommand) => callCep<VoiceCommandReply>('voice.resume', { ...lease, ...command }),

    /** `keepalive`: the request goes out although the page is closing. */
    end: (lease: VoiceLease) => callCep<{ state: 'ended' }>('voice.end', { ...lease }, { keepalive: true }),
};
