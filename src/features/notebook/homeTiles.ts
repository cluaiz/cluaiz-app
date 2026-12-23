import { sourcesTile } from '../sources/look';
import { openSources } from '../sources/addSourceMenu';
import { countAgents, inAgentsFolder } from './agentsFolder';
import type { DiskFixed } from './disk/DiskFolder';
import { Bot } from './icons';
import { openWorkRoute, type WorkRoute } from './workNavigation';

/** What stands first in a project and in Personal: `.agents` (what an agent follows) and `sources` (what chats can look up) beside it. `folder` is the project's own folder: one that is `.agents`, or inside one, shows only what is on disk */
export const homeTiles = (base: string, name: string, route: WorkRoute, folder?: string): DiskFixed[] => inAgentsFolder(folder) ? [] : [
    { name: '.agents', icon: Bot, folder: true, color: 'color-mix(in srgb, var(--status-info) 70%, var(--bg-tertiary))', iconColor: 'white', text: `Agent files of ${name}`, inside: () => countAgents(base),
        open: () => openWorkRoute({ viewId: route.viewId, projectId: route.projectId, area: 'agent' }) },
    sourcesTile(base, () => openSources(route)),
];
