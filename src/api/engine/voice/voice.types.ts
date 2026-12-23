/** The wire shapes of `voice.*` (`docs/api/cep/ai-inference/voice` in the Engine). */

export interface VoiceSettings {
    stt: string;
    chat: string;
    tts: string;
    voice: string;
    language: string;
    spoken_instruction?: string;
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
}

export interface VoicePacket { epoch: number; seq: number; pcm_b64: string; final: boolean }

/** Numbers interrupt, pause and resume together, from 1. The same number and `request_id` again gets the first answer. */
export interface VoiceCommand { cmd: number; request_id: string }

export interface VoiceCommandReply { state: VoiceState; epoch: number; stopped_generation: number | null }

export type VoiceState = 'listening' | 'processing' | 'speaking' | 'paused';

export interface VoiceEvent {
    id: number;
    type: string;
    /** The turn it is about; null outside a turn. */
    generation: number | null;
    data: Record<string, unknown> | null;
}

export interface VoiceChunk { chunk: number; rate: number; pcm_b64: string; last: boolean; /** Number of the `answer.delta` it says; not sent by every Engine. */ sentence?: number }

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
