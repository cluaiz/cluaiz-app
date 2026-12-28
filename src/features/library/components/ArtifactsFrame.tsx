import React from 'react';
import { Input } from '@cluaiz/ui/input';
import { Skeleton } from '@cluaiz/ui/feedback';
import { Lucide } from '@cluaiz/ui/icon';
import { PageBar } from '@cluaiz/ui/layout';

export const APP_GRID = 'grid gap-lg [grid-template-columns:repeat(auto-fill,minmax(min(100%,24rem),1fr))]';

interface FrameProps {
    title?: string;
    /** Whose artifacts they are; `onBack` leads there */
    place?: string;
    onBack?: () => void;
    backLabel?: string;
    query?: string;
    onQuery?: (text: string) => void;
    actions?: React.ReactNode;
    children: React.ReactNode;
}

/** The page of the artifacts: one bar with its name and the search, and one column under it. */
export function ArtifactsFrame({ title = 'Artifacts', place, onBack, backLabel, query = '', onQuery, actions, children }: FrameProps) {
    return <div className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col bg-[var(--bg-primary)] text-[var(--text-primary)]">
        <PageBar onBack={onBack} backLabel={backLabel ?? (place && `Back to ${place}`)} actions={<>
            <Input type="search" sizeVariant="sm" wrapperClassName="w-36 sm:w-64" aria-label="Search artifacts" placeholder="Search artifacts" leftIcon={<Lucide.Search className="h-3.5 w-3.5" />}
                value={query} readOnly={!onQuery} onChange={event => onQuery?.(event.target.value)} />
            {actions}
        </>}>
            <h1 className="shrink-0 text-base font-semibold">{title}</h1>
            {place && <span title={place} className="hidden min-w-0 truncate text-sm text-[var(--text-muted)] sm:block">{place}</span>}
        </PageBar>
        <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar"><div className="mx-auto w-full max-w-7xl space-y-xl p-md sm:p-xl">{children}</div></div>
    </div>;
}

/** Large cards and rows in the places of the real ones, while the first list is on the way */
export const ArtifactsPlaceholder = () => <div role="status" aria-label="Loading Artifacts" aria-busy="true" className="space-y-xl">
    <div className={APP_GRID}>{[0, 1, 2].map(at => <div key={at} className={`overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] ${at ? 'hidden sm:block' : ''}`}>
        <Skeleton className="aspect-[16/10] w-full rounded-none" />
        <div className="space-y-sm p-md"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-3 w-1/3" /><Skeleton className="h-3 w-2/3" /></div>
    </div>)}</div>
    <div className="divide-y divide-[var(--border-color)]">{[0, 1, 2, 3].map(at => <div key={at} className="flex gap-md py-md">
        <Skeleton className="aspect-[16/10] w-20 shrink-0 sm:w-40" />
        <div className="flex-1 space-y-sm"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-3 w-1/4" /></div>
    </div>)}</div>
</div>;

/** The page while its code or its first list is on the way: what comes has the same frame. */
export const ArtifactsOpening = ({ place, onBack }: { place?: string; onBack?: () => void }) => <ArtifactsFrame place={place} onBack={onBack}><ArtifactsPlaceholder /></ArtifactsFrame>;
