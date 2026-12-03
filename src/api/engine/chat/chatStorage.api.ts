import { callCep } from '../../client/cep';
import { callCepTask, type TaskObserver } from '../../client/cepTask';

export const storeKinds = ['files', 'sql', 'document', 'objects', 'plugin'] as const;
export type StoreKind = typeof storeKinds[number];
export type StoreSpec = { kind: StoreKind; url?: string; database?: string; token?: string; options?: Record<string, string> };
export type StorageRule = { primary?: string; replicas?: string[]; assets?: string; never_remote?: boolean };
export type StorageLevel = 'default' | 'project' | 'session';
export type StorageConfig = {
    stores: Record<string, StoreSpec>;
    default: StorageRule;
    projects: Record<string, StorageRule>;
    sessions: Record<string, StorageRule>;
};

export const chatStorageApi = {
    config: () => callCep<StorageConfig>('storage.session_config'),
    saveStore: (name: string, spec: StoreSpec) => callCep('storage.set_store', { name, ...spec }),
    removeStore: (name: string) => callCep('storage.remove_store', { name }),
    testStore: (name: string) => callCep<{ ok: boolean }>('storage.test_store', { name }),
    setRule: (level: StorageLevel, id: string | undefined, rule: StorageRule | null) =>
        callCep('storage.set_rule', { level, id, rule }),
    status: () => callCep<{
        replicas: { name: string; last_synced?: string; last_error?: string; sessions_behind: number; events_behind: number }[];
        outboxes: Record<string, { queued_events: number; queued_sessions: number }>;
    }>('storage.sync_status'),
    sync: () => callCepTask('storage.sync_now', {}),
    switchPrimary: (to: string, observer?: TaskObserver) =>
        callCepTask('storage.switch_primary', { to }, undefined, observer),
};
