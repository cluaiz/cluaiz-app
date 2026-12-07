import { modelsApi } from '../api/engine/models/models.api';
import { chatApi } from '../api/engine/chat/chat.api';
import { audioApi } from '../api/engine/audio/audio.api';
import { callCep } from '../api/client/cep';
import { isTauri } from '../api/client/ipc';
import { useConnectionStore } from '../store/engine/useConnectionStore';
import { extensionEngineScope } from './engineConnection';
import { extensionTextPayload, streamExtensionChat } from './requests';
import { createScopedChat } from './scopedChat';
import type { ExtensionContract } from './contract';
import type { ExtensionServices } from './sdk';
import type { RequestOptions } from '../api/client/types';

/** All guest Engine helpers share the same principal. Bundled App services stay separate. */
export function scopedExtensionServices(contract: ExtensionContract): ExtensionServices {
    const available = isTauri() && Boolean(contract.engine);
    const scope = extensionEngineScope(contract);
    const unavailable = async (): Promise<never> => { throw Error('Approve this package’s Engine permissions in the desktop App.'); };
    async function run<T>(signal: AbortSignal, action: (options: RequestOptions) => Promise<T>) {
        if (!available) return unavailable();
        const controller = new AbortController();
        const abort = () => controller.abort();
        signal.addEventListener('abort', abort, { once: true });
        const stop = useConnectionStore.subscribe((current, prior) => {
            if (current.protocol !== prior.protocol || current.host !== prior.host || current.port !== prior.port) abort();
        });
        if (typeof window !== 'undefined') window.addEventListener('engine-credential-changed', abort);
        if (signal.aborted) abort();
        try { return await scope(action, controller.signal); }
        finally { stop(); signal.removeEventListener('abort', abort); if (typeof window !== 'undefined') window.removeEventListener('engine-credential-changed', abort); }
    }
    const call = <T>(method: string, params: object, signal: AbortSignal) => run(signal, options => callCep<T>(method, params, options));
    const stream: Parameters<typeof createScopedChat>[1]['stream'] = (payload, listener, signal) =>
        run(signal, options => streamExtensionChat(payload, listener, options.signal!, options));
    return {
        capabilities: available ? undefined : ['storage.read', 'storage.write'],
        call: (method, params, signal) => {
            if (!/^[a-z_]+\.[a-z_]+$/.test(method)) return Promise.reject(Error('Invalid CEP method name.'));
            return call(method, params, signal);
        },
        listModels: signal => run(signal, options => modelsApi.getInstalled(options.signal!, options)),
        generate: (request, signal) => run(signal, options => chatApi.createCompletion(extensionTextPayload(request), options.signal!, undefined, options)),
        stream: (request, listener, signal) => stream(extensionTextPayload(request), listener, signal),
        speak: (request, signal) => run(signal, options => audioApi.speech(request, options.signal!, options.authToken)),
        transcribe: (request, signal) => run(signal, options => audioApi.transcriptions({ ...request, stream: false }, options.signal!, options.authToken)),
        chat: identity => createScopedChat(identity, { call, stream }),
    };
}
