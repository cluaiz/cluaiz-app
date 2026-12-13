import { Check, Sparkles, Undo2 } from '../../../../packages/sdk/src/icons/animated/named';
import { Button } from '@cluaiz/ui/button';
import type { Review } from '../model/flowGraph';

/** A change applied from the chat: what it added, changed and removed, kept or undone with one click */
export function ReviewBanner({ review, onKeep, onUndo }: { review: Review; onKeep: () => void; onUndo: () => void }) {
    const marks = Object.values(review.marks);
    const added = marks.filter(mark => mark === 'added').length, changed = marks.length - added;
    const parts = [added && `${added} added`, changed && `${changed} changed`, review.removed.length && `${review.removed.length} removed`].filter(Boolean);
    return <div className="absolute left-1/2 top-3 z-20 -translate-x-1/2 flex items-center gap-md rounded-[var(--radius-lg)] border border-[var(--accent-color)]/40 bg-[var(--bg-secondary)]/95 backdrop-blur-md shadow-[var(--shadow-overlay)] px-md py-sm max-w-[calc(100%-24px)]">
        <Sparkles className="w-4 h-4 shrink-0 text-[var(--accent-color)]" />
        <div className="min-w-0">
            <div className="text-sm font-semibold text-[var(--text-primary)]">Applied from the chat</div>
            <div className="text-xs text-[var(--text-muted)] truncate" title={review.removed.length ? `Removed: ${review.removed.join(', ')}` : undefined}>
                {parts.length ? parts.join(' · ') : 'No step changed'}{review.removed.length ? ` (${review.removed.join(', ')})` : ''}
            </div>
        </div>
        <Button size="sm" variant="ghost" onClick={onUndo}><Undo2 className="w-3.5 h-3.5 mr-xs" /> Undo</Button>
        <Button size="sm" onClick={onKeep}><Check className="w-3.5 h-3.5 mr-xs" /> Keep</Button>
    </div>;
}
