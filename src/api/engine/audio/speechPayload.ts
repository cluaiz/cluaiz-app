import type { SpeechRequest } from './audio.types';

/** Engine speech emits WAV and does not accept OpenAI's response_format field. */
export function speechPayload(payload: SpeechRequest) {
    const { response_format, ...request } = payload;
    if (response_format !== undefined && response_format !== 'wav') {
        throw Error('Engine speech produces WAV audio. Choose wav or omit the output format.');
    }
    return request;
}
