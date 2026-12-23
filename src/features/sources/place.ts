import { FOLDERS, type Place } from './disk';
import type { Source } from './record';

/** Pages of `sources` that are not a folder on disk: a folder's name never starts with + */
export const NEW = '+new', FIND = '+find';
interface Held { sources: Source[]; broken: Place[] }
const inFolder = (held: Held, folder: string) => [...held.sources, ...held.broken].filter(item => FOLDERS[item.kind] === folder);

/**
 * Which page the trail shows and the path above it. A kind's folder with nothing in it is its add page at once, and its path
 * leaves the empty folder out, so Back is `sources`. `held` is null while the list loads; `failed`: it could not be read
 */
export function placeOf(trail: string[], held: Held | null, failed: boolean): { adding?: string; path: string[] } {
    const [folder, id] = trail, path = ['sources', ...trail];
    if (folder !== FOLDERS.website && folder !== FOLDERS.api) return { path };
    const empty = Boolean(held) && !failed && !inFolder(held!, folder).length, title = folder === FOLDERS.api ? 'New API' : 'New website';
    if (empty && (trail.length === 1 || id === NEW)) return { adding: folder, path: ['sources', title] };
    return trail.length === 2 && id === NEW ? { adding: folder, path: ['sources', folder, title] } : { path };
}

/** Where to go once `one` is deleted: its folder, or `sources` when it was the last */
export const afterRemoving = (held: Held, one: Place): string[] => {
    const folder = FOLDERS[one.kind];
    return inFolder(held, folder).some(item => item.id !== one.id) ? [folder] : [];
};
