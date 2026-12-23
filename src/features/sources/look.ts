import { Database, Globe, Link2, Plug } from '@cluaiz/ui/icon';
import type { DiskFixed, DiskLook } from '../notebook/disk/DiskFolder';
import { countSources, sourcesFolder } from './disk';
import type { Source } from './record';

const tint = (color: string) => `color-mix(in srgb, ${color} 70%, var(--bg-tertiary))`;
/** The folder of each kind: its icon and colour come by themselves, for the kind's folder and for every source in it */
export const KIND_LOOK: Record<Source['kind'], DiskLook> = {
    website: { icon: Globe, color: tint('var(--status-info)'), iconColor: 'white' },
    api: { icon: Plug, color: tint('var(--status-warning)'), iconColor: 'white' },
    link: { icon: Link2, color: tint('var(--status-success)'), iconColor: 'white' },
};

/** `sources` as a fixed tile beside `.agents`. It lives in the home's own folder, which for a linked project is another one than the files shown */
export const sourcesTile = (base: string, open: () => void): DiskFixed => ({ name: 'sources', icon: Database, folder: true, path: sourcesFolder(base), open, inside: () => countSources(base),
    text: 'Websites and APIs the chats here can use', color: tint('color-mix(in srgb, var(--status-info) 50%, var(--status-error))'), iconColor: 'white' });
