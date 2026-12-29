import { callCep, CepError } from '../../client/cep';

export type UsageKind = 'models' | 'downloads' | 'engine' | 'backups' | 'chats' | 'artifacts' | 'projects' | 'media' | 'tools' | 'other';
export interface StorageUsage {
    /** The disk the Engine's folder is on; null when the system does not tell */
    disk: { name: string; total_bytes: number; free_bytes: number } | null;
    used_bytes: number;
    /** Null: nothing was counted yet */
    counted_at: string | null;
    counting: boolean;
    kinds: { kind: UsageKind; bytes: number; count: number | null }[];
    /** Only when a kind was asked for */
    largest?: { id: string; name: string; bytes: number }[];
}

/** How deleted things go: to the system's bin, or for good */
export const deleteModes = ['bin', 'permanent'] as const;
export type DeleteMode = typeof deleteModes[number];
/** The Engine deleted nothing, because the thing was to go to a bin and there is none that takes it */
export const isNoBin = (error: unknown) => error instanceof CepError && (error.data as { type?: string } | undefined)?.type === 'no_bin';

/** An Engine without the method or the settings section answers with one of these codes: null then */
const orNull = <T>(call: Promise<T>): Promise<T | null> => call.catch(error => {
    if (error instanceof CepError && (error.code === -32601 || error.code === -32602)) return null;
    throw error;
});

export const storageUsageApi = {
    usage: (signal?: AbortSignal) => orNull(callCep<StorageUsage>('storage.usage', {}, { signal })),
    largest: (kind: UsageKind, signal?: AbortSignal) => callCep<StorageUsage>('storage.usage', { kind }, { signal }).then(value => value.largest ?? []),
    deleteMode: (signal?: AbortSignal) => orNull(callCep<{ delete?: { mode?: DeleteMode } }>('config.get', { section: 'delete' }, { signal }))
        .then(value => deleteModes.find(mode => mode === value?.delete?.mode) ?? null),
    setDeleteMode: (mode: DeleteMode) => callCep('config.set', { section: 'delete', patch: { mode } }),
};
