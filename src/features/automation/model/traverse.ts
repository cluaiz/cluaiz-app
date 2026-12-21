import type { FlowGraph } from './flowGraph';

type XY = { x: number; y: number };
export type Arrow = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

const pickable = (graph: FlowGraph, id: string) => graph.nodes.some(node => node.id === id && (node.type === 'step' || node.type === 'trigger'));
const unique = (ids: string[]) => [...new Set(ids)];
/** Lines a node is joined by, without loop-back lines and without the end "+" */
const after = (graph: FlowGraph, id: string) => unique(graph.edges.filter(edge => edge.source === id && edge.kind !== 'loop').map(edge => edge.target).filter(target => pickable(graph, target)));
const before = (graph: FlowGraph, id: string) => unique(graph.edges.filter(edge => edge.target === id && edge.kind !== 'loop').map(edge => edge.source).filter(source => pickable(graph, source)));

/**
 * The node an arrow key goes to, as n8n's canvas keymap for a flow drawn left to right: left to the first node before,
 * right to the first node after (`Canvas.vue` `selectLeftNode`, `selectRightNode`); up and down through the nodes that
 * share a node before or after it, in their drawn order, round the end (`selectUpperSiblingNode`,
 * `selectLowerSiblingNode`, `useCanvasTraversal.ts` `getSiblingNodes`).
 */
export function arrowTarget(graph: FlowGraph, places: Record<string, XY>, id: string, arrow: Arrow): string | null {
    if (arrow === 'ArrowLeft') return before(graph, id)[0] ?? null;
    if (arrow === 'ArrowRight') return after(graph, id)[0] ?? null;
    const siblings = unique([...before(graph, id).flatMap(node => after(graph, node)), ...after(graph, id).flatMap(node => before(graph, node))])
        .sort((a, b) => (places[a]?.y ?? 0) - (places[b]?.y ?? 0));
    const index = siblings.indexOf(id);
    if (index < 0 || siblings.length < 2) return null;
    return siblings[(index + (arrow === 'ArrowDown' ? 1 : siblings.length - 1)) % siblings.length];
}

/** Every node before (or after) this one along the lines, for Shift and an arrow (n8n `selectUpstreamNodes`, `selectDownstreamNodes`) */
export function reach(graph: FlowGraph, id: string, arrow: 'ArrowLeft' | 'ArrowRight'): string[] {
    const next = arrow === 'ArrowLeft' ? before : after;
    const seen = new Set<string>(), queue = [id];
    while (queue.length) {
        const at = queue.pop()!;
        if (seen.has(at)) continue;
        seen.add(at);
        queue.push(...next(graph, at));
    }
    return [...seen];
}
