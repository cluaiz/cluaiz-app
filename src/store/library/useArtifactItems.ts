import { useEffect } from 'react';
import { create } from 'zustand';
import { artifactsApi, type ArtifactItem, type ArtifactSave, type ArtifactVersion } from '../../api/engine/artifacts/artifacts.api';
import { CepError } from '../../api/client/cep';
import { ApiError, errorMessage } from '../../api/client/errors';
import { useProfileAccess } from '../../features/profile/ProfileAccessState';
import { useConnectionStore } from '../engine/useConnectionStore';
import { useSystemEventsStore } from '../engine/useSystemEventsStore';

const PAGE = 500;
/** A save that reached no Engine is tried again after these pauses */
const AGAIN_MS = [2000, 10_000, 30_000];

interface ArtifactItems {
    /** Whether the Engine keeps artifacts; null: not known yet */
    offered: boolean | null;
    /** Every item, also those in Trash */
    items: Readonly<Record<string, ArtifactItem>>;
    /** The versions of the items that were looked at */
    versions: Readonly<Record<string, ArtifactVersion[]>>;
    status: 'idle' | 'loading' | 'ready' | 'failed';
    error?: string;
    /** The items the Engine named for a block it had already, by chat, message, extension and size: it keeps the first message on them */
    same: Readonly<Record<string, string>>;
    /** Why a block of an answer was not saved, by its place */
    unsaved: Readonly<Record<string, string>>;
    /** Counts the Engines and sign-ins the App has seen: what belongs to an earlier one is asked again */
    epoch: number;
}

export const useArtifactItems = create<ArtifactItems>(() => ({ offered: null, items: {}, versions: {}, status: 'idle', same: {}, unsaved: {}, epoch: 0 }));
const set = useArtifactItems.setState, get = useArtifactItems.getState;

const typeOf = (error: unknown) => error instanceof CepError ? (error.data as { type?: string } | undefined)?.type : undefined;
const isAway = (error: unknown) => error instanceof ApiError && !(error instanceof CepError) && (error.status === 0 || error.status >= 500);

/** Counts the Engine addresses and sign-ins: a save that waits is only for the one it was made with. The same Engine after a restart is no other one. */
let owner = 0;
const sameKey = (chatId: string, messageId: string, extension: string, size: number) => [chatId, messageId, extension, size].join('\n');

let asking: Promise<boolean> | null = null, loading: Promise<void> | null = null, refreshing: Promise<void> | null = null;
const chats = new Map<string, Promise<void>>();
/** Counts the looks at one item, so an answer that comes late does not take the place of a newer one */
const looks = new Map<string, number>();
/** Items that changed while the list is read: the read must not bring their earlier state back */
let changed = new Set<string>();

/** Whether the Engine keeps artifacts. Asked once for each Engine; no answer is no, and the next question asks again. */
export function artifactsOffered(): Promise<boolean> {
    const { epoch } = get();
    return asking ??= artifactsApi.available().catch(error => {
        if (error instanceof CepError) return false;
        if (epoch === get().epoch) asking = null;
        return null;
    }).then(offered => {
        if (epoch !== get().epoch) return artifactsOffered();
        if (offered !== null) set({ offered });
        return Boolean(offered);
    });
}

/** Whether the Engine keeps artifacts, for a page that shows something only then. Null: not known yet, or it did not answer. */
export function useArtifactsOffered(): boolean | null {
    const offered = useArtifactItems(state => state.offered), epoch = useArtifactItems(state => state.epoch);
    useEffect(() => { void artifactsOffered(); }, [epoch]);
    return offered;
}

/** As `artifactsOffered`, and asks an Engine that is away again, for as long as a save would. */
export async function artifactsOfferedAtLast(): Promise<boolean> {
    const from = owner;
    for (let tries = 0; ; tries++) {
        if (await artifactsOffered()) return from === owner;
        if (get().offered !== null || tries === AGAIN_MS.length) return false;
        await new Promise(done => setTimeout(done, AGAIN_MS[tries]));
        if (from !== owner) return false;
    }
}

function put(item: ArtifactItem, versions?: ArtifactVersion[]): void {
    changed.add(item.id);
    set(state => ({ items: { ...state.items, [item.id]: item }, ...(versions ? { versions: { ...state.versions, [item.id]: versions } } : {}) }));
}

function drop(id: string): void {
    changed.add(id);
    set(state => {
        const items = { ...state.items }, versions = { ...state.versions };
        delete items[id]; delete versions[id];
        return { items, versions };
    });
}

/** Reads one item again, with its versions. */
export async function lookAt(id: string): Promise<void> {
    const { epoch } = get(), look = (looks.get(id) ?? 0) + 1;
    looks.set(id, look);
    const now = () => epoch === get().epoch && looks.get(id) === look;
    try {
        const { artifact, versions } = await artifactsApi.describe(id);
        if (now()) put(artifact, versions);
    } catch (error) {
        if (now() && typeOf(error) === 'artifact_not_found') drop(id);
    }
}

/** Reads every item once; after that the events of the Engine and the App's own changes keep the list right. */
export function loadArtifacts(): Promise<void> {
    return loading ??= read();
}

/** For a page that is opened: shows what is known and reads the list again behind it. A folder that was put into the artifacts by hand has no event. */
export function refreshArtifacts(): Promise<void> {
    if (get().status !== 'ready') return loadArtifacts();
    if (refreshing) return refreshing;
    const mine: Promise<void> = refreshing = read(true).finally(() => { if (refreshing === mine) refreshing = null; });
    return mine;
}

/** `behind`: the list stays as it is until the new one is here, also when the Engine does not answer */
async function read(behind = false): Promise<void> {
    const { epoch } = get(), seen = new Set<string>();
    if (!await artifactsOffered()) { if (epoch === get().epoch) loading = null; return; }
    changed = new Set();
    if (!behind) set({ status: 'loading', error: undefined });
    try {
        for (const trash of [false, true]) {
            let after: string | undefined;
            do {
                const page = await artifactsApi.list({ limit: PAGE, trash, after });
                if (epoch !== get().epoch) return;
                const fresh = page.artifacts.filter(item => !changed.has(item.id) && JSON.stringify(item) !== JSON.stringify(get().items[item.id]));
                for (const item of page.artifacts) seen.add(item.id);
                if (fresh.length) set(state => ({ items: { ...state.items, ...Object.fromEntries(fresh.map(item => [item.id, item])) } }));
                after = page.next && page.next !== after ? page.next : undefined;
            } while (after);
        }
        const gone = Object.keys(get().items).some(id => !seen.has(id) && !changed.has(id));
        set(state => ({ status: 'ready', ...(gone ? { items: Object.fromEntries(Object.entries(state.items).filter(([id]) => seen.has(id) || changed.has(id))) } : {}) }));
    } catch (error) {
        // The next who needs the list reads it again
        if (!behind && epoch === get().epoch) { loading = null; set({ status: 'failed', error: errorMessage(error) }); }
    }
}

/** Finds out which items the answers of a chat are, for the word on their cards. Reads no message and saves nothing. */
export function findChatArtifacts(chatId: string): Promise<void> {
    let known = chats.get(chatId);
    if (!known) chats.set(chatId, known = (async () => {
        await loadArtifacts();
        // Not read: the next card asks again
        if (get().status !== 'ready') { chats.delete(chatId); return; }
        for (const { id, session_id } of Object.values(get().items)) if (session_id === chatId && !get().versions[id]) await lookAt(id);
    })());
    return known;
}

/** The item that holds this text of a message; with `chatId` only of that chat. */
export function savedArtifact({ items, versions, same }: Pick<ArtifactItems, 'items' | 'versions' | 'same'>, messageId: string, extension: string, size: number, chatId?: string | null): ArtifactItem | undefined {
    for (const [id, all] of Object.entries(versions)) {
        if (items[id] && all.some(version => version.message_id === messageId && version.size === size && version.extension === extension
            && (!chatId || !version.session_id || version.session_id === chatId))) return items[id];
    }
    return chatId ? items[same[sameKey(chatId, messageId, extension, size)]] : undefined;
}

/** Saves one block of an answer. `place` names the block for its card. A chat the Engine does not keep saves nothing and says nothing. */
export async function saveArtifact(place: string, save: ArtifactSave): Promise<void> {
    const from = owner;
    set(({ unsaved: { [place]: _, ...unsaved } }) => ({ unsaved }));
    for (let tries = 0; ; tries++) {
        try {
            const { artifact, saved } = await artifactsApi.save(save);
            if (from !== owner) return;
            put(artifact);
            const { message_id } = save;
            if (saved === 'same' && message_id) {
                const key = sameKey(save.session_id, message_id, save.extension, new TextEncoder().encode(save.text).length);
                set(state => ({ same: { ...state.same, [key]: artifact.id } }));
            }
            return await lookAt(artifact.id);
        } catch (error) {
            if (from !== owner || typeOf(error) === 'session_not_found') return;
            if (!isAway(error) || tries === AGAIN_MS.length) return set(state => ({ unsaved: { ...state.unsaved, [place]: errorMessage(error) } }));
            await new Promise(done => setTimeout(done, AGAIN_MS[tries]));
            // Another Engine, or another user, must not get it
            if (from !== owner) return;
        }
    }
}

export const changeArtifact = async (id: string, change: { title?: string; starred?: boolean; pinned?: boolean }): Promise<void> => put(await artifactsApi.update(id, change));
export async function trashArtifact(id: string): Promise<void> {
    const { deleted } = await artifactsApi.remove(id), item = get().items[id];
    if (item) put({ ...item, deleted });
}
export async function removeArtifact(id: string): Promise<void> { await artifactsApi.remove(id, true); drop(id); }
export async function restoreArtifact(id: string, version?: number): Promise<void> {
    put(await artifactsApi.restore(id, version));
    if (version) await lookAt(id);
}
/** Gives back the new item. */
export async function separateArtifact(id: string, version: number): Promise<ArtifactItem> {
    const { artifact, from } = await artifactsApi.separate(id, version);
    put(artifact); put(from);
    await Promise.all([lookAt(artifact.id), lookAt(id)]);
    return artifact;
}

/** Another Engine, the same one after a restart, or another user: nothing that was known counts. After a restart (`back`)
 *  the saves that wait go on, and what was not saved is still said. */
function startAgain(back = false): void {
    const { status, epoch, unsaved, same } = get();
    if (!back) owner++;
    asking = loading = refreshing = null;
    chats.clear(); looks.clear();
    set({ offered: null, items: {}, versions: {}, status: 'idle', error: undefined, unsaved: back ? unsaved : {}, same: back ? same : {}, epoch: epoch + 1 });
    if (status !== 'idle') void loadArtifacts();
}

useConnectionStore.subscribe((now, before) => { if (now.host !== before.host || now.port !== before.port || now.protocol !== before.protocol) startAgain(); });
useProfileAccess.subscribe((now, before) => { if (now.credentialEpoch !== before.credentialEpoch) startAgain(); });
useSystemEventsStore.subscribe((now, before) => {
    if (before.lost && !now.lost) return startAgain(true);
    if (now.artifactEvents === before.artifactEvents || get().status === 'idle') return;
    for (const id of new Set(now.artifactEvents.map(event => event.data.id))) if (typeof id === 'string') void lookAt(id);
});
