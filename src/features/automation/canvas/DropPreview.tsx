import { useEffect, useState, type MutableRefObject } from 'react';
import { ViewportPortal, type InternalNode, type Node } from '@xyflow/react';
import { NODE_SIZE, stepHeight } from '../model/layout';

type XY = { x: number; y: number };

/** An output a new or moved step joins when let go here: which node and handle, where that handle is, what it says */
export interface Zone { source: string; handle: string | null; from: XY; label: string }

/** How far right of an output, and how far above or below it, a new card let go still joins it: right beside it, where the
 * next card stands. A card let go further away stays unconnected, and a card moved never joins by itself, as in n8n (it
 * was 480 and 180 until 2026-12-21, which joined cards nobody meant to join). */
const REACH = { before: 24, after: 200, side: 80 };

/**
 * The output a card let go with its middle at `point` joins: the nearest output it is right of, within `REACH`, closer
 * sideways counting twice. None: the card stays unconnected. `takes` says whether an output may take it.
 */
export function findZone(point: XY, nodes: Node[], skip: Set<string>, internal: (id: string) => InternalNode | undefined,
    takes: (source: string, handle: string | null) => boolean, label: (source: string, handle: string | null) => string): Zone | null {
    let best: (Zone & { score: number }) | null = null;
    for (const node of nodes) {
        if (skip.has(node.id) || (node.type !== 'step' && node.type !== 'trigger' && node.type !== 'start')) continue;
        const inner = internal(node.id);
        for (const handle of inner?.internals.handleBounds?.source ?? []) {
            const from = { x: inner!.internals.positionAbsolute.x + handle.x + handle.width / 2, y: inner!.internals.positionAbsolute.y + handle.y + handle.height / 2 };
            const dx = point.x - NODE_SIZE.step.width / 2 - from.x, dy = Math.abs(point.y - from.y);
            if (dx < REACH.before || dx > REACH.after || dy > REACH.side) continue;
            const score = dx + 2 * dy, id = handle.id ?? null;
            if ((!best || score < best.score) && takes(node.id, id)) best = { source: node.id, handle: id, from, label: label(node.id, id), score };
        }
    }
    return best && { source: best.source, handle: best.handle, from: best.from, label: best.label };
}

/** A palette item over the canvas: drawn as a dashed card with a note */
export interface Preview { point: XY; zone: Zone | null }

/**
 * While a card is dragged over the canvas: where it lands (a dashed card), the line it will get from the output it
 * joins, and a note saying so, or that it stays unconnected and does not run. Drawn in the canvas's own space, so it
 * moves and zooms with it; its state is its own, so the canvas is not drawn again on every pointer move.
 */
export function DropPreview({ show }: { show: MutableRefObject<((preview: Preview | null) => void) | null> }) {
    const [preview, setPreview] = useState<Preview | null>(null);
    useEffect(() => { show.current = setPreview; return () => { show.current = null; }; }, [show]);
    if (!preview) return null;
    const { point, zone } = preview, width = NODE_SIZE.step.width, height = stepHeight(0);
    const left = { x: point.x - width / 2, y: point.y };
    const bend = zone ? Math.max(40, (left.x - zone.from.x) / 2) : 0;
    return <ViewportPortal>
        <svg className="flow-drop-preview pointer-events-none absolute left-0 top-0 overflow-visible" width={1} height={1}>
            {zone && <path d={`M ${zone.from.x} ${zone.from.y} C ${zone.from.x + bend} ${zone.from.y}, ${left.x - bend} ${left.y}, ${left.x} ${left.y}`}
                fill="none" stroke="var(--accent-color)" strokeWidth={2} strokeDasharray="6 5" />}
            <rect x={left.x} y={point.y - height / 2} width={width} height={height} rx={10}
                fill="var(--accent-color)" fillOpacity={0.06} stroke={zone ? 'var(--accent-color)' : 'var(--text-muted)'} strokeDasharray="6 5" />
        </svg>
        <div className="pointer-events-none absolute whitespace-nowrap rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-primary)] px-2 py-1 text-xs"
            style={{ transform: `translate(${left.x}px, ${point.y + height / 2 + 8}px)` }}>
            {zone ? <span className="text-[var(--accent-color)]">Joins after {zone.label}</span>
                : <span className="text-[var(--text-secondary)]">No connection: it does not run until you draw a line to it</span>}
        </div>
    </ViewportPortal>;
}
