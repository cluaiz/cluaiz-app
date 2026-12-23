import { joinPath, readText } from '../notebook/disk/diskApi';
import { forgetKey, lostKey } from './apiKey';
import { changeSource, listSources, orNone, removeSource, sourceFolder, writeSource, type Place } from './disk';
import type { Home, Kind } from './kinds';
import { FORMAT, NAME_LENGTH, nameProblem, parseSource, slug, type Source } from './record';

/** What every kind has: a name chats find it by, and a note on when to use it */
export interface About { name: string; note: string; /** Taken from the address or the title, not typed: a used one gets a number */ suggested?: boolean }
const kept = (about: About) => ({ name: about.name.trim(), note: about.note.trim() });

/** What a new or renamed source of this home cannot take: chats find a source by its name, whichever kind it is */
async function taken(base: string, but?: Source) {
    const { sources, broken } = await listSources(base);
    return { names: sources.filter(item => item.kind !== but?.kind || item.id !== but.id).map(item => item.name), folders: [...sources, ...broken].map(item => item.id) };
}

function freeName(name: string, names: string[]): string {
    const used = new Set(names.map(item => item.toLowerCase()));
    for (let at = 1; ; at++) { const next = at === 1 ? name : `${name.slice(0, NAME_LENGTH - ` ${at}`.length).trim()} ${at}`; if (!used.has(next.toLowerCase())) return next; }
}

/** Adds a source from what a form holds, or says what is wrong with it. A key already saved is taken back when its record cannot be written */
export async function addSource<T>(home: Home, kind: Kind<T>, draft: T, about: About): Promise<Source | string> {
    const wrong = kind.problem(draft) ?? nameProblem(about.name, []);
    if (wrong) return wrong;
    const { names, folders } = await taken(home.base), name = about.suggested ? freeName(about.name.trim(), names) : about.name, used = nameProblem(name, names);
    if (used) return used;
    const source = await kind.make({ format: FORMAT, id: slug(name, folders, 'source'), created: new Date().toISOString(), ...kept({ ...about, name }) }, draft, home);
    try { return await writeSource(home.base, source); }
    catch (reason) { await kind.release?.(source, home).catch(() => undefined); throw reason; }
}

/** Saves a new name or note, or says why the name cannot be used. Its folder keeps its name, so nothing that points to it breaks */
export async function editSource(home: Home, source: Source, about: About): Promise<Source | string> {
    const wrong = nameProblem(about.name, about.name.trim() === source.name ? [] : (await taken(home.base, source)).names);
    return wrong ?? await changeSource(home.base, source, now => ({ ...now, ...kept(about) }));
}

/** Deletes a source: its key first, so none stays in the Engine unseen, then its folder. Also one whose record cannot be read */
export async function deleteSource(home: Home, place: Place): Promise<void> {
    if (place.kind === 'api') {
        const text = await orNone(readText(joinPath(sourceFolder(home.base, place), 'source.json')), ''), source = parseSource(text, place.id);
        await forgetKey(home, source?.kind === 'api' ? source.api.connection : lostKey(home, place.id, text, (await listSources(home.base)).sources.map(item => item.kind === 'api' ? item.api.connection : undefined)));
    }
    await removeSource(home.base, place);
}
