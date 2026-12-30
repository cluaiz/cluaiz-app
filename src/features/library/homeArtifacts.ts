import { Layers } from '@cluaiz/ui/icon';
import { artifactsApi, type ArtifactItem } from '../../api/engine/artifacts/artifacts.api';
import { joinPath } from '../notebook/disk/diskApi';
import type { DiskFixed } from '../notebook/disk/DiskFolder';

/** A project, or Personal, which has no `projectId`: the items of the chats that belong to no project */
export interface ArtifactHome { projectId?: string; name: string }

export const belongsTo = ({ projectId }: ArtifactHome, item: ArtifactItem) => projectId ? item.project_id === projectId : !item.project_id;

/** How many items a home has. The Engine counts them, so no list is read for it. */
export async function countArtifacts(projectId?: string): Promise<string[]> {
    const { total } = await artifactsApi.list({ limit: 1, ...(projectId ? { project_id: projectId } : { personal: true }) });
    return [`${total} ${total === 1 ? 'item' : 'items'}`];
}

/** `artifacts` as the first fixed tile of a home. The Engine keeps all items in one folder of its own, not in the home, so a folder named
 *  `artifacts` on disk is another entry beside this tile, which then says "Made by AI" */
export const artifactsTile = (base: string, projectId: string | undefined, open: () => void): DiskFixed => ({ name: 'artifacts', icon: Layers, folder: true, path: joinPath(base, '.artifact'), open,
    inside: () => countArtifacts(projectId), text: 'Websites, documents and pictures the AI made in the chats here', color: 'color-mix(in srgb, var(--status-success) 70%, var(--bg-tertiary))', iconColor: 'white', hint: 'Made by AI' });
