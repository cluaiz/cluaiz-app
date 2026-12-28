import * as Icons from '@cluaiz/ui/icon';
import { Skeleton } from '@cluaiz/ui/feedback';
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

/** The frame of the Library, or of Artifacts, while its first list is on the way: the page that comes has the same one. */
export function LibraryOpening({ made = false, place, onBack }: { made?: boolean; place?: string; onBack?: () => void }) {
    return <LibraryLayout title={made ? 'Artifacts' : 'Library'} place={place} onBack={onBack} icon={made ? Icons.Layers as typeof Icons.Image : Icons.Image}
        count={0} units={['Item', 'Items']} placeholder={made ? 'Search artifacts' : 'Search the Library'} searchQuery="" setSearchQuery={nothing}
        viewMode="grid" setViewMode={nothing} sortOption="newest" setSortOption={nothing} tabs={<TabsPlaceholder />} status="">
        <CardsPlaceholder label={made ? 'Loading Artifacts' : 'Loading the Library'} />
    </LibraryLayout>;
}
