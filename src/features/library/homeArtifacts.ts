import { Layers } from '@cluaiz/ui/icon';
import { artifactsApi, type ArtifactItem } from '../../api/engine/artifacts/artifacts.api';
import { joinPath } from '../notebook/disk/diskApi';
import { plainPath, type DiskFixed, type DiskLook } from '../notebook/disk/DiskFolder';
import type { DiskEntry } from '../notebook/disk/diskApi';

/** A project, or Personal, which has no `projectId`: the items of the chats that belong to no project */
export interface ArtifactHome { projectId?: string; name: string }

export const belongsTo = ({ projectId }: ArtifactHome, item: ArtifactItem) => projectId ? item.project_id === projectId : !item.project_id;

/** How many items a home has, without those in Trash. The Engine counts them, so no list is read for it. */
export async function countArtifacts(projectId?: string): Promise<string[]> {
    const { total } = await artifactsApi.list({ limit: 1, ...(projectId ? { project_id: projectId } : { personal: true }) });
    return [`${total} ${total === 1 ? 'item' : 'items'}`];
}

/** `artifacts` as the first fixed tile of a home. The Engine keeps the items in this folder, so the folder on disk is this tile and not a second one */
export const artifactsTile = (base: string, projectId: string | undefined, open: () => void): DiskFixed => ({ name: 'artifacts', icon: Layers, folder: true, path: joinPath(base, 'artifacts'), open,
    inside: () => countArtifacts(projectId), text: 'Websites, documents and pictures the AI made in the chats here', color: 'color-mix(in srgb, var(--status-success) 70%, var(--bg-tertiary))', iconColor: 'white', hint: 'Made by AI' });

/** The same tile in the list of files beside a chat. There it opens in its place, so the chat stays; its menu leads to the page, and it is not renamed or deleted. */
export const artifactsLook = (base: string, projectId: string, openPage: () => void) => {
    const { icon, iconColor, color, text, inside, path } = artifactsTile(base, projectId, openPage);
    const look: DiskLook = { icon, iconColor, color, text, inside, menu: [{ value: 'page', label: 'Open Artifacts', icon: Layers, onSelect: openPage }] };
    return (entry: DiskEntry): DiskLook | undefined => entry.isFolder && plainPath(entry.path) === plainPath(path!) ? look : undefined;
};
