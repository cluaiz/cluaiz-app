import { CepError } from '../../api/client/cep';
import { joinPath, listFolder, readText, removePath, writeText } from '../notebook/disk/diskApi';
import { parseSource, type Source } from './record';
import { skillText } from './skillText';

/** Where a home keeps its sources. `base` is the home's own folder in the Engine's workspace (a project's `folder`), never a linked folder */
export const sourcesFolder = (base: string) => joinPath(base, '.agents', 'skills', 'sources');
export const sourceFolder = (base: string, id: string) => joinPath(sourcesFolder(base), id);
const missing = (error: unknown) => error instanceof CepError && error.code === -32004;

export async function readSource(base: string, id: string): Promise<Source | null> {
    return parseSource(await readText(joinPath(sourceFolder(base, id), 'source.json')), id);
}

/** Every source of a home, by name; `broken` names the folders whose record cannot be read, so they are never hidden */
export async function listSources(base: string): Promise<{ sources: Source[]; broken: string[] }> {
    const folders = await listFolder(sourcesFolder(base)).catch(error => { if (missing(error)) return []; throw error; });
    const read = await Promise.all(folders.filter(entry => entry.isFolder).map(async entry => ({ id: entry.name,
        source: await readSource(base, entry.name).catch(error => { if (missing(error)) return null; throw error; }) })));
    return { sources: read.flatMap(item => item.source ?? []).sort((a, b) => a.name.localeCompare(b.name)), broken: read.filter(item => !item.source).map(item => item.id) };
}

/** The record first, then what chats read, so SKILL.md never names more than the record holds */
export async function writeSource(base: string, source: Source): Promise<Source> {
    const { id, ...record } = source;
    await writeText(joinPath(sourceFolder(base, id), 'source.json'), `${JSON.stringify(record, null, 2)}\n`);
    await writeText(joinPath(sourceFolder(base, id), 'SKILL.md'), skillText(source));
    return source;
}

/** Changes of one source run one after another, each on the record as it is on disk now: a note saved during a long refresh is kept */
const queues = new Map<string, Promise<unknown>>();
export function changeSource<S extends Source>(base: string, source: S, change: (now: S) => S): Promise<S> {
    const key = sourceFolder(base, source.id), next = (queues.get(key) ?? Promise.resolve()).catch(() => undefined).then(async () => {
        const now = await readSource(base, source.id);
        if (!now || now.kind !== source.kind) throw new Error(`The record of "${source.name}" can no longer be read. Go back to the list and open it again.`);
        return await writeSource(base, change(now as S)) as S;
    });
    queues.set(key, next);
    return next;
}

export const removeSource = (base: string, id: string) => removePath(sourceFolder(base, id));
