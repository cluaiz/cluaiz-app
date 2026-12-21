import { useEffect, useMemo, useRef, useState } from 'react';
import { Lucide } from '@cluaiz/ui/icon';
import { IconButton } from '@cluaiz/ui/button';

/** A card the search can find: its id and the words it is found by (name, id, kind, what it does) */
export interface Findable { id: string; text: string }

/**
 * Find a card on the canvas by name, id, kind or what it does: each match in turn is selected and brought to the
 * middle (Enter, Shift+Enter, or the arrows), the other cards are dimmed, Escape closes. Opened with Ctrl+F over the
 * canvas or the search button by the zoom buttons.
 */
export function CanvasSearch({ cards, onFocus, onMatches, onClose }: {
    cards: Findable[];
    onFocus: (id: string) => void;
    /** The ids found, or null while nothing is typed: the canvas dims the rest */
    onMatches: (ids: Set<string> | null) => void;
    onClose: () => void;
}) {
    const [query, setQuery] = useState('');
    const [at, setAt] = useState(0);
    const field = useRef<HTMLInputElement>(null);
    const words = query.trim().toLowerCase();
    const found = useMemo(() => words ? cards.filter(card => card.text.toLowerCase().includes(words)).map(card => card.id) : [], [cards, words]);
    useEffect(() => { field.current?.focus(); }, []);
    useEffect(() => { onMatches(words ? new Set(found) : null); setAt(0); if (found.length) onFocus(found[0]); }, [found, words]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => () => onMatches(null), []); // eslint-disable-line react-hooks/exhaustive-deps
    const go = (step: number) => {
        if (!found.length) return;
        const next = (at + step + found.length) % found.length;
        setAt(next);
        onFocus(found[next]);
    };
    return <div className="flow-search nodrag nopan absolute left-3 top-3 z-10 flex items-center gap-1 rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-primary)] py-0.5 pl-2 pr-0.5 shadow-[var(--shadow-overlay)]">
        <Lucide.Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
        <input ref={field} value={query} onChange={event => setQuery(event.target.value)} placeholder="Find a node" aria-label="Find a node"
            className="w-44 bg-transparent px-1 py-1 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
            onKeyDown={event => {
                if (event.key === 'Enter') { event.preventDefault(); go(event.shiftKey ? -1 : 1); }
                else if (event.key === 'Escape') { event.preventDefault(); onClose(); }
            }} />
        <span className="min-w-[3.5rem] text-right text-xs tabular-nums text-[var(--text-muted)]">{words ? `${found.length ? at + 1 : 0} of ${found.length}` : ''}</span>
        <IconButton size="xs" aria-label="Previous match" disabled={found.length < 2} onClick={() => go(-1)}><Lucide.ChevronUp /></IconButton>
        <IconButton size="xs" aria-label="Next match" disabled={found.length < 2} onClick={() => go(1)}><Lucide.ChevronDown /></IconButton>
        <IconButton size="xs" aria-label="Close the search" onClick={onClose}><Lucide.X /></IconButton>
    </div>;
}
