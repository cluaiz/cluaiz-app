import { useState, type CSSProperties, type DragEvent } from 'react';
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from 'lucide-react';
import type { WidgetStudioConfig } from '../../types';
import { computeBlockStyle, type WindowBlock, type WindowBlockKind } from '../windowTypes';
import { isContainerKind } from './blockTree';
import { ElementorBlockView } from './ElementorBlocks';

export const DRAG_ADD_PREFIX = 'el-add:';
export const DRAG_MOVE_PREFIX = 'el-move:';

export interface CanvasDropHandlers {
    onDropNew: (kind: WindowBlockKind, parentId: string | null, index: number | null) => void;
    onDropMove: (blockId: string, parentId: string | null, index: number | null) => void;
}

function readDragPayload(e: DragEvent): { kind?: WindowBlockKind; moveId?: string } | null {
    const raw = e.dataTransfer.getData('text/plain');
    if (raw.startsWith(DRAG_ADD_PREFIX)) return { kind: raw.slice(DRAG_ADD_PREFIX.length) as WindowBlockKind };
    if (raw.startsWith(DRAG_MOVE_PREFIX)) return { moveId: raw.slice(DRAG_MOVE_PREFIX.length) };
    return null;
}

function DropSlot({
    parentId,
    index,
    handlers,
    empty = false,
    label,
}: {
    parentId: string | null;
    index: number;
    handlers: CanvasDropHandlers;
    empty?: boolean;
    label?: string;
}) {
    const [over, setOver] = useState(false);

    const handleDrop = (e: DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setOver(false);
        const payload = readDragPayload(e);
        if (!payload) return;
        if (payload.kind) handlers.onDropNew(payload.kind, parentId, index);
        else if (payload.moveId) handlers.onDropMove(payload.moveId, parentId, index);
    };

    if (empty) {
        return (
            <div
                onDragOver={e => { e.preventDefault(); e.stopPropagation(); setOver(true); }}
                onDragLeave={e => { e.stopPropagation(); setOver(false); }}
                onDrop={handleDrop}
                className={`flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-md border border-dashed px-sm py-md text-center text-2xs transition-colors ${
                    over
                        ? 'border-[var(--accent-color)] bg-[var(--accent-color)]/10 text-[var(--accent-color)]'
                        : 'border-[var(--border-color)] text-[var(--text-muted)]'
                }`}
            >
                <Plus size={14} aria-hidden="true" />
                <span>{label || 'Drag element here'}</span>
            </div>
        );
    }

    return (
        <div
            onDragOver={e => { e.preventDefault(); e.stopPropagation(); setOver(true); }}
            onDragLeave={e => { e.stopPropagation(); setOver(false); }}
            onDrop={handleDrop}
            className={`relative z-20 transition-all ${over ? 'h-3 py-1' : 'h-1.5'}`}
        >
            <div
                className={`h-0.5 w-full rounded-full transition-opacity ${
                    over ? 'bg-[var(--accent-color)] opacity-100' : 'bg-transparent opacity-0'
                }`}
            />
        </div>
    );
}

function SimpleBlockBody({ blk, config, onRunAction }: { blk: WindowBlock; config: WidgetStudioConfig; onRunAction: (b: WindowBlock) => void }) {
    const { about, home } = config.window.rich;
    if (blk.kind === 'hero') {
        return (
            <div className="overflow-hidden rounded-lg bg-[var(--bg-secondary)]">
                <div className="h-20 w-full" style={{ background: 'linear-gradient(135deg, var(--accent-color), color-mix(in srgb, var(--accent-color) 62%, #6d28d9))' }} />
                <div className="px-md pb-md text-center">
                    <div className="mx-auto -mt-7 flex h-14 w-14 items-center justify-center rounded-full border-4 border-[var(--bg-primary)] bg-[var(--bg-secondary)] text-xl font-extrabold text-[var(--accent-color)]">
                        {(config.identity.name || 'C').slice(0, 1).toUpperCase()}
                    </div>
                    <div className="mt-xs text-sm font-bold text-[var(--text-primary)]">{blk.title || config.identity.name || 'Hi there'}</div>
                    <div className="text-2xs text-[var(--text-secondary)]">{blk.subtitle || config.identity.subtitle}</div>
                </div>
            </div>
        );
    }
    if (blk.kind === 'ask') {
        return (
            <div className="flex flex-col gap-xs px-sm py-xs">
                <div className="flex items-center gap-xs rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] px-sm py-2 text-xs text-[var(--text-muted)]">
                    <span className="flex-1 truncate">{blk.subtitle || 'Ask a question…'}</span>
                    <span className="rounded bg-[var(--accent-color)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent-contrast)]">→</span>
                </div>
                {home.shortcuts.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                        {home.shortcuts.slice(0, 3).map(sc => (
                            <span key={sc.id} className="rounded-full border border-[var(--border-color)] bg-[var(--bg-secondary)] px-2 py-0.5 text-2xs text-[var(--text-secondary)]">{sc.label}</span>
                        ))}
                    </div>
                )}
            </div>
        );
    }
    if (blk.kind === 'text' || blk.kind === 'banner') {
        return (
            <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-sm">
                {blk.title && <div className="text-xs font-bold text-[var(--text-primary)]">{blk.title}</div>}
                {blk.subtitle && <p className="mt-0.5 text-2xs text-[var(--text-secondary)]">{blk.subtitle}</p>}
                {blk.body && <p className="mt-xs text-2xs text-[var(--text-secondary)]">{blk.body}</p>}
            </div>
        );
    }
    if (blk.kind === 'shortcuts') {
        const mode = blk.layout ?? 'bento';
        return (
            <div className={mode === 'list' ? 'flex flex-col gap-1.5 p-xs' : mode === 'grid' ? 'grid grid-cols-3 gap-1.5 p-xs' : 'grid grid-cols-2 grid-rows-2 gap-1.5 p-xs'}>
                <div className={`${mode === 'bento' ? 'row-span-2 bg-[var(--accent-color)] text-[var(--accent-contrast)]' : 'border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-primary)]'} rounded-lg p-sm text-xs font-bold`}>About Us</div>
                <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-sm text-xs font-semibold text-[var(--text-primary)]">Help</div>
                <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-sm text-xs font-semibold text-[var(--text-primary)]">Contact</div>
            </div>
        );
    }
    if (blk.kind === 'highlights') {
        return (
            <div className="flex flex-col gap-1.5 p-xs">
                {blk.title && <div className="text-2xs font-bold uppercase tracking-wide text-[var(--text-muted)]">{blk.title}</div>}
                {(about.highlights.length ? about.highlights : [{ id: 'h1', title: 'Fast replies', desc: 'Instant AI + human support' }]).map(hl => (
                    <div key={hl.id} className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-sm text-xs">
                        <strong className="text-[var(--text-primary)]">{hl.title}</strong>
                        {hl.desc && <div className="text-2xs text-[var(--text-secondary)]">{hl.desc}</div>}
                    </div>
                ))}
            </div>
        );
    }
    if (blk.kind === 'faqs') {
        const list = config.content.faqs.slice(0, 3);
        return (
            <div className="flex flex-col gap-1 p-xs">
                <div className="text-2xs font-bold text-[var(--text-primary)]">{blk.title || 'FAQs'}</div>
                {(list.length ? list : [{ id: 'f0', question: 'Sample FAQ question?', answer: '' }]).map(f => (
                    <div key={f.id} className="rounded-md border border-[var(--border-color)] bg-[var(--bg-secondary)] px-sm py-1.5 text-2xs text-[var(--text-primary)]">{f.question}</div>
                ))}
            </div>
        );
    }
    if (blk.kind === 'rating') {
        return (
            <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-sm text-center">
                <div className="text-xs font-bold text-[var(--text-primary)]">{blk.title || 'Rate your experience'}</div>
                <div className="mt-1 text-sm text-amber-400">★ ★ ★ ★ ★</div>
            </div>
        );
    }
    if (blk.kind === 'contact') {
        return (
            <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-sm text-xs text-[var(--text-secondary)]">
                <strong className="block text-[var(--text-primary)]">{blk.title || 'Contact info'}</strong>
                <span>{about.email || 'hello@example.com'}</span>
            </div>
        );
    }
    return <ElementorBlockView blk={blk} onRunAction={onRunAction} />;
}

export function ElementorCanvasNodeList({
    blocks,
    parentId,
    config,
    selectedId,
    onSelect,
    onMoveDelta,
    onDuplicate,
    onDelete,
    onRunAction,
    dropHandlers,
}: {
    blocks: WindowBlock[];
    parentId: string | null;
    config: WidgetStudioConfig;
    selectedId: string | null;
    onSelect: (id: string) => void;
    onMoveDelta: (id: string, delta: -1 | 1) => void;
    onDuplicate: (id: string) => void;
    onDelete: (id: string) => void;
    onRunAction: (blk: WindowBlock) => void;
    dropHandlers: CanvasDropHandlers;
}) {
    if (blocks.length === 0) {
        return (
            <DropSlot
                parentId={parentId}
                index={0}
                handlers={dropHandlers}
                empty
                label={parentId === null ? 'Blank canvas — drag elements here from the left sidebar' : 'Drop inside'}
            />
        );
    }

    return (
        <>
            {blocks.map((blk, idx) => {
                const active = selectedId === blk.id;
                const container = isContainerKind(blk.kind);
                const c = blk.container ?? {};
                const kids = blk.children ?? [];
                const isGrid = blk.kind === 'columns' || blk.kind === 'grid';
                const alignMap = { start: 'flex-start', center: 'center', end: 'flex-end', stretch: 'stretch' } as const;
                const justifyMap = { start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between' } as const;

                const containerStyle: CSSProperties = isGrid
                    ? {
                        display: 'grid',
                        gridTemplateColumns: `repeat(${Math.max(1, Math.min(4, c.columns ?? 2))}, minmax(0, 1fr))`,
                        gap: `${c.gapPx ?? 10}px`,
                        alignItems: alignMap[c.alignItems ?? 'stretch'],
                    }
                    : {
                        display: 'flex',
                        flexDirection: c.direction ?? 'column',
                        gap: `${c.gapPx ?? 8}px`,
                        alignItems: alignMap[c.alignItems ?? 'stretch'],
                        justifyContent: justifyMap[c.justifyContent ?? 'start'],
                        flexWrap: c.wrap ? 'wrap' : 'nowrap',
                    };

                return (
                    <div key={blk.id} className="flex flex-col">
                        <DropSlot parentId={parentId} index={idx} handlers={dropHandlers} />
                        <div
                            draggable
                            onDragStart={e => {
                                e.stopPropagation();
                                e.dataTransfer.setData('text/plain', `${DRAG_MOVE_PREFIX}${blk.id}`);
                                e.dataTransfer.effectAllowed = 'move';
                            }}
                            onClick={e => { e.stopPropagation(); onSelect(blk.id); }}
                            style={computeBlockStyle(blk)}
                            className={`group/node relative transition-all ${!blk.enabled ? 'opacity-40' : ''} ${
                                active
                                    ? 'outline outline-2 -outline-offset-1 outline-[var(--accent-color)]'
                                    : 'hover:outline hover:outline-1 hover:outline-dashed hover:-outline-offset-1 hover:outline-[var(--accent-color)]'
                            } ${container ? 'rounded-md border-[var(--border-color)]' : ''}`}
                        >
                            {/* Floating Elementor mini bar */}
                            <div
                                onClick={e => e.stopPropagation()}
                                className={`absolute -top-5 right-0 z-30 flex items-center gap-0.5 rounded bg-[var(--accent-color)] px-1 py-0.5 text-[9px] font-bold uppercase text-[var(--accent-contrast)] shadow transition-opacity ${
                                    active ? 'opacity-100' : 'pointer-events-none opacity-0 group-hover/node:pointer-events-auto group-hover/node:opacity-100'
                                }`}
                            >
                                <span className="px-1">{blk.title && container ? blk.title : blk.kind}</span>
                                <button type="button" title="Move up" onClick={() => onMoveDelta(blk.id, -1)} className="cursor-pointer rounded p-0.5 hover:bg-black/20"><ArrowUp size={10} aria-hidden="true" /></button>
                                <button type="button" title="Move down" onClick={() => onMoveDelta(blk.id, 1)} className="cursor-pointer rounded p-0.5 hover:bg-black/20"><ArrowDown size={10} aria-hidden="true" /></button>
                                <button type="button" title="Duplicate" onClick={() => onDuplicate(blk.id)} className="cursor-pointer rounded p-0.5 hover:bg-black/20"><Copy size={10} aria-hidden="true" /></button>
                                <button type="button" title="Delete" onClick={() => onDelete(blk.id)} className="cursor-pointer rounded p-0.5 hover:bg-black/20"><Trash2 size={10} aria-hidden="true" /></button>
                            </div>

                            {container ? (
                                <div style={containerStyle} className="min-h-[56px]">
                                    <ElementorCanvasNodeList
                                        blocks={kids}
                                        parentId={blk.id}
                                        config={config}
                                        selectedId={selectedId}
                                        onSelect={onSelect}
                                        onMoveDelta={onMoveDelta}
                                        onDuplicate={onDuplicate}
                                        onDelete={onDelete}
                                        onRunAction={onRunAction}
                                        dropHandlers={dropHandlers}
                                    />
                                </div>
                            ) : (
                                <SimpleBlockBody blk={blk} config={config} onRunAction={onRunAction} />
                            )}
                        </div>
                    </div>
                );
            })}
            <DropSlot parentId={parentId} index={blocks.length} handlers={dropHandlers} />
        </>
    );
}
