import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Trash2 } from 'lucide-react';
import { IconButton } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import type { WindowBlock } from '../windowTypes';
import { ELEMENT_CATALOG } from './elementCatalog';
import { isContainerKind } from './blockTree';

export function NavigatorTree({
    blocks,
    selectedId,
    canEdit = true,
    onSelect,
    onMoveDelta,
    onToggle,
    onDuplicate,
    onDelete,
}: {
    blocks: WindowBlock[];
    selectedId: string | null;
    canEdit?: boolean;
    onSelect: (id: string) => void;
    onMoveDelta: (id: string, delta: -1 | 1) => void;
    onToggle: (id: string) => void;
    onDuplicate: (id: string) => void;
    onDelete: (id: string) => void;
}) {
    if (blocks.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center gap-xs rounded-md border border-dashed border-[var(--border-color)] bg-[var(--bg-primary)] px-md py-xl text-center text-xs text-[var(--text-muted)]">
                <strong className="text-sm text-[var(--text-primary)]">Blank page</strong>
                <span>Drag an element from the Elements tab onto the canvas.</span>
            </div>
        );
    }

    const renderNodes = (list: WindowBlock[], depth: number) =>
        list.map((blk, idx) => {
            const meta = ELEMENT_CATALOG.find(e => e.kind === blk.kind);
            const active = blk.id === selectedId;
            const container = isContainerKind(blk.kind);
            return (
                <div key={blk.id} className="flex flex-col gap-1">
                    <div
                        onClick={() => onSelect(blk.id)}
                        style={{ paddingLeft: `${8 + depth * 12}px` }}
                        className={`flex cursor-pointer items-center gap-xs rounded-md border bg-[var(--bg-primary)] py-1.5 pr-1.5 transition-colors ${
                            active ? 'border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]' : 'border-[var(--border-color)] hover:border-[var(--accent-color)]'
                        } ${!blk.enabled ? 'opacity-50' : ''}`}
                    >
                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                            <Badge tone={container ? 'accent' : 'neutral'} size="sm">{meta?.label ?? blk.kind}</Badge>
                            <span className="truncate text-2xs font-medium text-[var(--text-primary)]">
                                {blk.title || blk.subtitle || meta?.label || blk.kind}
                            </span>
                        </div>
                        <div className="flex shrink-0 items-center" onClick={e => e.stopPropagation()}>
                            <IconButton size="xs" disabled={!canEdit || idx === 0} aria-label="Move up" onClick={() => onMoveDelta(blk.id, -1)}><ArrowUp size={11} aria-hidden="true" /></IconButton>
                            <IconButton size="xs" disabled={!canEdit || idx === list.length - 1} aria-label="Move down" onClick={() => onMoveDelta(blk.id, 1)}><ArrowDown size={11} aria-hidden="true" /></IconButton>
                            <IconButton size="xs" disabled={!canEdit} aria-label={blk.enabled ? 'Hide' : 'Show'} onClick={() => onToggle(blk.id)}>
                                {blk.enabled ? <Eye size={11} aria-hidden="true" /> : <EyeOff size={11} aria-hidden="true" />}
                            </IconButton>
                            <IconButton size="xs" disabled={!canEdit} aria-label="Duplicate" onClick={() => onDuplicate(blk.id)}><Copy size={11} aria-hidden="true" /></IconButton>
                            <IconButton size="xs" disabled={!canEdit} aria-label="Delete" onClick={() => onDelete(blk.id)}><Trash2 size={11} aria-hidden="true" /></IconButton>
                        </div>
                    </div>
                    {container && (blk.children?.length ?? 0) > 0 && renderNodes(blk.children!, depth + 1)}
                </div>
            );
        });

    return <div className="flex flex-col gap-1">{renderNodes(blocks, 0)}</div>;
}
