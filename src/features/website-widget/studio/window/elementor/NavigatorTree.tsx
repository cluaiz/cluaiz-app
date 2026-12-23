import { useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, GripVertical, Trash2 } from 'lucide-react';
import { IconButton } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import type { WindowBlock } from '../windowTypes';
import { ELEMENT_CATALOG } from './elementCatalog';

export function NavigatorTree({
    blocks,
    selectedId,
    canEdit = true,
    onSelect,
    onReorder,
    onToggle,
    onDuplicate,
    onDelete,
}: {
    blocks: WindowBlock[];
    selectedId: string | null;
    canEdit?: boolean;
    onSelect: (id: string) => void;
    onReorder: (fromIdx: number, toIdx: number) => void;
    onToggle: (id: string) => void;
    onDuplicate: (id: string) => void;
    onDelete: (id: string) => void;
}) {
    const [dragIdx, setDragIdx] = useState<number | null>(null);
    const [overIdx, setOverIdx] = useState<number | null>(null);

    if (blocks.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center gap-xs rounded-md border border-dashed border-[var(--border-color)] bg-[var(--bg-primary)] px-md py-xl text-center text-xs text-[var(--text-muted)]">
                <strong className="text-sm text-[var(--text-primary)]">No elements on this page yet</strong>
                <span>Switch to Elements or Templates to add blocks.</span>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-1.5">
            {blocks.map((blk, idx) => {
                const meta = ELEMENT_CATALOG.find(e => e.kind === blk.kind);
                const active = blk.id === selectedId;
                const isOver = overIdx === idx && dragIdx !== null && dragIdx !== idx;
                return (
                    <div
                        key={blk.id}
                        draggable={canEdit}
                        onDragStart={() => setDragIdx(idx)}
                        onDragOver={e => { e.preventDefault(); setOverIdx(idx); }}
                        onDragLeave={() => setOverIdx(null)}
                        onDrop={e => {
                            e.preventDefault();
                            if (dragIdx !== null && dragIdx !== idx) onReorder(dragIdx, idx);
                            setDragIdx(null);
                            setOverIdx(null);
                        }}
                        onDragEnd={() => { setDragIdx(null); setOverIdx(null); }}
                        onClick={() => onSelect(blk.id)}
                        className={`flex cursor-pointer items-center gap-sm rounded-md border bg-[var(--bg-primary)] px-sm py-2 transition-colors ${
                            active ? 'border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]' : 'border-[var(--border-color)] hover:border-[var(--accent-color)]'
                        } ${!blk.enabled ? 'opacity-55' : ''} ${isOver ? 'border-t-2 border-t-[var(--accent-color)]' : ''}`}
                    >
                        <GripVertical size={13} className="shrink-0 cursor-grab text-[var(--text-muted)]" aria-hidden="true" />
                        <div className="flex min-w-0 flex-1 items-center gap-xs">
                            <Badge tone={active ? 'accent' : 'neutral'} size="sm">{meta?.label ?? blk.kind}</Badge>
                            <span className="truncate text-xs font-medium text-[var(--text-primary)]">{blk.title || blk.subtitle || meta?.label || blk.kind}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5" onClick={e => e.stopPropagation()}>
                            <IconButton size="xs" disabled={!canEdit || idx === 0} aria-label="Move layer up" onClick={() => onReorder(idx, idx - 1)}><ArrowUp size={12} aria-hidden="true" /></IconButton>
                            <IconButton size="xs" disabled={!canEdit || idx === blocks.length - 1} aria-label="Move layer down" onClick={() => onReorder(idx, idx + 1)}><ArrowDown size={12} aria-hidden="true" /></IconButton>
                            <IconButton size="xs" disabled={!canEdit} aria-label={blk.enabled ? 'Hide layer' : 'Show layer'} onClick={() => onToggle(blk.id)}>
                                {blk.enabled ? <Eye size={12} aria-hidden="true" /> : <EyeOff size={12} aria-hidden="true" />}
                            </IconButton>
                            <IconButton size="xs" disabled={!canEdit} aria-label="Duplicate layer" onClick={() => onDuplicate(blk.id)}><Copy size={12} aria-hidden="true" /></IconButton>
                            <IconButton size="xs" disabled={!canEdit} aria-label="Delete layer" onClick={() => onDelete(blk.id)}><Trash2 size={12} aria-hidden="true" /></IconButton>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
