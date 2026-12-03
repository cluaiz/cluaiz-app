/**
 * Files uploaded into Work (PDFs, documents, images) are kept in the browser's IndexedDB, not in the
 * localStorage that holds the notebook tree: localStorage stops at about 5 MB, which one PDF can pass,
 * while IndexedDB holds hundreds of MB. The tree keeps only a small `file` record pointing here by id.
 * Moving these files to the Engine's file storage is the later step.
 */
const DB = 'cluaiz-work-files';
const STORE = 'files';

function open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(STORE);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await open();
    return new Promise((resolve, reject) => {
        const request = action(db.transaction(STORE, mode).objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

export const saveWorkFile = (id: string, file: Blob) => run('readwrite', (store) => store.put(file, id)).then(() => undefined);
export const readWorkFile = (id: string) => run<Blob | undefined>('readonly', (store) => store.get(id));
export const removeWorkFile = (id: string) => run('readwrite', (store) => store.delete(id)).then(() => undefined).catch(() => undefined);
