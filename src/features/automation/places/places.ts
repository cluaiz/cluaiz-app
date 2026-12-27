import type { FlowRun, Home } from '../../../api/engine/automation';
import type { EngineProject } from '../../../api/engine/projects/projects.api';

/** Where automations live: Personal (`home` null) or one project, with the folders the Engine names it by in a run */
export interface Place { home: Home; name: string; folders: string[] }
/** What the lists show: every place, or one */
export interface Scope { all: boolean; home: Home }

/** A folder as the Engine compares run projects (`project_key`): forward slashes, no trailing slash, lower case */
export const folderKey = (folder: string) => folder.replace(/\\/g, '/').replace(/^\/\/\?\//, '').replace(/\/+$/, '').toLowerCase();

/** Personal first, then the projects by name */
export function placesFrom(projects: EngineProject[], personal: (string | undefined)[]): Place[] {
    return [{ home: null, name: 'Personal', folders: personal.filter((folder): folder is string => Boolean(folder)).map(folderKey) },
        ...projects.map(project => ({ home: project.id, name: project.name, folders: [...new Set([project.work_dir, project.folder].filter(Boolean).map(folderKey))] }))
            .sort((a, b) => a.name.localeCompare(b.name))];
}

/** The place a run belongs to. A project wins over Personal: the folder open in the Engine can be a project's own. */
export function placeOfRun(run: Pick<FlowRun, 'project'>, places: Place[]): Place | undefined {
    if (!run.project) return undefined;
    const key = folderKey(run.project);
    return places.find(place => place.home !== null && place.folders.includes(key)) ?? places.find(place => place.folders.includes(key));
}

/** The name of a run's place; a folder that is no place any more is named by its last part */
export const placeName = (run: Pick<FlowRun, 'project'>, places: Place[]) =>
    placeOfRun(run, places)?.name ?? (run.project ? run.project.replace(/[\\/]+$/, '').split(/[\\/]/).at(-1)! : 'Unknown place');

/** One automation among all places: two places can hold the same name */
export const idIn = (home: Home, name: string) => `${home ?? ''}/${name}`;

/** Runs `work` for every item, `most` at a time, so that many projects do not become many calls at once */
export async function fewAtOnce<T>(items: readonly T[], most: number, work: (item: T) => Promise<void>): Promise<void> {
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(most, items.length) }, async () => { while (next < items.length) await work(items[next++]); }));
}
