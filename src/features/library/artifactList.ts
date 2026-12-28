import type { LibraryAsset } from './types';

export interface ArtifactGroup { projectId: string | null; latest: number; assets: LibraryAsset[] }

/** Pinned ones first, then the newest */
export const byPlace = (a: LibraryAsset, b: LibraryAsset) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.latestTimestamp - a.latestTimestamp;

/** What can be opened and used (websites and apps) apart from the files, and the files by their project, the one with the newest file first. */
export function artifactParts(assets: readonly LibraryAsset[]): { apps: LibraryAsset[]; groups: ArtifactGroup[] } {
    const apps: LibraryAsset[] = [], groups = new Map<string | null, ArtifactGroup>();
    for (const asset of assets) {
        if (asset.group === 'pages') { apps.push(asset); continue; }
        const projectId = asset.item?.project_id ?? null, group = groups.get(projectId);
        if (!group) groups.set(projectId, { projectId, latest: asset.latestTimestamp, assets: [asset] });
        else { group.assets.push(asset); group.latest = Math.max(group.latest, asset.latestTimestamp); }
    }
    for (const group of groups.values()) group.assets.sort(byPlace);
    return { apps: apps.sort(byPlace), groups: [...groups.values()].sort((a, b) => b.latest - a.latest) };
}

/** The first `most` files over all groups; a group with none of them is left out. */
export function firstOf(groups: readonly ArtifactGroup[], most: number): ArtifactGroup[] {
    const shown: ArtifactGroup[] = [];
    for (const group of groups) {
        if (most <= 0) break;
        shown.push({ ...group, assets: group.assets.slice(0, most) });
        most -= group.assets.length;
    }
    return shown;
}

/** The folder a file lies in, as the system writes it. */
export function folderOfPath(path: string): string {
    const plain = path.replace(/^\\\\\?\\(UNC\\)?/, (_, unc) => unc ? '\\\\' : ''), end = Math.max(plain.lastIndexOf('/'), plain.lastIndexOf('\\'));
    return end > 0 ? plain.slice(0, end) : plain;
}
