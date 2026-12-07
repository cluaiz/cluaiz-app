import { bootstrapExtension } from '../../extension-sdk/src/guest';
import { ExtensionError } from '../../../src/extensions/guest/contract';
import type { ExtensionConnection } from '../../../src/extensions/guest/contract';
import type { JsonValue } from '../../../src/extensions/storage';
export * from '../../extension-sdk/src/guest';

let active: { task: Promise<ExtensionConnection>; abort: AbortController } | undefined;
function connection(): Promise<ExtensionConnection> {
    if (active) return active.task;
    const abort = new AbortController();
    const task = bootstrapExtension({ signal: abort.signal }).then(value => {
        if (!value) throw new ExtensionError('UNAVAILABLE');
        return value;
    });
    const state = { task, abort };
    active = state;
    void task.catch(() => { if (active === state) active = undefined; });
    return task;
}

/** One lazy App connection per frontend document. Imports alone perform no I/O. */
export const cluaiz = Object.freeze({
    connect: connection,
    call: async (method: string, params: Record<string, JsonValue> = {}) =>
        (await connection()).sdk.call(method, params).result,
    app: Object.freeze({
        theme: Object.freeze({
            current: async () => (await connection()).sdk.theme.current(),
            subscribe: async (listener: Parameters<ExtensionConnection['sdk']['theme']['subscribe']>[0]) =>
                (await connection()).sdk.theme.subscribe(listener),
        }),
        storage: Object.freeze({
            get: async (key: string) => (await connection()).sdk.storage.get(key),
            set: async (key: string, value: JsonValue) => (await connection()).sdk.storage.set(key, value),
            remove: async (key: string) => (await connection()).sdk.storage.remove(key),
        }),
    }),
    close: () => {
        const state = active;
        active = undefined;
        if (!state) return;
        state.abort.abort();
        void state.task.then(value => value.close()).catch(() => {});
    },
});
