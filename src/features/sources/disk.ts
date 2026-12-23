import { CepError } from '../../api/client/cep';
import { joinPath, listFolder, readText, removePath, writeText } from '../notebook/disk/diskApi';
import { parseSource, type Source } from './record';

/** Each kind's own folder in `sources/` */
export const FOLDERS: Record<Source['kind'], string> = { website: 'websites', api: 'apis' };
/** Which source: its kind and its folder's name there */
export type Place = Pick<Source, 'kind' | 'id'>;
/** Where a home keeps its sources, beside its `.agents`. `base` is the home's own folder in the Engine's workspace (a project's `folder`), never a linked folder */
export const sourcesFolder = (base: string) => joinPath(base, 'sources');
export const sourceFolder = (base: string, { kind, id }: Place) => joinPath(sourcesFolder(base), FOLDERS[kind], id);

const missing = (error: unknown) => error instanceof CepError && error.code === -32004;
/** What `read` gives, or `none` when it is not on disk; any other error stays an error */
export const orNone = async <T, N>(read: Promise<T>, none: N) => { try { return await read; } catch (error) { if (missing(error)) return none; throw error; } };
const foldersIn = async (path: string) => (await orNone(listFolder(path), [])).filter(entry => entry.isFolder).map(entry => entry.name);

export async function readSource(base: string, place: Place): Promise<Source | null> {
    const source = parseSource(await readText(joinPath(sourceFolder(base, place), 'source.json')), place.id);
    return source?.kind === place.kind ? source : null;
}

/** Every source of a home, by name; `broken` names the folders whose record cannot be read, so they are never hidden */
export async function listSources(base: string): Promise<{ sources: Source[]; broken: Place[] }> {
    const made = await foldersIn(sourcesFolder(base));
    const kinds = (Object.keys(FOLDERS) as Source['kind'][]).filter(kind => made.includes(FOLDERS[kind]));
    const places = (await Promise.all(kinds.map(async kind => (await foldersIn(joinPath(sourcesFolder(base), FOLDERS[kind]))).map((id): Place => ({ kind, id }))))).flat();
    const read = await Promise.all(places.map(async place => ({ place, source: await orNone(readSource(base, place), null) })));
    return { sources: read.flatMap(item => item.source ?? []).sort((a, b) => a.name.localeCompare(b.name)), broken: read.filter(item => !item.source).map(item => item.place) };
}

const many = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
/** What `sources`, or one kind's folder in it, says it holds: the folders that show when it is opened */
export async function countSources(base: string, only?: 'website' | 'api'): Promise<string[]> {
    const { sources, broken } = await listSources(base), all: Place[] = [...sources, ...broken];
    const count = (kind: Source['kind']) => all.filter(item => item.kind === kind).length;
    const lines = { website: many(count('website'), 'website'), api: many(count('api'), 'API') };
    return only ? [lines[only]] : [lines.website, lines.api];
}
/** What one source's folder says it holds */
export const countInside = (source: Source): string[] => source.kind === 'website' ? [many(source.website.pages.filter(page => page.file).length, 'page')] : [many(source.api.endpoints.length, 'endpoint')];

export async function writeSource(base: string, source: Source): Promise<Source> {
    const { id: _folder, ...record } = source;
    await writeText(joinPath(sourceFolder(base, source), 'source.json'), `${JSON.stringify(record, null, 2)}\n`);
    return source;
}

const queues = new Map<string, Promise<unknown>>();
function inTurn<T>(key: string, work: () => Promise<T>): Promise<T> {
    const next = (queues.get(key) ?? Promise.resolve()).catch(() => undefined).then(work);
    queues.set(key, next);
    return next;
}

/** Changes of one source run one after another, each on the record as it is on disk now: a note saved during a long refresh is kept.
 * A change that also writes or removes a page copy does it inside, so a delete never falls between the two. Giving `now` back changes nothing */
export const changeSource = <S extends Source>(base: string, source: S, change: (now: S) => S | Promise<S>): Promise<S> => inTurn(sourceFolder(base, source), async () => {
    const now = await readSource(base, source) as S | null;
    if (!now) throw new Error(`The record of "${source.name}" can no longer be read. Go back and open it again.`);
    const next = await change(now);
    return next === now ? now : await writeSource(base, next) as S;
});

const removed = new Map<string, number>();
/** How often a source was deleted at this folder. Another number than before means: it is gone, even when one with the same name stands there again */
export const timesRemoved = (key: string) => removed.get(key) ?? 0;
/** Deletes a source after the change that runs now; one that waits behind it finds nothing */
export function removeSource(base: string, place: Place): Promise<void> {
    const key = sourceFolder(base, place);
    removed.set(key, timesRemoved(key) + 1);
    return inTurn(key, async () => { await removePath(key); });
}
