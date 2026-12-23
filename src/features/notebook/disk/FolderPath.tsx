import React from 'react';
import { BackButton, Button } from '@cluaiz/ui/button';
import { ChevronRight } from '../icons';

/** Where we are inside a project: each part goes there; Back goes up one, or out of the first */
export function FolderPath({ parts, onOpen, onBack, children }: { parts: string[]; onOpen: (depth: number) => void; onBack?: () => void; children?: React.ReactNode }) {
    const last = parts.length - 1;
    return <nav className="mb-md flex min-w-0 flex-wrap items-center gap-xs text-sm text-[var(--text-muted)]" aria-label="Folder path">
        {(last > 0 || onBack) && <BackButton className="mr-xs" label={last > 0 ? 'Up one folder' : 'Back'} onClick={() => (last > 0 ? onOpen(last - 1) : onBack?.())} />}
        {parts.map((name, i) => <React.Fragment key={i}>
            {i > 0 && <ChevronRight className="h-3 w-3" />}
            <Button variant="bare" type="button" onClick={() => onOpen(i)} aria-current={i === last ? 'page' : undefined} className={`truncate max-w-[180px] cursor-pointer hover:text-[var(--text-primary)] ${i === last ? 'font-semibold text-[var(--text-primary)]' : ''}`}>{name}</Button>
        </React.Fragment>)}
        {children}
    </nav>;
}
