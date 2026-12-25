/** The wire shapes of `voice.*` (`docs/api/cep/ai-inference/voice` in the Engine). */

export interface VoiceSettings {
    stt: string;
    chat: string;
    tts: string;
    voice: string;
    language: string;
    spoken_instruction?: string;
    /** The chat's approval mode; the agents that the call puts on work follow it. */
    approval_mode?: string;
}

export interface VoiceStart {
    /** New for each start; the same one again returns the same call. */
    request_id: string;
    session_id: string;
    project_id?: string;
    settings: VoiceSettings;
    /** Ends the caller's own open call on this chat first. */
    take_over?: boolean;
}

/** Sent with every request of a call. */
export interface VoiceLease { call_id: string; lease_id: string }

export interface VoiceOpened extends VoiceLease {
    state: 'listening';
    epoch: number;
    next_seq: number;
    /** Only when the voice of this call can give no work to agents: why, as a name (`needs_2_slots`) and in words. Not every Engine tells it. */
    no_jobs?: { reason?: string; message?: string };
}

/** `heard`, only with `final`: what the App itself read aloud while this was recorded, outside of the call. Not every Engine knows it. */
export interface VoicePacket { epoch: number; seq: number; pcm_b64: string; final: boolean; heard?: string[] }

/** Numbers interrupt, pause and resume together, from 1. The same number and `request_id` again gets the first answer. */
export interface VoiceCommand { cmd: number; request_id: string }

export interface VoiceCommandReply { state: VoiceState; epoch: number; stopped_generation: number | null }

export type VoiceState = 'listening' | 'processing' | 'speaking' | 'paused';

/**
 * Beside the events of a turn and of the jobs. Of a partial only the newest is kept, so event ids have gaps, and each
 * one replaces the one before:
 * - `transcript.partial` {epoch, seq, text}: the words of the recording that is still made; `generation` is null.
 * - `answer.partial` {after, text}: all that is written behind `answer.delta` number `after`, as raw Markdown.
 * - `answer.delta` {sentence, text, spoken?}: `spoken` is what the voice reads of it, empty when it reads nothing.
 * - `answer.words` {sentence, words: [word, start_ms, end_ms][]}: the number of a word in `spoken` of that delta, split at white space, and its
 *   time from the first sample of the sentence. A long sentence has several of these events.
 */
export interface VoiceEvent {
    id: number;
    type: string;
    /** The turn it is about; null outside a turn. */
    generation: number | null;
    data: Record<string, unknown> | null;
}

export interface VoiceChunk { chunk: number; rate: number; pcm_b64: string; last: boolean; /** Number of the `answer.delta` it says; a delta that is not read aloud has no chunk. Not sent by every Engine. */ sentence?: number }

export interface VoicePage {
    events: VoiceEvent[];
    audio: VoiceChunk[];
    next: number;
    latest: number;
    state: VoiceState;
    epoch: number;
    turn: number;
    generation: number;
}
