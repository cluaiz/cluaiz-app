import ELK from 'elkjs/lib/elk.bundled.js';
import type { FlowGraph, GraphNode } from './flowGraph';
import { SLOT, slotPlaces, type SlotView } from './slots';

export type Positions = Record<string, { x: number; y: number }>;

/** The size each node is drawn at; the layout and the node components share it */
export const NODE_SIZE: Record<GraphNode['type'], { width: number; height: number }> = {
    // n8n's default node: a 100 px square with its name under it (`CanvasNodeDefault.vue`); the name is drawn outside
    // the box, so the layout keeps room for it (LABEL_ROOM)
    step: { width: 100, height: 100 },
    trigger: { width: 100, height: 100 },
    start: { width: 100, height: 100 },
    add: { width: 40, height: 40 },
};
/** Room under a node for its name and subtitle, drawn outside the box as in n8n */
export const LABEL_ROOM = 48;

/** Every step box has one height; marks (retry, timeout…) go in the text under it */
export const stepHeight = (_marks: number) => NODE_SIZE.step.height;
/** The room a card with inputs of its own takes, with what is under it (its name is in the card, so no room is added for it) */
export const slotRoom = (slots: Pick<SlotView, 'many' | 'items'>[]) => ({ width: slotPlaces(slots).width, height: SLOT.height - LABEL_ROOM });
export const sizeOf = (node: GraphNode) => node.type !== 'step' ? NODE_SIZE[node.type]
    : node.data.slots.length ? slotRoom(node.data.slots) : { width: NODE_SIZE.step.width, height: stepHeight(node.data.marks.length) };

const elk = new ELK();
/** The canvas snaps moved nodes to this grid (`snapGrid` in FlowCanvas) */
export const GRID = 8;
const onGrid = (value: number) => Math.round(value / GRID) * GRID;

/**
 * Places every node left to right with ELK's layered layout, as n8n draws a workflow. A branching node's outlets are ports in their
 * drawn order, so branches keep their sides; loop-back edges are left out so a loop never turns the graph over.
 */
export async function layoutGraph(graph: FlowGraph): Promise<Positions> {
    const ports = new Map<string, string[]>();
    // Lines meet a card half way down its box; one with inputs under it says so, as its room goes further down
    const tall = new Set<string>(), half = (NODE_SIZE.step.height + LABEL_ROOM) / 2;
    for (const node of graph.nodes) if (node.type === 'step') {
        if (node.data.slots.length) tall.add(node.id);
        ports.set(node.id, node.data.outlets.map(outlet => outlet.id));
    }
    const result = await elk.layout({
        id: 'flow',
        layoutOptions: {
            'elk.algorithm': 'layered',
            'elk.direction': 'RIGHT',
            'elk.layered.spacing.nodeNodeBetweenLayers': '80',
            'elk.spacing.nodeNode': '40',
            'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
            'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
        },
        children: graph.nodes.map(node => ({
            id: node.id, width: sizeOf(node).width, height: sizeOf(node).height + (node.type === 'add' ? 0 : LABEL_ROOM),
            layoutOptions: { 'elk.portConstraints': tall.has(node.id) ? 'FIXED_POS' : 'FIXED_ORDER' },
            ports: tall.has(node.id) ? [{ id: `${node.id}::in`, x: 0, y: half, layoutOptions: { 'elk.port.side': 'WEST' } },
                ...['out', ...ports.get(node.id) ?? []].map(port => ({ id: `${node.id}::${port}`, x: sizeOf(node).width, y: half, layoutOptions: { 'elk.port.side': 'EAST' } }))]
                : (ports.get(node.id) ?? []).map(port => ({ id: `${node.id}::${port}`, layoutOptions: { 'elk.port.side': 'EAST' } })),
        })),
        // A line from a step no run reaches moves no card
        edges: graph.edges.filter(edge => edge.kind !== 'loop' && !edge.kept).map(edge => ({
            id: edge.id,
            sources: [edge.sourceHandle && ports.get(edge.source)?.includes(edge.sourceHandle) ? `${edge.source}::${edge.sourceHandle}` : tall.has(edge.source) ? `${edge.source}::out` : edge.source],
            targets: [tall.has(edge.target) ? `${edge.target}::in` : edge.target],
        })),
    });
    // On the canvas grid, as n8n keeps laid-out nodes on its grid: a node then does not jump to the grid when a drag starts
    return Object.fromEntries((result.children ?? []).map(child => [child.id, { x: onGrid(child.x ?? 0), y: onGrid(child.y ?? 0) }]));
}

/**
 * The layout's places around the ones kept in the file: a node without a place of its own stands from the node before
 * it as in the layout. ELK does not know the kept places, so a step added after a moved card would otherwise be drawn
 * where that card was. n8n places a new node from the node it follows in the same way (`getNewNodePosition`).
 */
export function aroundPinned(graph: Pick<FlowGraph, 'nodes' | 'edges'>, laid: Positions, pinned: Positions): Positions {
    const out: Positions = {}, seen = new Set<string>();
    const lines = graph.edges.filter(edge => edge.kind !== 'loop' && !edge.kept);
    const place = (id: string): { x: number; y: number } | undefined => {
        if (out[id] || seen.has(id)) return out[id];
        seen.add(id);
        if (pinned[id]) return out[id] = pinned[id];
        if (!laid[id]) return undefined;
        const before = lines.find(edge => edge.target === id && laid[edge.source])?.source;
        const at = before ? place(before) : undefined;
        return out[id] = before && at ? { x: at.x + laid[id].x - laid[before].x, y: at.y + laid[id].y - laid[before].y } : laid[id];
    };
    graph.nodes.forEach(node => place(node.id));
    // The start card has no node before it: it stands from the first node after it
    for (const node of graph.nodes) {
        const after = node.type === 'start' && !pinned[node.id] && lines.find(edge => edge.source === node.id && pinned[edge.target])?.target;
        if (after && laid[node.id] && laid[after]) out[node.id] = { x: pinned[after].x + laid[node.id].x - laid[after].x, y: pinned[after].y + laid[node.id].y - laid[after].y };
    }
    return out;
}

/** Room kept beside and below a node a laid-out node was moved off: below, the layout's own room between layers, so lines stay readable */
const ROOM = { x: 24, y: 64 };
/**
 * Moves laid-out nodes down until they cover no node the owner placed: ELK does not know those places, so a laid-out
 * node could sit on a moved card. n8n moves a new node the same way until nothing blocks it (`nodeViewUtils.ts`
 * `getNewNodePosition`). Placed nodes stay where they were put; a node pushed down pushes the ones below it in turn.
 */
export function clearOf(places: Positions, placed: Set<string>, sizes: Record<string, { width: number; height: number }>): Positions {
    const out = { ...places };
    const hits = (a: string, b: string) => out[a].x < out[b].x + sizes[b].width + ROOM.x && out[b].x < out[a].x + sizes[a].width + ROOM.x
        && out[a].y < out[b].y + sizes[b].height + ROOM.y && out[b].y < out[a].y + sizes[a].height + ROOM.y;
    const settled = Object.keys(out).filter(id => placed.has(id) && sizes[id]);
    const free = Object.keys(out).filter(id => !placed.has(id) && sizes[id]).sort((a, b) => out[a].y - out[b].y || out[a].x - out[b].x);
    for (const id of free) {
        // Up to the next grid line below the blocker, so each pass moves the node and the loop ends
        for (let blocker = settled.find(other => hits(id, other)); blocker; blocker = settled.find(other => hits(id, other)))
            out[id] = { x: out[id].x, y: Math.ceil((out[blocker].y + sizes[blocker].height + ROOM.y) / GRID) * GRID };
        settled.push(id);
    }
    return out;
}
