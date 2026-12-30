import { callCep } from '../../client/cep';
import type { DeleteMode } from '../storage/storageUsage.api';

export type ArtifactType = 'page' | 'drawing' | 'document' | 'picture' | 'table' | 'slides' | 'file';

/** Something the AI made, as `artifacts.list` gives it. */
export interface ArtifactItem {
    id: string;
    title: string;
    type: ArtifactType;
    extension: string;
    size: number;
    /** The number of its newest version */
    version: number;
    project_id?: string | null;
    session_id?: string | null;
    message_id?: string | null;
    created: string;
    /** The time of its newest content */
    updated: string;
    starred: boolean;
    pinned: boolean;
}

export interface ArtifactVersion {
    number: number;
    created: string;
    size: number;
    extension: string;
    session_id?: string | null;
    message_id?: string | null;
}

export interface ArtifactContent {
    artifact: ArtifactItem;
    versions: ArtifactVersion[];
    /** Where the file is; only the owner on the Engine's own computer gets it */
    path?: string;
    text?: string;
    data_base64?: string;
}

export interface ArtifactSave {
    session_id: string;
    key: string;
    title: string;
    type: ArtifactType;
    extension: string;
    text: string;
    message_id?: string;
    /** The item the user had open */
    id?: string;
}

export const artifactsApi = {
    /** Whether this Engine keeps artifacts and this sign-in may use them. Throws when it gave no answer to that. */
    available: () => callCep<{ methods?: { name?: string }[] }>('rpc.discover', { group: 'artifacts' })
        .then(found => Boolean(found?.methods?.some(method => method?.name === 'artifacts.list'))),
    save: (save: ArtifactSave) => callCep<{ artifact: ArtifactItem; saved: 'new' | 'version' | 'same' }>('artifacts.save', save, { timeoutMs: 30_000 }),
    /** `project_id`: only of that project; `personal`: only those with no project */
    list: (params: { limit?: number; after?: string; project_id?: string; personal?: boolean }) =>
        callCep<{ artifacts: ArtifactItem[]; total: number; next?: string | null }>('artifacts.list', params, { timeoutMs: 30_000 }),
    get: (id: string, version?: number) => callCep<ArtifactContent>('artifacts.get', { id, version }, { timeoutMs: 30_000 }),
    /** The item and its versions without the content */
    describe: (id: string, version?: number) => callCep<ArtifactContent>('artifacts.get', { id, version, content: false }),
    update: (id: string, change: { title?: string; starred?: boolean; pinned?: boolean }) => callCep<ArtifactItem>('artifacts.update', { id, ...change }),
    /** With all its versions. `went` says what happened to it; error `no_bin`: nothing was deleted, because no bin takes it */
    remove: (id: string, mode: DeleteMode) => callCep<{ id: string; went: DeleteMode }>('artifacts.delete', { id, mode }),
    /** The content of an old version becomes the newest version */
    restore: (id: string, version: number) => callCep<ArtifactItem>('artifacts.restore', { id, version }),
    /** One version becomes an item of its own */
    separate: (id: string, version: number) => callCep<{ artifact: ArtifactItem; from: ArtifactItem }>('artifacts.separate', { id, version }),
};
