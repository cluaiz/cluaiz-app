import { useState } from 'react';
import { Tag, ribbonColorOf } from '@cluaiz/ui/display';
import { Dialog, LabelModal } from '@cluaiz/ui/overlay';
import { keepNewLabels, labelName, labelPool, readNewLabels, sameLabel, spellings } from './labels.ts';

/** The colour is that of the ribbon in the list and of the label dialog; the edge keeps a quiet one visible */
export function LabelDot({ tag }: { tag: string }) {
    return <span aria-hidden="true" className="flex h-[var(--icon-sm)] w-[var(--icon-sm)] shrink-0 items-center justify-center"><span className="h-2.5 w-2.5 rounded-full" style={{ background: ribbonColorOf(tag).bg, boxShadow: 'inset 0 0 0 1px var(--border-color)' }} /></span>;
}
export function LabelTag({ tag, onRemove, removeLabel }: { tag: string; onRemove?(): void; removeLabel?: string }) {
    return <Tag size="sm" icon={<LabelDot tag={tag} />} onRemove={onRemove} removeLabel={removeLabel}>{labelName(tag)}</Tag>;
}

/** The labels that can be chosen: those on chats, and the ones that were just made */
export function useLabels(used: Readonly<Record<string, number>>, onRow: readonly string[]) {
    const [made, setMade] = useState(readNewLabels);
    const keep = (next: string[]) => { setMade(next); keepNewLabels(next); };
    const pool = labelPool(used, [...onRow, ...made]);
    return {
        pool, known: [...new Set([...Object.keys(used), ...onRow])],
        /** On how many chats. Archived and blocked ones are not counted by the server */
        count: (label: string) => spellings(label, Object.keys(used)).reduce((sum, tag) => sum + (used[tag] ?? 0), 0),
        make: (label: string) => { if (!pool.some(one => sameLabel(one, label))) keep([...made, label]); },
        forget: (label: string) => keep(made.filter(one => !sameLabel(one, label))),
    };
}

/** The label dialog of the App's chat list. A click puts a label on or takes it off; the dialog stays open, because a chat can have several. */
export function LabelDialog({ open, labels, active, onToggle, onDelete, onClose }: {
    open: boolean; labels: ReturnType<typeof useLabels>; active: readonly string[]; onToggle(label: string): void;
    /** Takes it off every chat of the team */
    onDelete(spellings: string[]): void; onClose(): void;
}) {
    const [gone, setGone] = useState<string | null>(null), count = gone ? labels.count(gone) : 0;
    const remove = (label: string) => { labels.forget(label); onDelete(spellings(label, labels.known)); };
    return <>
        <LabelModal isOpen={open && gone === null} onClose={onClose} existingTags={labels.pool} activeTags={[...active]}
            onApply={(name, colour) => onToggle(labels.pool.find(tag => sameLabel(tag, name)) ?? `${name}:${colour}`)}
            // A colon ends the name
            onCreate={(name, colour) => labels.make(`${name.replace(/:/g, ' ').trim()}:${colour}`)}
            onDelete={label => (labels.known.some(tag => sameLabel(tag, label)) ? setGone(label) : labels.forget(label))} />
        <Dialog open={gone !== null} onClose={() => setGone(null)} size="sm" tone="danger" title={`Delete the label ${gone ? labelName(gone) : ''}?`}
            description={`It is taken off ${count > 1 ? `${count.toLocaleString()} chats` : 'every chat'}, for the whole team. The chats stay.`}
            actions={[{ label: 'Cancel', onClick: () => setGone(null) }, { label: 'Delete label', variant: 'destructive', onClick: () => { if (gone) remove(gone); setGone(null); } }]} />
    </>;
}
