import { useState, type ReactNode } from 'react';
import { ChevronRight, Folder, FolderOpen, User } from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import type { FlowSummary, Home } from '../../../api/engine/automation';
import type { FlowGroup } from './flowGroups';

/** Rows of one group, or of the flat list, drawn at once */
const PAGE = 50;

/** The heading of a group */
export const GROUP_ROW = 'flex h-9 w-full cursor-pointer items-center gap-sm rounded-[calc(var(--radius-md)-var(--space-xs))] px-sm text-left text-sm transition-colors hover:bg-[var(--state-hover)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent-color)]';

export function FlowRows({ flows, row }: { flows: FlowSummary[]; row: (flow: FlowSummary) => ReactNode }) {
    const [limit, setLimit] = useState(PAGE), left = flows.length - limit;
    return <>
        {flows.slice(0, limit).map(row)}
        {left > 0 && <div className="py-xs text-center"><Button size="sm" variant="ghost" onClick={() => setLimit(limit + PAGE)}>Show {Math.min(PAGE, left)} more of {left}</Button></div>}
    </>;
}

/** A place or folder with its automations; it opens and closes */
export function FlowGroupView({ group, isOpen, onOpen, row, readingIn, top = false }: {
    group: FlowGroup; isOpen: (group: FlowGroup) => boolean; onOpen: (group: FlowGroup, open: boolean) => void; row: (flow: FlowSummary) => ReactNode;
    /** Automations of a place whose folder is not known yet */
    readingIn: (home: Home) => number;
    /** A folder with no place above it */
    top?: boolean;
}) {
    const open = isOpen(group), place = group.kind === 'place', Icon = !place ? (open ? FolderOpen : Folder) : group.home === null ? User : FolderOpen;
    const reading = place && open ? readingIn(group.home) : 0;
    return <div role="group" aria-label={place ? group.name : `Folder ${group.name}`} className={place ? 'border-t border-[var(--border-color)]/60 py-xs first:border-t-0 first:pt-0 last:pb-0' : undefined}>
        <button type="button" aria-expanded={open} onClick={() => onOpen(group, !open)}
            className={`${GROUP_ROW} ${place ? 'font-semibold text-[var(--text-primary)]' : `${top ? '' : 'pl-7'} font-medium text-[var(--text-secondary)]`}`}>
            <ChevronRight className={`h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform ${open ? 'rotate-90' : ''}`} aria-hidden="true" />
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 truncate">{group.name.replace(/\//g, ' / ')}</span>
            <span className="text-xs font-normal tabular-nums text-[var(--text-muted)]">{group.count}</span>
            {reading > 0 && <span role="status" className="ml-auto text-xs font-normal text-[var(--text-muted)]">Reading folders: {reading} left</span>}
        </button>
        {open && <div className={place || top ? undefined : 'pl-5'}>
            {group.folders.map(folder => <FlowGroupView key={folder.key} group={folder} isOpen={isOpen} onOpen={onOpen} row={row} readingIn={readingIn} />)}
            <FlowRows flows={group.flows} row={row} />
        </div>}
    </div>;
}
