import React, { useEffect, useState } from 'react';
import { Skeleton } from '@cluaiz/ui/feedback';
import { PageBar } from '@cluaiz/ui/layout';

export type ContentShape = 'page' | 'picture' | 'document' | 'pdf' | 'table' | 'text' | 'file';

/** Content that is here sooner needs no skeleton: it would only flash */
const LATE_MS = 150;
let showing = 0;

const WIDTHS = ['w-full', 'w-11/12', 'w-4/5', 'w-full', 'w-5/6', 'w-2/3'];
const Lines = ({ className = '' }: { className?: string }) => <div className={`space-y-md ${className}`}>
    {Array.from({ length: 48 }, (_, at) => at % 9 === 0 ? <Skeleton key={at} className={`h-6 w-2/5 ${at ? 'mt-xl' : ''}`} /> : <Skeleton key={at} className={`h-3 ${WIDTHS[at % WIDTHS.length]}`} />)}
</div>;

const SHAPES: Record<ContentShape, () => React.ReactNode> = {
    page: () => <div className="flex h-full flex-col gap-lg p-lg">
        <Skeleton className="h-10 w-full shrink-0" /><Skeleton className="min-h-0 w-full flex-1" />
        <div className="flex h-1/3 shrink-0 gap-lg"><Skeleton className="h-full flex-1" /><Skeleton className="h-full flex-1" /><Skeleton className="hidden h-full flex-1 sm:block" /></div>
    </div>,
    picture: () => <div className="h-full p-md"><Skeleton className="h-full w-full" /></div>,
    // The column, the sheet and the bar have the measures of `ChatArtifactView`, `PdfView` and `SheetView`
    document: () => <div className="p-xl"><Lines className="mx-auto max-w-[760px]" /></div>,
    pdf: () => <div className="h-full bg-[var(--bg-secondary)] p-md"><div className="mx-auto aspect-[1/1.414] w-full max-w-[900px] border border-[var(--border-color)] bg-[var(--bg-primary)] p-[8%]"><Lines /></div></div>,
    table: () => <>
        <div className="flex items-center border-b border-[var(--border-color)] px-md py-sm"><Skeleton className="h-9 w-full max-w-xs" /><Skeleton className="ml-auto h-3 w-16" /></div>
        {Array.from({ length: 40 }, (_, at) => <div key={at} className="flex h-10 items-center gap-lg border-b border-[var(--border-color)] px-md">
            {[0, 1, 2, 3, 4].map(cell => <Skeleton key={cell} className={`h-3 flex-1 ${cell > 2 ? 'hidden sm:block' : ''}`} />)}</div>)}
    </>,
    text: () => <div className="p-md"><Lines /></div>,
    file: () => <div className="flex h-full flex-col items-center justify-center gap-md"><Skeleton className="h-4 w-60 max-w-full" /><Skeleton className="h-8 w-32" /></div>,
};

/** The place of the content of a file while it is read, filled with the shape of what comes. */
export function ContentSkeleton({ shape, label = 'Loading the item' }: { shape: ContentShape; label?: string }) {
    // The next step of the same opening goes on where the one before was
    const [late, setLate] = useState(() => showing > 0);
    useEffect(() => {
        if (late) { showing++; return () => { showing--; }; }
        const soon = setTimeout(() => setLate(true), LATE_MS);
        return () => clearTimeout(soon);
    }, [late]);
    return <div role="status" aria-label={label} aria-busy="true" data-content-skeleton={shape} className="min-h-0 w-full flex-1 overflow-hidden">{late && SHAPES[shape]()}</div>;
}

/** An item before anything is known of it */
export const ItemOpening = ({ onBack }: { onBack: () => void }) => <div className="flex h-full min-h-0 w-full flex-1 flex-col bg-[var(--bg-primary)]">
    <PageBar className="bg-[var(--bg-secondary)]" onBack={onBack} title={<Skeleton className="h-4 w-40" />} /><ContentSkeleton shape="page" />
</div>;
