import { useState, type ReactNode } from 'react';
import { Database, Plus } from '@cluaiz/ui/icon';
import { toast } from '@cluaiz/ui/feedback';
import { errorMessage } from '../../api/client/errors';
import type { DiskCreator } from '../notebook/disk/DiskFolder';
import { openWorkRoute, type WorkRoute } from '../notebook/workNavigation';
import { FOLDERS } from './disk';
import { KINDS, type Home, type Kind } from './kinds';
import { KIND_LOOK } from './look';
import type { Source } from './record';
import { refreshSite, unread } from './refresh';
import { AddSource } from './SourceDialogs';

/** What a + offers. A link is not kept as a folder, so it is not among them */
const OFFERED = KINDS.filter(kind => kind.id !== 'link');
/** The address of `sources` of a home, or of one folder in it */
export const openSources = (route: WorkRoute, trail: string[] = [], file?: string) => openWorkRoute({ viewId: route.viewId, projectId: route.projectId, area: 'sources', trail, file });

/** "Add source" for a +: it asks website or API (inside one of their folders it is that one), then shows its dialog and opens what was added */
export function useAddSource(home: Home | undefined, route: WorkRoute, onAdded?: (source: Source) => void): { creators: (folder?: string) => DiskCreator[]; dialog: ReactNode } {
    const [kind, setKind] = useState<Kind<object> | null>(null);
    const icon = (id: Source['kind']) => KIND_LOOK[id].icon ?? Plus;
    const added = (source: Source) => {
        setKind(null);
        onAdded?.(source);
        // Its pages are copied while its folder is open
        if (home && source.kind === 'website') void refreshSite(home.base, source, unread(source)).catch(reason => toast.error(errorMessage(reason)));
        openSources(route, [FOLDERS[source.kind], source.id]);
    };
    return {
        creators: folder => {
            if (!home) return [];
            const one = OFFERED.find(item => FOLDERS[item.id] === folder);
            return [one ? { label: one.add, icon: icon(one.id), onSelect: () => setKind(one) }
                : { label: 'Add source', icon: Database, items: OFFERED.map(item => ({ value: item.id, label: item.label, icon: icon(item.id), onSelect: () => setKind(item) })) }];
        },
        dialog: home && kind && <AddSource home={home} kind={kind} onAdded={added} onClose={() => setKind(null)} />,
    };
}
