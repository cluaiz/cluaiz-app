import { modelsApi } from '../api/engine/models/models.api';
import { chatApi } from '../api/engine/chat/chat.api';
import { audioApi } from '../api/engine/audio/audio.api';
import { callCep } from '../api/client/cep';
import { isTauri } from '../api/client/ipc';
import { toast } from '@cluaiz/ui/feedback';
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
        capabilities: available ? undefined : ['storage.read', 'storage.write', 'ui.notify', 'ui.open-external', 'clipboard.write', 'dialog.pick-file', 'dialog.save-file'],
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
        notify: ({ message, tone = 'info' }) => {
            if (tone === 'success') toast.success(message);
            else if (tone === 'warning') toast.warning(message);
            else if (tone === 'error') toast.error(message);
            else toast.info(message);
        },
        openExternal: (url) => {
            if (typeof window !== 'undefined') window.open(url, '_blank', 'noopener,noreferrer');
        },
        copyText: async (text) => {
            if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(text);
            } else {
                throw Error('Clipboard write is unavailable.');
            }
        },
        pickFile: (opts) => new Promise((resolve, reject) => {
            if (typeof document === 'undefined') { reject(Error('File picker is unavailable.')); return; }
            const input = document.createElement('input');
            input.type = 'file';
            if (opts?.accept) input.accept = opts.accept;
            if (opts?.multiple) input.multiple = true;
            input.onchange = async () => {
                try {
                    const selected = Array.from(input.files ?? []).slice(0, 10);
                    const out = [];
                    for (const file of selected) {
                        if (file.size > 512 * 1024) throw Error(`File too large: ${file.name}`);
                        out.push(Object.freeze({ name: file.name, type: file.type, size: file.size, text: await file.text() }));
                    }
                    resolve(out);
                } catch (err) { reject(err); }
            };
            input.oncancel = () => resolve([]);
            input.click();
        }),
        saveFile: ({ name, content, mimeType = 'text/plain;charset=utf-8' }) => {
            if (typeof document === 'undefined') throw Error('File save dialog is unavailable.');
            const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
            const link = document.createElement('a');
            link.href = url;
            link.download = name;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        },
    };
}
