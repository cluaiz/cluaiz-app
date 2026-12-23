import { sourcesTile } from '../sources/look';
import { openSources } from '../sources/addSourceMenu';
import type { DiskFixed } from './disk/DiskFolder';
import { Bot } from './icons';
import { openWorkRoute, type WorkRoute } from './workNavigation';

/** What stands first in a project and in Personal: `.agents` (what an agent follows) and `sources` (what chats can look up) beside it */
export const homeTiles = (base: string, name: string, route: WorkRoute): DiskFixed[] => [
    { name: '.agents', icon: Bot, folder: true, color: 'color-mix(in srgb, var(--status-info) 70%, var(--bg-tertiary))', iconColor: 'white', text: `Agent files of ${name}`,
        open: () => openWorkRoute({ viewId: route.viewId, projectId: route.projectId, area: 'agent' }) },
    sourcesTile(base, () => openSources(route)),
];
