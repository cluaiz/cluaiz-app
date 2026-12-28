import { useState } from 'react';
import { ChevronRight, FolderOpen, Plus } from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import type { Home } from '../../../api/engine/automation';
import type { Place } from '../places/places';
import { GROUP_ROW } from './FlowList';

const PAGE = 50;

/** The projects that have no automation yet, in one group below the others; each can get its first one here */
export function EmptyPlaces({ places, open, onOpen, onNew }: { places: Place[]; open: boolean; onOpen: (open: boolean) => void; onNew: (home: Home) => void }) {
    const [limit, setLimit] = useState(PAGE), left = places.length - limit;
    if (!places.length) return null;
    return <div role="group" aria-label="Projects without automations" className="border-t border-[var(--border-color)]/60 py-xs first:border-t-0 first:pt-0 last:pb-0">
        <button type="button" aria-expanded={open} onClick={() => onOpen(!open)} className={`${GROUP_ROW} font-medium text-[var(--text-secondary)]`}>
            <ChevronRight className={`h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform ${open ? 'rotate-90' : ''}`} aria-hidden="true" />
            <FolderOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 truncate">Projects without automations</span>
            <span className="text-xs font-normal tabular-nums text-[var(--text-muted)]">{places.length}</span>
        </button>
        {open && <ul>
            {places.slice(0, limit).map(place => <li key={place.home} className="flex h-9 items-center gap-sm rounded-[calc(var(--radius-md)-var(--space-xs))] pl-7 pr-xs text-sm text-[var(--text-secondary)] transition-colors hover:bg-[var(--state-hover)]">
                <FolderOpen className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate" title={place.name}>{place.name}</span>
                <Button size="sm" variant="ghost" aria-label={`New automation in ${place.name}`} onClick={() => onNew(place.home)}><Plus className="h-4 w-4" />New</Button>
            </li>)}
            {left > 0 && <li className="py-xs text-center"><Button size="sm" variant="ghost" onClick={() => setLimit(limit + PAGE)}>Show {Math.min(PAGE, left)} more of {left}</Button></li>}
        </ul>}
    </div>;
}
