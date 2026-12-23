import { callCep, CepError } from '../../client/cep';

/** The methods a call uses (`docs/api/cep/ai-inference/voice` in the Engine). */
export const VOICE_METHODS = ['voice.start', 'voice.input', 'voice.events', 'voice.played', 'voice.interrupt', 'voice.pause', 'voice.resume', 'voice.end'];

export const voiceApi = {
    /** Whether the connected Engine offers voice calls to this sign-in: `rpc.discover` lists only what the caller may use. */
    available: async (signal?: AbortSignal): Promise<boolean> => {
        try {
            const found = await callCep<{ methods?: unknown }>('rpc.discover', { group: 'voice' }, { signal });
            const names = Array.isArray(found?.methods) ? found.methods.map(method => method?.name) : [];
            return VOICE_METHODS.every(name => names.includes(name));
        } catch (error) {
            if (error instanceof CepError && error.code === -32601) return false;
            throw error;
        }
    },
};
