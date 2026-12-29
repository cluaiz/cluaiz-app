import * as Icons from '@cluaiz/ui/icon';
import { Skeleton } from '@cluaiz/ui/feedback';
import { ARTIFACTS_VIEW, artifactOfView, openWorkRoute, useWorkRoute } from '../../notebook/workNavigation';
import { ArtifactsOpening } from './ArtifactsFrame';
import { ItemOpening } from './ContentSkeleton';
import { LibraryLayout } from './LibraryLayout';

const nothing = () => undefined;

/** The place of the tabs while the first list is read */
export const TabsPlaceholder = () => <Skeleton className="h-[2.375rem] w-72 max-w-full" />;

/** Empty cards in the grid of the real ones */
export function CardsPlaceholder({ label, count = 6 }: { label: string; count?: number }) {
    return <div role="status" aria-label={label} aria-busy="true" className="grid gap-lg" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 17rem), 1fr))' }}>
        {Array.from({ length: count }, (_, at) => <div key={at} className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]">
            <Skeleton className="aspect-[16/10] w-full rounded-none" />
            <div className="space-y-sm p-md"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/2" /><Skeleton className="h-3 w-2/5" /></div>
        </div>)}
    </div>;
}

/** The frame of the Library while its first list is on the way: the page that comes has the same one. `made`: of the Artifacts page. */
export function LibraryOpening({ made = false }: { made?: boolean }) {
    const { viewId } = useWorkRoute();
    if (made) return artifactOfView(viewId) ? <ItemOpening onBack={() => openWorkRoute({ viewId: ARTIFACTS_VIEW })} /> : <ArtifactsOpening />;
    return <LibraryLayout title="Library" icon={Icons.Image} count={0} units={['Item', 'Items']} placeholder="Search the Library" searchQuery="" setSearchQuery={nothing}
        viewMode="grid" setViewMode={nothing} sortOption="newest" setSortOption={nothing} tabs={<TabsPlaceholder />} status="">
        <CardsPlaceholder label="Loading the Library" />
    </LibraryLayout>;
}
