import { Database, Plus } from '@cluaiz/ui/icon';
import { inAgentsFolder } from '../notebook/agentsFolder';
import type { DiskCreator } from '../notebook/disk/DiskFolder';
import { openWorkRoute, type WorkRoute } from '../notebook/workNavigation';
import { FOLDERS } from './disk';
import { KINDS } from './kinds';
import { KIND_LOOK } from './look';
import { NEW } from './place';

/** What a + offers. A link is not kept as a folder, so it is not among them */
const OFFERED = KINDS.filter(kind => kind.id !== 'link');
/** The address of `sources` of a home, or of one place in it */
export const openSources = (route: WorkRoute, trail: string[] = [], file?: string) => openWorkRoute({ viewId: route.viewId, projectId: route.projectId, area: 'sources', trail, file });

/** "Add source" for a +: it asks website or API, and inside one of their folders it is that one; each opens its page. Nothing inside an `.agents` folder; `root` is the project's own folder */
export function addSourceMenu(route: WorkRoute, folder?: string, root?: string): DiskCreator[] {
    if (inAgentsFolder(root, route.trail)) return [];
    const icon = (id: keyof typeof KIND_LOOK) => KIND_LOOK[id].icon ?? Plus, open = (id: keyof typeof KIND_LOOK) => () => openSources(route, [FOLDERS[id], NEW]);
    const one = OFFERED.find(kind => FOLDERS[kind.id] === folder);
    return [one ? { label: one.add, icon: icon(one.id), onSelect: open(one.id) }
        : { label: 'Add source', icon: Database, items: OFFERED.map(({ id, label }) => ({ value: id, label, icon: icon(id), onSelect: open(id) })) }];
}
