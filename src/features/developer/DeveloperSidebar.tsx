import { lazy, Suspense, useEffect } from 'react';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { Tabs } from '@cluaiz/ui/navigation';
import { useApiStore } from '../../store/api/useApiStore';
import { showPage } from '../../store/ui/useLayoutStore';
import { ApiSidebar } from '../api/components/ApiSidebar';
import type { DeveloperSide } from './developerPlace';
import { openDeveloper } from './openDeveloper';

const SdkShowcaseNav = lazy(() => import('../extensions/SdkShowcaseNav').then(m => ({ default: m.SdkShowcaseNav })));
const SIDES: { id: DeveloperSide; label: string }[] = [{ id: 'apis', label: 'APIs' }, { id: 'sdk', label: 'SDK' }];

/** The sidebar of Developer, docked and as a flyout: APIs | SDK under the title, and the list of the open one */
export function DeveloperSidebar({ side, onNavigate }: { side: DeveloperSide; onNavigate?: () => void }) {
    // On a phone this list is there without its page, which reads the endpoints elsewhere
    useEffect(() => {
        const { apiData, isLoadingData, loadApiData } = useApiStore.getState();
        if (side === 'apis' && !apiData.length && !isLoadingData) void loadApiData();
    }, [side]);
    return <div className="flex min-h-0 flex-1 flex-col gap-sm overflow-hidden">
        <div className="shrink-0 px-sm">
            <Tabs<DeveloperSide> variant="segment" size="sm" fullWidth aria-label="Developer" value={side} onChange={openDeveloper} items={SIDES} />
        </div>
        {side === 'apis' ? <div className="flex min-h-0 flex-1 flex-col overflow-hidden"><ApiSidebar /></div>
            : <Suspense fallback={<PageSkeleton variant="list" label="Loading components" />}><SdkShowcaseNav onNavigate={() => { onNavigate?.(); showPage(); }} /></Suspense>}
    </div>;
}
