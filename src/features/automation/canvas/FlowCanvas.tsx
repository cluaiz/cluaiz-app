import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { Lucide } from '@cluaiz/ui/icon';
import {
    Background, BackgroundVariant, ControlButton, Controls, MarkerType, MiniMap, ReactFlow, ReactFlowProvider, useNodesState, useReactFlow, useStore,
    type Connection, type Edge, type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import './flowTheme.css';
import type { InsertAt } from '../model/flowDoc';
import type { FlowGraph, GraphEdge, GraphNode } from '../model/flowGraph';
import { aroundPinned, clearOf, GRID, LABEL_ROOM, layoutGraph, NODE_SIZE, sizeOf, stepHeight, type Positions } from '../model/layout';
import { EDGE_TYPES } from './FlowEdge';
import { NODE_TYPES } from './FlowNodes';
import { FlowCanvasContext, sameInsert, type CanvasContext } from './canvasContext';
import { arrowTarget, reach, type Arrow } from '../model/traverse';
import { groupEdges, groupNodes, SelectionBar, type CanvasGroup, type SelectionButton } from './FlowGroups';
import { DropPreview, findZone, type Preview, type Zone } from './DropPreview';
import { CanvasSearch } from './CanvasSearch';
import { noteNodes } from './FlowNotes';
import { NOTE_PREFIX, NOTE_SIZE, type StickyNote } from '../model/notes';

export interface FlowCanvasProps extends CanvasContext {
    graph: FlowGraph;
    /** Places the owner moved nodes to (kept in the file's `ui`); the rest come from the layout */
    pinned: Positions;
    selected: string | null;
    onSelect: (id: string | null) => void;
    /** Every node a drag moved (one, or all of a selection), as one change */
    onMoved: (moves: { id: string; position: XY }[]) => void;
    /** Whether a line may go from this output to that step; the file's rules, not React Flow's */
    canConnect: (source: string, target: string, handle: string | null) => boolean;
    /** Also called for a line that cannot be drawn, so the caller can say why */
    onConnect: (source: string, target: string, handle: string | null) => void;
    /** A drawn line's end was let go on another step */
    onRelink: (edge: GraphEdge, target: string, drawn: Positions) => void;
    /** A line from this output let go on empty canvas, at this place (on the grid): n8n opens its nodes panel for it */
    onLinkOut: (source: string, handle: string | null, at: XY) => void;
    onRemove: (ids: string[]) => void;
    /** The picked steps and triggers as clipboard text (Ctrl+C, Ctrl+X), or null when none can be copied */
    onCopy: (ids: string[]) => string | null;
    /** Clipboard text let into the file (Ctrl+V); false when it holds no steps */
    onPaste: (text: string) => boolean;
    /** Picked with `selected` once, when this list is new (the cards a paste made) */
    alsoSelected?: string[];
    onDuplicate: (ids: string[]) => void;
    /** F2 on the selected step or trigger */
    onRename: (id: string) => void;
    /** A double-click or Enter on a step or trigger opens its settings, as n8n's `activate`; a click only selects */
    onOpen: (id: string) => void;
    /** A right-click, as n8n's context menu: on a card (all selected cards when it is one of them), on the selection, or on
     * empty canvas, with where a new step would go there */
    onContextMenu: (menu: CanvasMenu) => void;
    /** Filled by the canvas: select every card, or none (the menus' Select all and Clear selection) */
    controls?: MutableRefObject<CanvasControls | null>;
    /** A palette item let go on the canvas: on a line (its place), near an output (after it), or away from both (unconnected),
     * and where it stays when it was not let go on a line */
    onDropItem: (raw: string, target: DropTarget, pin?: XY) => void;
    /** Whether a new step may join this output (every output but a few: `placeAfter`) */
    canJoin: (source: string, handle: string | null) => boolean;
    /** Named boxes around cards, kept in the file's `ui.cluaiz.groups` */
    groups: CanvasGroup[];
    /** Cards dragged out of their group's box leave it; a card dropped inside a group's box joins it (n8n) */
    onRegroup: (changes: { id: string; to: number | null }[]) => void;
    /** A button of the bar over two or more selected cards */
    onSelectionButton: (ids: string[], action: SelectionButton, x: number, y: number) => void;
    /** Sticky notes, kept in the file's `ui.cluaiz.notes`; they move with `onMoved` and go with `onRemove` (ids `note:…`) */
    notes: StickyNote[];
    /** A note just made: it opens for writing */
    editNote?: string | null;
    /** Why a line let go here does nothing */
    onHint: (text: string) => void;
    /** Shift+S: a new note with its top left corner here, as n8n's keymap `shift_s` */
    onAddNote: (at: XY) => void;
}

type XY = { x: number; y: number };
/** `card`: let go on this step's card, which takes it as one of its inputs when it fits one */
export type DropTarget = { card: string; else: DropTarget } | { at: InsertAt } | { source: string; handle: string | null } | { loose: true };
export interface CanvasControls { selectAll: () => void; clear: () => void; noteAt: () => XY;
    /** The steps and triggers selected now (a drag box or Ctrl+click picks several) */
    picked: () => string[] }
export interface CanvasMenu { ids: string[]; x: number; y: number; at?: InsertAt; pin?: XY }
/** The shortest and longest time nodes take to slide to their new places after a change */
const SETTLE_MS = 220;
const SETTLE_MAX_MS = 600;
/** The most one frame moves a slide on: two frames at 60 Hz */
const FRAME_MS = 34;
/** The farthest a node goes in one frame of a slide, so a long move is a slide and not a jump */
const STEP_PX = 60;
/** Slow start and slow end; the fastest point (the middle) is 1.5 times the average speed. The cubic ease-out used
 * before moved 40% of the way in the first 34 ms frame, so a 288 px move leapt 114 px in one frame. */
const ease = (t: number) => t * t * (3 - 2 * t);
/** Long enough that the fastest frame of the longest move stays near STEP_PX */
const settleFor = (distance: number) => Math.min(SETTLE_MAX_MS, Math.max(SETTLE_MS, distance * 1.5 * FRAME_MS / STEP_PX));
const snap = (value: number) => Math.round(value / GRID) * GRID;
const stillMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** A change in what is drawn, not in what the nodes say: only this lays the graph out again */
const shape = (graph: FlowGraph) =>
    `${graph.nodes.map(node => node.type === 'step' && node.data.slots.length ? `${node.id}(${node.data.slots.map(slot => slot.items.length).join()})` : node.id).join('|')}#${graph.edges.map(edge => `${edge.source}>${edge.target}:${edge.sourceHandle ?? ''}`).join('|')}`;

export const DRAG_TYPE = 'application/x-cluaiz-flow-item';

/** How long the mini map stays after the canvas or a card stops moving (n8n: 1 s) */
const MAP_AFTER_MOVE_MS = 1500;
const MAP_KEY = 'cluaiz_flow_map';
/** The corner the mini map is drawn in: 200 x 150 (React Flow) with its margin */
const MAP_CORNER = { width: 216, height: 166 };
/** How far one press of an arrow key moves the canvas (held, it repeats) */
const ARROW_PAN = 80;

/** 40 px of the screen in pixels of the canvas, for the areas a finger taps (flowTheme.css). Below half size a card is about as small as a
 * finger, and an area of 40 px would cover it: the areas then shrink with the canvas. A mouse needs none of it, so nothing follows the zoom there. */
export const touchSize = (zoom: number): { area: number; button: number } => ({ area: Math.round(40 / Math.max(zoom, 0.5)), button: Math.ceil(40 / zoom) });
function TouchSize() {
    const area = useStore(state => touchSize(state.transform[2]).area), button = useStore(state => touchSize(state.transform[2]).button), box = useStore(state => state.domNode);
    useEffect(() => { box?.style.setProperty('--flow-touch', `${area}px`); box?.style.setProperty('--flow-press', `${button}px`); }, [box, area, button]);
    return null;
}
const FINGER = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);

function Canvas({ graph, pinned, selected, onSelect, onMoved, canConnect, onConnect, onRelink, onHint, onLinkOut, onRemove, onCopy, onPaste, alsoSelected, onDuplicate, onRename, onOpen, onContextMenu, controls, onDropItem, canJoin, groups, onSelectionButton, onRegroup, notes, editNote, onAddNote, ...context }: FlowCanvasProps) {
    const [laid, setLaid] = useState<Positions>({});
    const [drawn, setDrawn] = useState<Positions>({});
    const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
    const [dropEdge, setDropEdge] = useState<string | null>(null);
    const [hoverEdge, setHoverEdge] = useState<string | null>(null);
    /** The one line picked by a click: Delete removes it */
    const [pickedEdge, setPickedEdge] = useState<string | null>(null);
    const { fitView, screenToFlowPosition, zoomIn, zoomOut, zoomTo, getInternalNode, getViewport, setViewport } = useReactFlow();
    /** The landing place and line drawn while a card is dragged (DropPreview), and the output it joins if let go now */
    const preview = useRef<((next: Preview | null) => void) | null>(null);
    const zone = useRef<Zone | null>(null);
    /** The mini map, turned on: it shows while the canvas or a card moves, or the pointer is in its corner, and goes a moment
     * after, never while the pointer is on it. Turned off by its button it never shows (kept for the next time). */
    const [mapOn, setMapOn] = useState(() => localStorage.getItem(MAP_KEY) !== 'off');
    const [mapShown, setMapShown] = useState(false);
    const mapTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), overMap = useRef(false), dragging = useRef(false);
    const showMap = useCallback(() => { clearTimeout(mapTimer.current); setMapShown(true); }, []);
    const hideMap = useCallback(() => {
        clearTimeout(mapTimer.current);
        mapTimer.current = setTimeout(() => { if (!overMap.current && !dragging.current) setMapShown(false); }, MAP_AFTER_MOVE_MS);
    }, []);
    const turnMap = () => {
        const on = !mapOn;
        setMapOn(on); localStorage.setItem(MAP_KEY, on ? 'on' : 'off');
        if (on) { showMap(); hideMap(); } else { clearTimeout(mapTimer.current); setMapShown(false); }
    };
    const inMapCorner = (event: React.MouseEvent<HTMLElement> | null) => {
        const box = event?.currentTarget.getBoundingClientRect();
        const inside = Boolean(box && event!.clientX > box.right - MAP_CORNER.width && event!.clientY > box.bottom - MAP_CORNER.height);
        if (inside === overMap.current) return;
        overMap.current = inside;
        if (inside) showMap(); else hideMap();
    };
    useEffect(() => () => clearTimeout(mapTimer.current), []);
    /** The search over the canvas (Ctrl+F or its button) and the cards it found: the others are dimmed */
    const [searching, setSearching] = useState(false);
    const [matches, setMatches] = useState<Set<string> | null>(null);
    const fitted = useRef(false);
    const nodesRef = useRef(nodes);
    /** A group being dragged by its title bar: where it and its cards started */
    const groupDrag = useRef<{ start: XY; members: Record<string, XY> } | null>(null);
    nodesRef.current = nodes;
    /** Where the last palette item was let go: the new node starts there, not in a corner */
    const hint = useRef<XY | null>(null);
    /** Where a drag let nodes go: the slide onto the grid starts there (the node list may still hold the places before the drag) */
    const dropped = useRef<Positions>({});
    const latest = useRef(graph);
    latest.current = graph;
    const key = shape(graph);

    useEffect(() => {
        let alive = true;
        layoutGraph(latest.current).then(positions => { if (alive) setLaid(positions); }).catch(() => {});
        setPickedEdge(null);
        return () => { alive = false; };
    }, [key]);

    /** Where each node belongs: moved by hand, else the layout's place from the node before it, else where it is now. A
     * node the layout has not placed yet starts where it was let go, or under the node before it, until the layout answers. */
    const targets = useMemo(() => {
        const now = Object.fromEntries(nodesRef.current.map(node => [node.id, node.position]));
        const out: Positions = {}, around = aroundPinned(graph, laid, pinned);
        for (const node of graph.nodes) {
            const before = graph.edges.find(edge => edge.target === node.id && edge.kind !== 'loop' && out[edge.source]);
            const source = before && graph.nodes.find(item => item.id === before.source);
            out[node.id] = around[node.id] ?? pinned[node.id] ?? now[node.id] ?? hint.current
                ?? (before && source ? { x: out[before.source].x + sizeOf(source).width + 80, y: out[before.source].y } : { x: 0, y: 0 });
        }
        const sizes = Object.fromEntries(graph.nodes.map(node => [node.id, sizeOf(node)]));
        const placed = clearOf(out, new Set(Object.keys(pinned)), sizes);
        // A "+" stays beside its step as the layout set it, also when the step was moved by hand or pushed off another
        // node (n8n draws it on the output)
        for (const node of graph.nodes) {
            const from = node.type === 'add' && graph.edges.find(edge => edge.target === node.id)?.source;
            if (from && placed[from] && laid[from] && laid[node.id])
                placed[node.id] = { x: placed[from].x + laid[node.id].x - laid[from].x, y: placed[from].y + laid[node.id].y - laid[from].y };
        }
        // and moves down off any card it would now cover
        return clearOf(placed, new Set(graph.nodes.filter(node => node.type !== 'add').map(node => node.id)), sizes);
    }, [graph, laid, pinned]);

    /** How many times new places reached the screen */
    const draws = useRef(0);
    useEffect(() => { draws.current += 1; }, [drawn]);
    /** Nodes slide from where they are drawn to their new places, so an added step never makes the graph jump */
    useEffect(() => {
        const from: Positions = { ...Object.fromEntries(nodesRef.current.map(node => [node.id, node.position])), ...dropped.current };
        hint.current = null;
        dropped.current = {};
        const moves = Object.entries(targets).some(([id, to]) => from[id] && (from[id].x !== to.x || from[id].y !== to.y));
        if (!fitted.current || !moves || stillMotion()) { setDrawn(targets); return; }
        const settle = settleFor(Math.max(...Object.entries(targets).map(([id, to]) => from[id] ? Math.hypot(to.x - from[id].x, to.y - from[id].y) : 0)));
        // The clock starts at the first frame: a frame's time can be earlier than this effect, which made t negative and
        // drew a node far behind its start for one frame (measured after a drop: 181 -> 166 -> 184)
        // and a slow frame (the add itself is drawn then) counts as a short one, so no card leaps half its way in one frame
        let last: number | null = null, gone = 0, sentAt = -1;
        let frame = 0;
        const tick = (time: number) => {
            // The places sent last are not drawn yet: the slide waits for them instead of running ahead unseen
            if (sentAt === draws.current) { last = time; frame = requestAnimationFrame(tick); return; }
            gone += Math.min(FRAME_MS, time - (last ?? time));
            last = time;
            const t = ease(Math.min(1, gone / settle));
            sentAt = draws.current;
            setDrawn(Object.fromEntries(Object.entries(targets).map(([id, to]) => {
                const at = from[id] ?? to;
                return [id, { x: at.x + (to.x - at.x) * t, y: at.y + (to.y - at.y) * t }];
            })));
            if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [targets]);

    /** The selection is React Flow's (box, Ctrl+click, Ctrl+A); a new `selected` from outside (a pick, an add) replaces it
     * unless React Flow already holds that node, as after a Ctrl+click */
    const shownSelected = useRef(selected);
    const shownAlso = useRef(alsoSelected);
    useEffect(() => {
        const held = new Set(nodesRef.current.filter(node => node.selected).map(node => node.id));
        const replace = shownSelected.current !== selected && !(selected && held.has(selected));
        shownSelected.current = selected;
        const also = new Set(shownAlso.current !== alsoSelected ? alsoSelected ?? [] : []);
        shownAlso.current = alsoSelected;
        // Each node keeps its measured size: a node without it is hidden by React Flow until measured again, so every
        // file change (a drag, an add) made all cards and lines blink for a frame (@xyflow/system `adoptUserNodes`)
        // A note stays selected while React Flow holds it: a click on it picks no step, which must not drop it; a step picked
        // or added after it does, or Delete would take both
        const notesHeld = new Set([...(replace && selected ? [] : [...held]), ...also].filter(id => id.startsWith(NOTE_PREFIX)));
        setNodes(now => { const measured = new Map(now.map(node => [node.id, node.measured])); return [...noteNodes(notes, notesHeld, editNote ?? null), ...graph.nodes.map((node: GraphNode) => ({
            measured: measured.get(node.id),
            id: node.id, type: node.type, data: node.data, selected: node.id === selected || also.has(node.id) || (!replace && held.has(node.id)),
            position: drawn[node.id] ?? targets[node.id],
            deletable: node.type === 'step' || node.type === 'trigger',
            draggable: node.type !== 'add',
        }))]; });
    }, [graph, drawn, targets, selected, alsoSelected, setNodes, notes, editNote]);

    useEffect(() => {
        if (fitted.current || !Object.keys(laid).length) return;
        fitted.current = true;
        requestAnimationFrame(() => void fitView({ padding: 0.2, maxZoom: 1 }));
    }, [laid, fitView]);

    const edges = useMemo<Edge[]>(() => graph.edges.map((edge: GraphEdge) => ({
        id: edge.id, source: edge.source, target: edge.target, type: 'flow',
        sourceHandle: edge.sourceHandle ?? null, targetHandle: edge.targetHandle ?? null,
        markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: 'var(--text-muted)' },
        selected: edge.id === pickedEdge, deletable: Boolean(edge.need || edge.unlink || edge.kept || edge.kind === 'loop'),
        // Its arrow end can be pulled off onto another step; from its start a pull draws a new line
        reconnectable: edge.need || edge.unlink || edge.kept ? 'target' as const : false, data: { edge },
    })), [graph, pickedEdge]);

    /** The line under the pointer that can take a step, found through its drawn path or its "+" */
    const edgeAt = (x: number, y: number) => {
        for (const element of document.elementsFromPoint(x, y)) {
            const holder = element.closest('[data-edge], .react-flow__edge');
            const id = holder?.getAttribute('data-edge') ?? holder?.getAttribute('data-id');
            const edge = id ? graph.edges.find(item => item.id === id) : undefined;
            if (edge?.insert) return edge;
        }
        return undefined;
    };
    /** Let go off a line, a step goes after the nearest step above the place it was let go; above every step, first */
    const placeBelow = (at: XY): InsertAt => {
        let best: { path: InsertAt['list']; distance: number } | null = null;
        for (const node of nodesRef.current) {
            const item = graph.nodes.find(entry => entry.id === node.id);
            if (item?.type !== 'step' || node.position.y >= at.y) continue;
            const distance = Math.hypot(node.position.x - at.x, node.position.y - at.y);
            if (!best || distance < best.distance) best = { path: item.data.path, distance };
        }
        return best ? { list: best.path.slice(0, -1), index: Number(best.path[best.path.length - 1]) + 1 } : { list: ['steps'], index: 0 };
    };
    /** The step, trigger or start card under the pointer: a line let go anywhere on a card counts, not only on its small
     * dot, as n8n takes a line dropped on a node */
    const cardAt = (event: MouseEvent | TouchEvent) => {
        const point = 'changedTouches' in event ? event.changedTouches[0] : event;
        const found = document.elementsFromPoint(point.clientX, point.clientY).map(element => element.closest('.react-flow__node-step, .react-flow__node-trigger, .react-flow__node-start')).find(Boolean);
        return { point, id: found?.getAttribute('data-id') ?? null, element: found };
    };
    /** The card under the pointer that has inputs of its own */
    const slotCard = (event: React.DragEvent) => {
        const id = document.elementsFromPoint(event.clientX, event.clientY).map(element => element.closest('.react-flow__node-step')).find(Boolean)?.getAttribute('data-id');
        const node = id ? graph.nodes.find(item => item.id === id) : undefined;
        return node?.type === 'step' && node.data.slots.length ? node.id : null;
    };
    /** What is under a line let go off every card that is not empty canvas, as the reason nothing happens. Groups and notes let
     * the pointer through, so they are found by their boxes. An open group is only a frame: its inside is canvas. */
    const landed = (point: { clientX: number; clientY: number }, near?: string | null): { on: 'outside' | 'group' | 'add' | 'note'; say: string } | null => {
        const top = document.elementFromPoint(point.clientX, point.clientY);
        if (!top?.closest('.flow-canvas') || top.closest('.react-flow__panel')) return { on: 'outside', say: 'The line stays. Let it go on empty canvas to remove it' };
        const over = [...document.querySelectorAll('.flow-canvas .react-flow__node')].filter(card => {
            const box = card.getBoundingClientRect();
            return card.getAttribute('data-id') === near || (point.clientX >= box.left && point.clientX <= box.right && point.clientY >= box.top && point.clientY <= box.bottom);
        }).map(card => card.getAttribute('data-id') ?? '');
        if (over.some(id => groups.some((group, index) => group.collapsed && id === `group:${index}`))) return { on: 'group', say: 'The group is closed. Open it to connect a line to a card in it' };
        if (over.some(id => latest.current.nodes.find(node => node.id === id)?.type === 'add')) return { on: 'add', say: 'The + adds a new step. Let the line go on a card to connect it, or on empty canvas to remove it' };
        if (over.some(id => id.startsWith(NOTE_PREFIX))) return { on: 'note', say: 'A note takes no line. Let it go on a card to connect it, or on empty canvas to remove it' };
        return null;
    };
    /** Where the arrow end of a line was taken hold of, while it is being pulled */
    const pulled = useRef<{ x: number; y: number } | null>(null);
    const endDrag = () => { setDropEdge(null); zone.current = null; preview.current?.(null); };
    /** What a line from this output is called in the note: the node's name, and its branch when it is one */
    const labelOf = (source: string, handle: string | null) => {
        const node = graph.nodes.find(item => item.id === source);
        const title = node?.type === 'step' || node?.type === 'trigger' ? node.data.title : 'the start';
        const outlet = node?.type === 'step' && handle ? node.data.outlets.find(item => item.id === handle)?.label : undefined;
        return outlet ? `${title} · ${outlet}` : title;
    };
    /** The output a card with its middle here would join (none: it stays unconnected); cards in a closed group are hidden */
    const zoneAt = (point: XY, skip: Set<string>, takes: (source: string, handle: string | null) => boolean) => {
        const hidden = new Set(groups.filter(group => group.collapsed).flatMap(group => group.nodes));
        return findZone(point, nodesRef.current.filter(node => !hidden.has(node.id)), skip, getInternalNode, takes, labelOf);
    };
    /** A let-go line's new step, moved down until it covers no drawn node, as n8n places it (`useCanvasOperations.ts`
     * `resolveNodePlacement` -> `getNewNodePosition`) */
    const freePlace = (at: XY) => {
        // A "+" is no card to keep clear of: it moves on after the new step
        const drawnNow = Object.fromEntries(nodesRef.current.filter(node => node.type !== 'add' && node.type !== 'sticky').map(node => [node.id, node.position]));
        const sizes = Object.fromEntries(graph.nodes.map(node => [node.id, sizeOf(node)]));
        return clearOf({ ...drawnNow, '': at }, new Set(Object.keys(drawnNow)), { ...sizes, '': { width: NODE_SIZE.step.width, height: stepHeight(0) } })[''];
    };

    /** The selected steps and triggers, drawn now: two or more get the selection bar */
    const folded = new Set(groups.filter(group => group.collapsed).flatMap(group => group.nodes));
    const pickedIds = nodes.filter(node => node.selected && !folded.has(node.id) && (node.type === 'step' || node.type === 'trigger')).map(node => node.id);
    const pickOnly = (ids: string[]) => { setPickedEdge(null); setNodes(all => all.map(node => ({ ...node, selected: ids.includes(node.id) }))); };
    const selectAll = () => { setPickedEdge(null); setNodes(all => all.map(node => ({ ...node, selected: node.type === 'step' || node.type === 'trigger' }))); };
    /** Where a note made by Shift+S goes: its middle in the middle of the canvas as shown */
    const noteAt = (): XY => {
        const box = document.querySelector('.flow-canvas')?.getBoundingClientRect();
        const middle = screenToFlowPosition(box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : { x: 0, y: 0 });
        const at = { x: snap(middle.x - NOTE_SIZE.width / 2), y: snap(middle.y - NOTE_SIZE.height / 2) };
        // Clear of the cards: a note over the middle of the flow goes up above the cards it would cover
        const cards = nodesRef.current.filter(node => node.type !== 'sticky' && node.type !== 'cluster');
        const covered = cards.filter(node => { const w = node.measured?.width ?? NODE_SIZE.step.width, h = (node.measured?.height ?? NODE_SIZE.step.height) + LABEL_ROOM;
            return node.position.x < at.x + NOTE_SIZE.width && node.position.x + w > at.x && node.position.y < at.y + NOTE_SIZE.height && node.position.y + h > at.y; });
        return covered.length ? { x: at.x, y: snap(Math.min(...covered.map(node => node.position.y)) - NOTE_SIZE.height - 2 * GRID) } : at;
    };
    /** The steps right after the moved cards, kept where they are: a step without a place of its own stands from the one
     * before it (`aroundPinned`), and in n8n only the dragged card moves. One the moved card now covers goes down off it. */
    const staying = (put: Positions): Positions => {
        const cards = graph.nodes.filter(node => node.type !== 'add' && targets[node.id]);
        const next = new Set(graph.edges.filter(edge => edge.kind !== 'loop' && put[edge.source] && !put[edge.target] && !pinned[edge.target]).map(edge => edge.target));
        const after = cards.filter(node => node.type === 'step' && next.has(node.id));
        if (!after.length) return {};
        const now = clearOf({ ...Object.fromEntries(cards.map(node => [node.id, targets[node.id]])), ...put }, new Set([...Object.keys(pinned), ...Object.keys(put)]),
            Object.fromEntries(cards.map(node => [node.id, sizeOf(node)])));
        return Object.fromEntries(after.map(node => [node.id, { x: snap(now[node.id].x), y: snap(now[node.id].y) }]));
    };
    if (controls) controls.current = { selectAll, noteAt, picked: () => nodes.filter(node => node.selected && (node.type === 'step' || node.type === 'trigger')).map(node => node.id), clear: () => { setNodes(all => all.map(node => ({ ...node, selected: false }))); onSelect(null); } };
    /** The cards a right-click acts on: every selected one when the clicked card is among them, else that card */
    const menuIds = (id: string) => { const picked = nodesRef.current.filter(node => node.selected && (node.type === 'step' || node.type === 'trigger')).map(node => node.id);
        return picked.includes(id) ? picked : [id]; };

    const handlers = useRef({ onCopy, onPaste, onDuplicate, onRemove, onRename, onOpen, onSelect, graph, selected, onAddNote, noteAt });
    handlers.current = { onCopy, onPaste, onDuplicate, onRemove, onRename, onOpen, onSelect, graph, selected, onAddNote, noteAt };
    /** Ctrl+A selects every step and trigger, Ctrl+D duplicates the selection, as in n8n (Canvas.vue keymap `ctrl_a`,
     * `ctrl_d`). Copy, cut and paste use the page's clipboard events, as n8n's `useClipboard` reads a paste: they need
     * no clipboard permission, and text being copied in a field or from the page is left alone. */
    useEffect(() => {
        const typing = (target: EventTarget | null) => target instanceof HTMLElement && target.closest('input, textarea, [contenteditable="true"], .monaco-editor');
        /** Lists, tabs, menus and dialogs use the arrow keys themselves */
        const ownsArrows = (target: EventTarget | null) => target instanceof HTMLElement && target.closest('[role="tab"], [role="listbox"], [role="menu"], [role="dialog"], [role="slider"], [role="combobox"], select, .flow-inspector');
        /** They are the canvas's own when nothing else has them: the focus is on it or nowhere, or the pointer is over it (a card was
         * just picked in the nodes panel); else they scroll the list or panel in focus */
        const forCanvas = (target: EventTarget | null) => !(target instanceof HTMLElement) || target === document.body || Boolean(target.closest('.flow-canvas')) || Boolean(document.querySelector('.flow-canvas:hover'));
        const chosen = () => nodesRef.current.filter(node => node.selected && (node.type === 'step' || node.type === 'trigger')).map(node => node.id);
        /** Notes copy, cut and duplicate with the cards, as n8n's stickies (they are nodes there) */
        const pickedNotes = () => nodesRef.current.filter(node => node.selected && node.type === 'sticky').map(node => node.id);
        /** Zoom keys without Ctrl, as n8n's keymap: + and - zoom, 0 goes back to 100 %, 1 fits the flow (Canvas.vue
         * `onZoomIn`, `onZoomOut`, `onResetZoom` to its default zoom 1, `onFitView` with padding 0.2 and max zoom 1) */
        const zooms: Record<string, () => unknown> = { '+': zoomIn, '=': zoomIn, '-': zoomOut, '_': zoomOut, '0': () => zoomTo(1), '1': () => fitView({ padding: 0.2, maxZoom: 1 }) };
        /** The node keys act on: the studio's selected one when React Flow holds it, else the first selected (n8n: the last selected) */
        const current = () => { const ids = chosen(); return ids.includes(handlers.current.selected ?? '') ? handlers.current.selected : ids[0] ?? null; };
        const walk = (event: KeyboardEvent) => {
            const from = current();
            if (!from) return false;
            const arrow = event.key as Arrow, { graph: now } = handlers.current;
            if (event.shiftKey && (arrow === 'ArrowLeft' || arrow === 'ArrowRight')) {
                const ids = new Set(reach(now, from, arrow));
                setNodes(all => all.map(node => ({ ...node, selected: ids.has(node.id) })));
                return true;
            }
            const to = arrowTarget(now, Object.fromEntries(nodesRef.current.map(node => [node.id, node.position])), from, arrow);
            if (to) { setPickedEdge(null); handlers.current.onSelect(to); }
            return true;
        };
        const keys = (event: KeyboardEvent) => {
            const key = event.key.toLowerCase();
            const bare = !typing(event.target) && !event.ctrlKey && !event.metaKey && !event.altKey;
            // Arrow keys move the canvas; with Ctrl they go from card to card along the lines, with Shift they pick every card before or after
            if (!event.defaultPrevented && !typing(event.target) && !ownsArrows(event.target) && forCanvas(event.target) && !event.altKey && event.key.startsWith('Arrow')) {
                if (event.ctrlKey || event.metaKey || event.shiftKey) { if (walk(event)) event.preventDefault(); return; }
                event.preventDefault();
                const view = getViewport(), by = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [1, 0], ArrowRight: [-1, 0] }[event.key as Arrow];
                showMap(); hideMap();
                void setViewport({ ...view, x: view.x + by[0] * ARROW_PAN, y: view.y + by[1] * ARROW_PAN });
                return;
            }
            if (bare && event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) { const id = current(); if (id) { event.preventDefault(); handlers.current.onOpen(id); } return; }
            if (!typing(event.target) && event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey && event.code === 'KeyS') { event.preventDefault(); handlers.current.onAddNote(handlers.current.noteAt()); return; }
            if (bare && event.key === 'F2') { const id = current(); if (id) { event.preventDefault(); handlers.current.onRename(id); } return; }
            if (!typing(event.target) && !event.ctrlKey && !event.metaKey && !event.altKey && zooms[key]) { event.preventDefault(); void zooms[key](); return; }
            // Ctrl + = - 0 with the pointer over the canvas zoom the canvas, not the App (the App's zoom leaves `data-own-zoom` alone)
            const over = document.querySelector('.flow-canvas:hover');
            if (over && (event.ctrlKey || event.metaKey) && !event.altKey && key === 'f') { event.preventDefault(); setSearching(true); return; }
            if (over && (event.ctrlKey || event.metaKey) && !event.altKey && (key === '+' || key === '=' || key === '-' || key === '_' || key === '0')) {
                event.preventDefault(); void zooms[key](); return;
            }
            if (typing(event.target) || !(event.ctrlKey || event.metaKey) || (key !== 'a' && key !== 'd')) return;
            event.preventDefault();
            if (key === 'd') { const ids = [...chosen(), ...pickedNotes()]; if (ids.length) handlers.current.onDuplicate(ids); return; }
            selectAll();
        };
        const copy = (event: ClipboardEvent) => {
            if (typing(event.target) || String(window.getSelection() ?? '')) return;
            const ids = [...chosen(), ...pickedNotes()], text = ids.length ? handlers.current.onCopy(ids) : null;
            if (!text) return;
            event.preventDefault();
            event.clipboardData?.setData('text/plain', text);
            if (event.type === 'cut') handlers.current.onRemove(ids);
        };
        const paste = (event: ClipboardEvent) => {
            const text = event.clipboardData?.getData('text/plain');
            if (!typing(event.target) && text && handlers.current.onPaste(text)) event.preventDefault();
        };
        const events = [['keydown', keys], ['copy', copy], ['cut', copy], ['paste', paste]] as const;
        events.forEach(([type, listener]) => window.addEventListener(type, listener as EventListener));
        return () => events.forEach(([type, listener]) => window.removeEventListener(type, listener as EventListener));
    }, [setNodes, zoomIn, zoomOut, zoomTo, fitView, getViewport, setViewport, showMap, hideMap]);

    /** Groups drawn as cards behind their members; a closed group hides its cards and takes their lines */
    const shownNodes = useMemo(() => {
        const closed = new Set<string>(), owner = new Map<string, string>();
        groups.forEach((group, index) => { if (group.collapsed) group.nodes.forEach(id => { closed.add(id); owner.set(id, `group:${index}`); }); });
        const frames = groupNodes(groups, nodes), frameOf = new Map(frames.map(frame => [frame.id, frame]));
        // A "+" after a folded card stands right after the closed group, as n8n shows the add button after a closed group
        const plus = new Set(nodes.filter(node => node.type === 'add').map(node => node.id)), moved = new Map<string, XY>();
        edges.forEach(edge => {
            const frame = plus.has(edge.target) ? frameOf.get(owner.get(edge.source) ?? '') : undefined;
            if (frame) moved.set(edge.target, { x: frame.position.x + (frame.width ?? 0) + 60, y: frame.position.y + (frame.height ?? 0) / 2 - NODE_SIZE.add.height / 2 });
        });
        // Cards of a closed group fade out where they are (not taken away), so closing and opening is smooth
        return [...frames, ...(closed.size ? nodes.map(node => closed.has(node.id) ? { ...node, className: 'flow-folded', selectable: false, draggable: false, selected: false }
            : moved.has(node.id) ? { ...node, position: moved.get(node.id)! } : node) : nodes)];
    }, [nodes, groups, edges]);
    const shownEdges = useMemo(() => groupEdges(edges, groups), [edges, groups]);
    const drawnNodes = useMemo(() => matches ? shownNodes.map(node => (node.type === 'step' || node.type === 'trigger') && !matches.has(node.id)
        ? { ...node, className: `${node.className ?? ''} flow-dim` } : node) : shownNodes, [shownNodes, matches]);
    const findable = useMemo(() => graph.nodes.flatMap(node => node.type === 'step' ? [{ id: node.id, text: `${node.data.title} ${node.data.stepId} ${node.data.kind} ${node.data.detail}` }]
        : node.type === 'trigger' ? [{ id: node.id, text: `${node.data.title} ${node.data.kind} ${node.data.detail}` }] : []), [graph]);
    /** A found card is selected and brought to the middle; one in a closed group brings its group */
    const focusCard = useCallback((id: string) => {
        const group = groups.findIndex(item => item.collapsed && item.nodes.includes(id));
        if (group < 0) { setPickedEdge(null); onSelect(id); }
        void fitView({ nodes: [{ id: group < 0 ? id : `group:${group}` }], duration: 250, maxZoom: 1, padding: 1.2 });
    }, [groups, onSelect, fitView]);
    /** A closed group has its cards' run state: running while any of them runs or waits its turn, then failed or done,
     * so its lines get the light and the green, and the group its turning ring */
    const statuses = useMemo(() => {
        const out = { ...context.statuses };
        groups.forEach((group, index) => {
            if (!group.collapsed) return;
            const seen = group.nodes.map(id => context.statuses[id]).filter(Boolean);
            if (!seen.length) return;
            out[`group:${index}`] = seen.includes('failed') ? 'failed' : seen.includes('running') || seen.length < group.nodes.length ? 'running'
                : seen.includes('waiting') ? 'waiting' : 'succeeded';
        });
        return out;
    }, [context.statuses, groups]);

    /** The latest callbacks behind functions that never change, so the context below changes only with what cards draw:
     * a new context on every render redrew every card on each frame of a drag */
    const live = useRef({ context, groups, pickOnly });
    live.current = { context, groups, pickOnly };
    const drawnNow = useCallback(() => Object.fromEntries(nodesRef.current.filter(node => node.type === 'step').map(node => [node.id, { x: snap(node.position.x), y: snap(node.position.y) }])), []);
    const actions = useMemo(() => ({
        onGroupButton: ((index, action, x, y) => {
            const now = live.current;
            if (action === 'pick') now.pickOnly(now.groups[index]?.nodes ?? []);
            else now.context.onGroupButton?.(index, action, x, y);
        }) as NonNullable<CanvasContext['onGroupButton']>,
        onInsert: (at: InsertAt) => live.current.context.onInsert(at),
        onRemoveEdge: ((edge) => live.current.context.onRemoveEdge(edge, drawnNow())) as CanvasContext['onRemoveEdge'],
        onNodeButton: ((id, action, x, y) => live.current.context.onNodeButton?.(id, action, x, y)) as NonNullable<CanvasContext['onNodeButton']>,
        onSlot: ((id, slot) => live.current.context.onSlot?.(id, slot)) as NonNullable<CanvasContext['onSlot']>,
        onSlotClear: ((id, slot, index) => live.current.context.onSlotClear?.(id, slot, index)) as NonNullable<CanvasContext['onSlotClear']>,
        onNote: ((id, change) => live.current.context.onNote?.(id, change)) as NonNullable<CanvasContext['onNote']>,
    }), [drawnNow]);
    const shared = useMemo<CanvasContext>(() => ({ statuses, problems: context.problems, insertTarget: context.insertTarget, review: context.review,
        canRun: context.canRun, pinnedOutputs: context.pinnedOutputs, dropEdge, hoverEdge, ...actions }), [statuses, context.problems, context.insertTarget, context.review, context.canRun, context.pinnedOutputs, dropEdge, hoverEdge, actions]);

    return <FlowCanvasContext.Provider value={shared}>
        <div data-own-zoom className="flow-canvas relative w-full h-full"
            onDragOver={event => {
                if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;
                event.preventDefault(); event.dataTransfer.dropEffect = 'copy';
                const edge = edgeAt(event.clientX, event.clientY)?.id ?? null;
                if (edge !== dropEdge) setDropEdge(edge);
                // Off a line: the place it lands and the output it joins there, or none, shown before it is let go
                const point = screenToFlowPosition({ x: event.clientX, y: event.clientY });
                const onCard = Boolean(slotCard(event));
                zone.current = edge || onCard ? null : zoneAt(point, new Set(), canJoin);
                preview.current?.(edge || onCard ? null : { point, zone: zone.current });
            }}
            onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Element | null)) endDrag(); }}
            onDrop={event => {
                const raw = event.dataTransfer.getData(DRAG_TYPE);
                const joins = zone.current;
                endDrag();
                if (!raw) return;
                event.preventDefault();
                const edge = edgeAt(event.clientX, event.clientY);
                const center = screenToFlowPosition({ x: event.clientX, y: event.clientY });
                // Exactly where it was let go, as n8n keeps a dropped node's place (`resolveNodePlacement`, normalize: false)
                const at = { x: snap(center.x - NODE_SIZE.step.width / 2), y: snap(center.y - stepHeight(0) / 2) };
                hint.current = at;
                const place: DropTarget = edge?.insert ? { at: edge.insert } : joins ? { source: joins.source, handle: joins.handle } : { loose: true }, card = slotCard(event);
                onDropItem(raw, card ? { card, else: place } : place, edge ? undefined : at);
            }}>
            {searching && <CanvasSearch cards={findable} onFocus={focusCard} onMatches={setMatches} onClose={() => setSearching(false)} />}
            <ReactFlow nodes={drawnNodes} edges={shownEdges}
                onMoveStart={event => { if (event) showMap(); }} onMoveEnd={event => { if (event) hideMap(); }} onMouseMove={inMapCorner} onMouseLeave={() => inMapCorner(null)} nodeTypes={NODE_TYPES} edgeTypes={EDGE_TYPES}
                onNodesChange={onNodesChange} minZoom={0.2} maxZoom={1.75} proOptions={{ hideAttribution: true }}
                deleteKeyCode={['Delete', 'Backspace']}
                // As n8n on a desktop: a drag on empty canvas draws a selection box; the middle button, or a drag while Ctrl or
                // Space is held, moves the canvas (the pointer turns into a hand); the wheel moves it up and down, with Shift left
                // and right, a trackpad every way, and with Ctrl it zooms
                panOnScroll panOnScrollSpeed={1} zoomActivationKeyCode={['Control', 'Meta']}
                selectionOnDrag panOnDrag={[1]} panActivationKeyCode={['Space', 'Control', 'Meta']}
                // Arrow keys move the canvas (above); React Flow would also nudge a focused node 5 px with them
                disableKeyboardA11y
                onNodeClick={(_, node) => { setPickedEdge(null); onSelect(node.type === 'add' || node.type === 'sticky' ? null : node.id); }}
                onNodeDoubleClick={(_, node) => { if (node.type === 'step' || node.type === 'trigger') onOpen(node.id); }}
                onPaneClick={() => { setPickedEdge(null); onSelect(null); }}
                onEdgeClick={(_, edge) => { setPickedEdge(edge.id); onSelect(null); }}
                onEdgeMouseEnter={(_, edge) => setHoverEdge(edge.id)} onEdgeMouseLeave={() => setHoverEdge(null)}
                // A dragged node follows the pointer exactly and goes onto the grid when let go (it slides there, see settleFor):
                // React Flow's snapToGrid snaps the pointer and then the node, so a node trailed the pointer by up to 1.5 grid cells
                // The dropped places are drawn in the same render as the file change, and the slide starts from them:
                // else the nodes were drawn back where they were before the drag for a frame or two
                onNodeDragStart={(_, node) => {
                    dragging.current = true; showMap();
                    if (node.type !== 'cluster') return;
                    const ids = (node.data as { ids: string[] }).ids;
                    groupDrag.current = { start: node.position, members: Object.fromEntries(nodesRef.current.filter(card => ids.includes(card.id)).map(card => [card.id, card.position])) };
                }}
                // A group's title bar drags its cards; the group is drawn from them, so it follows
                onNodeDrag={(_, node) => {
                    const drag = groupDrag.current;
                    if (node.type !== 'cluster' || !drag) return;
                    const dx = node.position.x - drag.start.x, dy = node.position.y - drag.start.y;
                    setNodes(all => all.map(card => drag.members[card.id] ? { ...card, position: { x: drag.members[card.id].x + dx, y: drag.members[card.id].y + dy } } : card));
                }}
                onNodeDragStop={(_, __, dragged) => {
                    dragging.current = false; hideMap();
                    const drag = groupDrag.current;
                    groupDrag.current = null;
                    const moved = dragged.some(node => node.type === 'cluster') && drag
                        ? nodesRef.current.filter(card => drag.members[card.id]) : dragged.filter(node => node.type !== 'cluster');
                    const places = Object.fromEntries(moved.map(node => [node.id, node.position]));
                    if (!dragged.some(node => node.type === 'cluster')) {
                        // Each open group's box without the dragged cards: a card now wholly outside its group's box leaves
                        // it, a card whose middle is inside another group's box joins that one
                        const ids = new Set(moved.map(node => node.id)), changes: { id: string; to: number | null }[] = [];
                        const boxes = groups.map(group => group.collapsed ? null
                            : groupNodes([{ ...group, nodes: group.nodes.filter(id => !ids.has(id)) }], nodesRef.current)[0] ?? null);
                        for (const node of moved) {
                            if (node.type !== 'step' && node.type !== 'trigger') continue;
                            const size = { w: node.measured?.width ?? NODE_SIZE.step.width, h: node.measured?.height ?? NODE_SIZE.step.height };
                            const mid = { x: node.position.x + size.w / 2, y: node.position.y + size.h / 2 };
                            const from = groups.findIndex(group => group.nodes.includes(node.id));
                            const into = boxes.findIndex(box => box && mid.x > box.position.x && mid.x < box.position.x + (box.width ?? 0)
                                && mid.y > box.position.y && mid.y < box.position.y + (box.height ?? 0));
                            const own = from >= 0 ? boxes[from] : null;
                            const outside = own && (node.position.x > own.position.x + (own.width ?? 0) || node.position.x + size.w < own.position.x
                                || node.position.y > own.position.y + (own.height ?? 0) || node.position.y + size.h < own.position.y);
                            if (into >= 0 && into !== from) changes.push({ id: node.id, to: into });
                            else if (from >= 0 && outside && groups[from].nodes.length > 1) changes.push({ id: node.id, to: null });
                        }
                        if (changes.length) onRegroup(changes);
                    }
                    dropped.current = places;
                    setDrawn(now => ({ ...now, ...places }));
                    const put = Object.fromEntries(moved.map(node => [node.id, { x: snap(node.position.x), y: snap(node.position.y) }]));
                    onMoved(Object.entries({ ...staying(put), ...put }).map(([id, position]) => ({ id, position })));
                }}
                onDelete={({ nodes: gone, edges: cut }) => {
                    // A node takes its lines with it; a line on its own is one removal
                    if (gone.length) onRemove(gone.map(node => node.id));
                    else { const edge = graph.edges.find(item => item.id === cut[0]?.id); if (edge) context.onRemoveEdge(edge, drawnNow()); }
                }}
                onNodeContextMenu={(event, node) => { event.preventDefault(); if (node.type === 'step' || node.type === 'trigger') onContextMenu({ ids: menuIds(node.id), x: event.clientX, y: event.clientY }); }}
                onSelectionContextMenu={(event, picked) => { event.preventDefault(); onContextMenu({ ids: picked.filter(node => node.type === 'step' || node.type === 'trigger').map(node => node.id), x: event.clientX, y: event.clientY }); }}
                onPaneContextMenu={event => {
                    event.preventDefault();
                    const center = screenToFlowPosition({ x: event.clientX, y: event.clientY });
                    const pin = freePlace({ x: snap(center.x - NODE_SIZE.step.width / 2), y: snap(center.y - stepHeight(0) / 2) });
                    onContextMenu({ ids: [], x: event.clientX, y: event.clientY, at: placeBelow(pin), pin });
                }}
                // A loop's bottom dot takes only its own way back, which is there by itself
                isValidConnection={(connection: Connection | Edge) => connection.targetHandle !== 'loop' && canConnect(connection.source, connection.target, connection.sourceHandle ?? null)}
                onConnect={connection => onConnect(connection.source, connection.target, connection.sourceHandle ?? null)}
                onConnectEnd={(event, state) => {
                    // React Flow calls this for a pulled line end too: onReconnectEnd takes that one
                    if (pulled.current || state.isValid || !state.fromNode || !state.fromHandle) return;
                    const { point, id, element } = cardAt(event), own = state.fromNode.id, handle = state.fromHandle.id ?? null;
                    const onto = id ?? (state.toNode && state.toNode.type !== 'add' && state.toNode.type !== 'cluster' ? state.toNode.id : null);
                    if (state.fromHandle.type === 'target') {
                        // Pulled backwards, from an input: it comes from the output of that card nearest to the pointer
                        if (handle === 'loop' && onto && onto !== own) onHint('The last step inside the loop comes back here by itself, so no line is drawn into this dot');
                        if (!onto || onto === own || handle === 'loop') return;
                        const card = element ?? document.querySelector(`.react-flow__node[data-id="${CSS.escape(onto)}"]`);
                        const outputs = [...card?.querySelectorAll('.react-flow__handle.source') ?? []].map(output => {
                            const box = output.getBoundingClientRect();
                            return { id: output.getAttribute('data-handleid'), far: Math.hypot(box.x + box.width / 2 - point.clientX, box.y + box.height / 2 - point.clientY) };
                        }).sort((one, other) => one.far - other.far);
                        if (outputs.length) onConnect(onto, own, outputs[0].id);
                        return;
                    }
                    if (onto) { if (onto !== own) onConnect(own, onto, handle); return; }
                    const under = landed(point, state.toNode?.id);
                    if (under?.on === 'group') { onHint(under.say); return; }
                    if (state.toNode) return;
                    // Let go away from every node (n8n Canvas.vue onConnectEnd: create:connection:cancelled)
                    const center = screenToFlowPosition({ x: point.clientX, y: point.clientY });
                    onLinkOut(own, handle, freePlace({ x: snap(center.x), y: snap(center.y - stepHeight(0) / 2) }));
                }}
                onReconnectStart={event => { pulled.current = { x: event.clientX, y: event.clientY }; }}
                onReconnect={(old, connection) => { const edge = graph.edges.find(item => item.id === old.id); if (edge && connection.target !== edge.target) onRelink(edge, connection.target, drawnNow()); }}
                onReconnectEnd={(event, old, _, state) => {
                    const start = pulled.current, edge = graph.edges.find(item => item.id === old.id);
                    pulled.current = null;
                    if (state.isValid || !edge || !start) return;
                    const { point, id } = cardAt(event), near = state.toNode, onto = id ?? (near && near.type !== 'add' && near.type !== 'cluster' ? near.id : null);
                    // Let go where it was: nothing. On another card: it goes there, or the reason it cannot. On empty canvas: it is removed.
                    if (onto === edge.target || Math.hypot(point.clientX - start.x, point.clientY - start.y) < 24) return;
                    if (!onto) { const under = landed(point, near?.id); if (under) onHint(under.say); else context.onRemoveEdge(edge, drawnNow()); }
                    else if (canConnect(edge.source, onto, edge.sourceHandle ?? null)) onRelink(edge, onto, drawnNow());
                    else onConnect(edge.source, onto, edge.sourceHandle ?? null);
                }}>
                <DropPreview show={preview} />
                {FINGER && <TouchSize />}
                {pickedIds.length > 1 && <SelectionBar ids={pickedIds} onAction={(action, x, y) => onSelectionButton(pickedIds, action, x, y)} />}
                <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} />
                <Controls showInteractive={false} position="bottom-left">
                    <ControlButton title={mapOn ? 'Mini map is on: it shows while you move. Turn it off' : 'Mini map is off. Turn it on'} aria-label="Mini map" aria-pressed={mapOn} className={`flow-ctl ${mapOn ? 'is-on' : ''}`}
                        onClick={turnMap}><Lucide.Map /></ControlButton>
                    <ControlButton title="Find a node (Ctrl+F)" aria-label="Find a node" className="flow-ctl" onClick={() => setSearching(on => !on)}><Lucide.Search /></ControlButton>
                </Controls>
                {mapOn && mapShown && <MiniMap pannable zoomable position="bottom-right" className="flow-minimap" />}
            </ReactFlow>
        </div>
    </FlowCanvasContext.Provider>;
}

/** The flow drawn with React Flow; every change goes back to the caller, which changes the file */
export function FlowCanvas(props: FlowCanvasProps) {
    return <ReactFlowProvider><Canvas {...props} /></ReactFlowProvider>;
}
