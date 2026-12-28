import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { FlowProblem, FlowSummary } from '../../../api/engine/automation';
import { CodeEditor } from '@cluaiz/ui/code';
import { ActionListMenu } from '@cluaiz/ui/menu';
import { Dialog } from '@cluaiz/ui/overlay';
import { FlowCanvas, type CanvasControls, type CanvasMenu } from '../canvas/FlowCanvas';
import { freshId, lineRange, readFlow, renameId, setValue, stepIds, valueAt, type InsertAt } from '../model/flowDoc';
import { pinProblem, pinsOf, runMocks, setPin } from '../model/pins';
import { copyUpTo } from './runActions';
import { useFlowApplyTarget } from '../applyTarget';
import { ReviewBanner } from './ReviewBanner';
import { toast } from '@cluaiz/ui/feedback';
import { askContext, askContextAll, flowGraph, reviewChanges, type GraphNode, type Review } from '../model/flowGraph';
import { describePermissions, placeLines } from '../useFlows';
import { PermissionsText } from '../PermissionsText';
import { errorMessage } from '../../../api/client/errors';
import { agreed, flowsIn, sendAsking } from '../../../api/engine/automation';
import type { SelectionButton } from '../canvas/FlowGroups';
import { addItem, apartNote, canConnect, copyText, duplicate, followReads, insertPlace, lineProblem, link, paletteValue, pasteEdit, pinnedPositions, placeAfter, placeAfterAll, relink, removalNote, removeEdge, removeNodes, stayPut, rename, renameProblem, tidy, toggleOff,
    addGroup, changeGroup, extractedFlow, looseAt, regroup, flowNameProblem, groupProblem, groupsOf, removeGroup } from './flowActions';
import { RenameDialog } from './RenameDialog';
import { GroupDialog } from './GroupDialog';
import { useRunPlayback } from './runPlayback';
import { NodeDialog } from '../nodes/NodeDialog';
import { NodePalette, type PaletteItem } from './NodePalette';
import { clearSlot, dataChoices, fillSlot, SLOTS, takes, type SlotId, type SlotPick } from '../model/slots';
import { expressionHints } from '../model/hints';
import { PlaceLabel } from '../places/PlaceChooser';
import { StudioToolbar } from './StudioToolbar';
import { RunLogs } from './RunLogs';
import { useFlowCatalog } from './useFlowCatalog';
import { useProjectFlows } from './useProjectFlows';
import { EditorHome } from './editorHome';
import { useFlowDocument } from './useFlowDocument';
import { useFlowRuns } from './useFlowRuns';
import { useAgentsSide } from '../chat/agentsChats';
import { useFollowChat } from './useFollowChat';
import { FlowChats, type ChatContext } from './FlowChats';
import { useStudioPane } from './studioPane';
import { currentViewport } from '../../../core/viewport';
import { showPage, useLayoutStore } from '../../../store/ui/useLayoutStore';
import { useAgentsHome } from '../../../store/workspace/useAgentsHome';
import { addNote, changeNotes, notesOf, NOTE_PREFIX, removeNotes, splitNoteIds } from '../model/notes';
import type { NoteChange } from '../canvas/canvasContext';

const EMPTY_GRAPH = { nodes: [], edges: [], pointers: new Map<string, string>() };
/** Canvas, nodes panel, inspector and runs for one flow file. The nodes panel fills the App sidebar (and its flyout) when
 * they are given; without them it floats over the canvas behind the toolbar's +. */

export function FlowStudio({ target, onClose, onSaved, onCreated, dirtyRef, sidebar, flyout, rootOf, placeName }: { target?: FlowSummary; onClose: () => void; onSaved: (flow: FlowSummary) => void;
    /** The name of the place this automation is kept in */
    placeName?: string;
    /** The folder a place's chats work in (a project's files, or Personal's) */
    rootOf: (projectId?: string) => string | undefined;
    /** Another automation made from here (the selection bar's "Move to a new automation"): the list shows it */
    onCreated?: (flow: FlowSummary) => void;
    dirtyRef: RefObject<boolean>; sidebar?: HTMLDivElement | null; flyout?: HTMLDivElement | null }) {
    // Every call of this editor goes to the home it was opened in; another home opens another editor (the `key` in
    // `AutomationWorkspace.tsx`)
    const [home] = useState(() => useAgentsHome.getState().home);
    const [api] = useState(() => flowsIn(home));
    const doc = useFlowDocument(target, api);
    const projectFlows = useProjectFlows(home);
    /** The sidebar shows the nodes or the home's chats (its heading's tabs switch them); a card asked about opens the
     * chats with that card */
    const pane = useStudioPane(state => state.pane);
    const setPane = useStudioPane(state => state.setPane);
    useEffect(() => {
        useStudioPane.setState({ open: true, pane: useAgentsSide.getState().side === 'chat' ? 'chat' : 'nodes' });
        return () => useStudioPane.setState({ open: false });
    }, []);
    const arrived = useAgentsSide(state => state.arrived), came = useRef(arrived);
    // A chat of this automation was opened from outside while it is on screen
    useEffect(() => { if (came.current !== arrived) { came.current = arrived; setPane('chat'); } }, [arrived, setPane]);
    const [chatSeen, setChatSeen] = useState(false);
    const [askCard, setAskCard] = useState<ChatContext | null>(null);
    const takeCard = useCallback(() => setAskCard(null), []);
    const collapsed = useLayoutStore(state => state.sidebarCollapsed);
    useEffect(() => { if (pane === 'chat') setChatSeen(true); }, [pane]);
    const { catalog, error: catalogError } = useFlowCatalog();
    const runs = useFlowRuns(doc.summary?.name, api);
    useFollowChat(pane === 'chat', doc.reread, runs.refresh);
    const [selected, setSelected] = useState<string | null>(null);
    /** Cards picked together with `selected` by the last paste */
    const [pastedIds, setPastedIds] = useState<string[]>([]);
    /** The logs under the canvas: opened by a run started here, as n8n opens its logs panel */
    const [logsOpen, setLogsOpen] = useState(false);
    const runsAsked = useAgentsSide(state => Boolean(target) && state.runsOf === `${home ?? ''}/${target!.name}`);
    const [newest, setNewest] = useState(false);
    useEffect(() => { if (runsAsked) { setLogsOpen(true); setNewest(true); useAgentsSide.setState({ runsOf: null }); } }, [runsAsked]);
    useEffect(() => { if (newest && runs.runs[0]) { runs.setShown(runs.runs[0].run_id); setNewest(false); } }, [newest, runs.runs, runs.setShown]);
    /** The step, trigger or 'flow' whose settings panel is open: a double-click or Enter opens it, a click only selects (n8n `CanvasNodeDefault.vue` @dblclick -> activate) */
    const [opened, setOpened] = useState<string | null>(null);
    const [paletteOpen, setPaletteOpen] = useState(false);
    const [insertTarget, setInsertTarget] = useState<InsertAt | null>(null);
    // + on the canvas or the toolbar asks for a node: the Nodes tab shows; on a phone it takes the place of the canvas until one is chosen
    useEffect(() => {
        if (insertTarget || paletteOpen) setPane('nodes');
        if (insertTarget && currentViewport() === 'phone') useLayoutStore.getState().setMobilePane('list');
    }, [insertTarget, paletteOpen]);
    const [yamlView, setYamlView] = useState(false);
    const [menu, setMenu] = useState<CanvasMenu | null>(null);
    const controls = useRef<CanvasControls | null>(null);
    const [renaming, setRenaming] = useState<string | null>(null);
    /** The selected cards the name dialog is for: a new group, or a new automation made of them */
    const [naming, setNaming] = useState<{ ids: string[]; as: 'group' | 'extract' } | null>(null);
    /** The group whose name and icon are being changed (a double-click on its title bar) */
    const [editingGroup, setEditingGroup] = useState<number | null>(null);
    useEffect(() => {
        dirtyRef.current = doc.dirty;
        return () => { dirtyRef.current = false; };
    }, [dirtyRef, doc.dirty]);
    /** A change applied from the chat: what it touched, and the text before it */
    const [review, setReview] = useState<(Review & { before: string }) | null>(null);
    const setApplyTarget = useFlowApplyTarget(state => state.setTarget);

    const graph = useMemo(() => doc.value ? flowGraph(doc.value) : EMPTY_GRAPH, [doc.value]);
    const pinned = useMemo(() => pinnedPositions(doc.value), [doc.value]);
    const groups = useMemo(() => groupsOf(doc.value), [doc.value]);
    const notes = useMemo(() => notesOf(doc.value), [doc.value]);
    /** A note just made, open for writing until its text is done */
    const [editNote, setEditNote] = useState<string | null>(null);
    const newNote = (at: { x: number; y: number }) => { if (!doc.value) return; const made = addNote(doc.value, at); doc.change(made.edit); setEditNote(made.id); };
    /** A note's change from its card: its text (which ends the writing), colour, place and size; or it goes */
    const noteChange = (id: string, change: NoteChange | 'delete') => {
        if (!doc.value) return;
        if (change === 'delete') { doc.change(removeNotes(doc.value, [id])); return; }
        if ('text' in change || !Object.keys(change).length) setEditNote(null);
        if (Object.keys(change).length) doc.change(changeNotes(doc.value, { [id]: change }), 'color' in change ? `note-color:${id}` : '');
    };
    /** Steps and notes taken away together, as one undo step */
    const removeAll = (ids: string[]) => {
        const { notes: gone, rest } = splitNoteIds(ids), flow = doc.value;
        if (flow) doc.change(file => { if (rest.length) removeNodes(graph, flow, rest)(file); if (gone.length) removeNotes(flow, gone)(file); });
    };
    const node = (id: string | null) => graph.nodes.find(item => item.id === id);
    const selectedNode = node(selected);
    const flowName = typeof doc.value?.name === 'string' ? doc.value.name : doc.summary?.name ?? 'flow';

    /** Each problem goes to the step or trigger whose place holds it; the rest belong to the flow */
    const problems = useMemo(() => {
        const out: Record<string, FlowProblem[]> = {};
        const places = [...graph.pointers.entries()].sort((a, b) => b[0].length - a[0].length);
        for (const problem of doc.problems) {
            const id = places.find(([pointer]) => problem.path === pointer || problem.path.startsWith(`${pointer}/`))?.[1] ?? 'flow';
            (out[id] ??= []).push(problem);
        }
        return out;
    }, [doc.problems, graph]);

    const statuses = useRunPlayback(runs.detail?.steps, runs.shown, runs.live);
    const descriptions = useMemo(() => {
        const out: Record<string, string> = {};
        if (!catalog) return out;
        for (const of of ['step', 'trigger'] as const) {
            const defs = catalog.schema.$defs as Record<string, { oneOf?: { title?: string; properties?: Record<string, { description?: string }> }[] }> | undefined;
            for (const branch of defs?.[of]?.oneOf ?? []) {
                if (branch.title) out[`${of}:${branch.title}`] = branch.properties?.[branch.title]?.description ?? '';
            }
        }
        return out;
    }, [catalog]);

    useEffect(() => { if (selected && !selectedNode && selected !== 'flow') setSelected(null); }, [selected, selectedNode]);
    useEffect(() => { if (opened && opened !== 'flow' && !node(opened)) setOpened(null); });

    const docked = Boolean(sidebar || flyout);
    /** What a palette item is as an input of a step, or null: it goes on a line */
    const asInput = (item: PaletteItem): SlotPick | null => item.type === 'node' ? item.node.step === 'tool' ? { type: 'tool', ref: item.node.ref } : null
        : item.type === 'data' || item.type === 'answer' ? item : null;
    /** Puts it into that input; false when it does not fit */
    const putInput = (id: string, slot: SlotId, item: PaletteItem): boolean => {
        const step = node(id), what = asInput(item);
        const edit = doc.value && step?.type === 'step' && what ? fillSlot(doc.value, step.data.path, slot, what) : null;
        if (edit) doc.change(edit);
        return Boolean(edit);
    };
    /** A palette item into the file: at `place` when it was dropped (kept at `pin` when let go off a line), else where + or the selection says */
    const pick = (item: PaletteItem, place?: InsertAt, pin?: { x: number; y: number }) => {
        if (!doc.value) return;
        showPage();
        const slot = place ? undefined : insertTarget?.slot;
        if (slot) {
            if (!putInput(slot.step, slot.id, item)) toast.info('It is in this input already');
            setInsertTarget(null); setPaletteOpen(false); setSelected(slot.step);
            return;
        }
        if (item.type === 'data' || item.type === 'answer') return;
        const made = paletteValue(item, doc.value);
        const id = made.trigger ? `trigger:${Array.isArray(doc.value.on) ? doc.value.on.length : 0}` : String(made.value.id);
        const at = place ?? insertPlace(insertTarget, selectedNode, doc.value);
        // Only a place the pointer chose is kept; else the layout draws the step after the one it follows
        const add = addItem(at, made, doc.value, graph), stay = pin ?? at.pin;
        doc.change(stay ? file => { add(file); setValue(['ui', 'cluaiz', 'positions', id], stay)(file); } : add);
        setInsertTarget(null); setPaletteOpen(false);
        setSelected(id);
    };

    /** The same function on every render, so the nodes panel is not drawn again on each run step (it is memo) */
    const pickRef = useRef(pick);
    pickRef.current = pick;
    const stablePick = useCallback((item: PaletteItem, place?: InsertAt, pin?: { x: number; y: number }) => pickRef.current(item, place, pin), []);
    /** Closed without a choice; on a phone the canvas comes back in the place of the nodes */
    const closeInsert = useCallback(() => { setInsertTarget(null); showPage(); }, []);

    /** A whole flow file from a chat answer replaces the open one, as one undo step, and is marked for review */
    const applyFromChat = (incoming: string) => {
        const next = readFlow(incoming);
        if (!next.value || !doc.value || doc.text === null) { toast.error(next.error || 'The automation is not open'); return; }
        const text = doc.format === 'json' ? `${JSON.stringify(next.value, null, 2)}\n` : incoming.endsWith('\n') ? incoming : `${incoming}\n`;
        const changes = reviewChanges(doc.value, next.value);
        setReview({ ...changes, before: doc.text });
        doc.replace(text, 'chat');
        setYamlView(false); setSelected(null);
    };
    const applyRef = useRef(applyFromChat);
    applyRef.current = applyFromChat;
    useEffect(() => {
        setApplyTarget({ name: flowName, apply: text => applyRef.current(text) });
        return () => setApplyTarget(null);
    }, [flowName, setApplyTarget]);

    const pinRef = useRef<(id: string) => void>(() => {});
    const save = useCallback(async () => {
        const result = await doc.save();
        if (result) onSaved(result);
        return result;
    }, [doc, onSaved]);

    /** Pinned outputs: runs started here use them instead of running those steps (n8n's pinned data) */
    const pins = useMemo(() => pinsOf(doc.value), [doc.value]);
    const pinnedOutputs = useMemo(() => Object.fromEntries(Object.keys(pins).map(id => [id, true])), [pins]);
    const run = async () => {
        const saved = doc.dirty || doc.isNew ? await save() : undefined;
        if (saved === null) return;
        setLogsOpen(true);
        void runs.start(undefined, runMocks(doc.value, stepIds(doc.value?.steps)), undefined, saved?.name);
    };
    /** "Run up to here" (n8n's Execute step): the file as it is now, up to this step, the steps before reusing the run shown. It is
     * saved first, as Run saves it, so a permission the user has not confirmed is asked for and not taken */
    const runUpTo = async (target: GraphNode) => {
        if (target.type !== 'step' || !doc.value) return;
        const made = copyUpTo(doc.value, target.data.path, runs.detail?.steps);
        if (typeof made === 'string') { toast.error(made); return; }
        const saved = doc.dirty || doc.isNew ? await save() : undefined;
        if (saved === null) return;
        setLogsOpen(true);
        void runs.start(undefined, made.mocks, made.copy, saved?.name);
    };
    /** Pins the output the run shown gave this step, or takes its pin away */
    const togglePin = (id: string, output?: unknown) => {
        if (!doc.value) return;
        if (pins[id] !== undefined) { doc.change(setPin(doc.value, id, undefined)); return; }
        const given = output !== undefined ? output : runs.detail?.steps.filter(step => step.id === id && step.status === 'succeeded').at(-1)?.output;
        if (given === undefined) { toast.error('Run the automation first: a step\'s output is pinned from a run'); return; }
        const step = node(id);
        if (step?.type !== 'step') return;
        const problem = pinProblem(doc.value, step.data.path, given);
        if (problem) { toast.error(problem); return; }
        // The Engine finds a pinned step by the id written in the file, so a step without one gets it now
        const written = valueAt(doc.value, [...step.data.path, 'id']) === id, flow = doc.value;
        const name = written ? id : freshId(step.data.kind, stepIds(flow));
        doc.change(file => { if (!written) renameId(step.data.path, id, name)(file); setPin(flow, name, given)(file); });
    };
    pinRef.current = id => togglePin(id);
    /** D and the menu's Deactivate: each card picked is turned over, off or back on, in one change */
    const turnOver = (ids: string[]) => {
        const edits = ids.map(id => node(id)).map(item => item && toggleOff(item)).filter((edit): edit is NonNullable<typeof edit> => Boolean(edit));
        if (edits.length) doc.change(file => { for (const edit of edits) edit(file); });
        return edits.length > 0;
    };
    /** A run started here is still being played: Ctrl+Enter waits for it, as the toolbar's Run does */
    const runningRef = useRef(false);
    runningRef.current = runs.live && (Object.values(statuses).includes('running') || ['queued', 'running'].includes(runs.detail?.run.status ?? ''));

    useEffect(() => {
        const keys = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && insertTarget) { closeInsert(); return; }
            const typing = event.target instanceof HTMLElement && event.target.closest('input, textarea, [contenteditable="true"], .monaco-editor');
            // N opens the nodes panel for a step after the selected one, as n8n's keymap `n` (create:node)
            if (!typing && event.key === 'n' && !event.ctrlKey && !event.metaKey && !event.altKey && doc.value) {
                event.preventDefault();
                setInsertTarget({ ...insertPlace(null, selectedNode, doc.value), ...(selectedNode?.type === 'step' && { after: selectedNode.id }) });
                if (!docked) setPaletteOpen(true);
                return;
            }
            // P pins the selected step's output or unpins it, as n8n's keymap `p`
            if (!typing && event.key === 'p' && !event.ctrlKey && !event.metaKey && !event.altKey && selectedNode?.type === 'step') { event.preventDefault(); pinRef.current(selectedNode.id); return; }
            // D turns the selected cards off or on, as n8n's keymap `d` (deactivate)
            if (!typing && event.key === 'd' && !event.ctrlKey && !event.metaKey && !event.altKey && doc.value) {
                if (turnOver(controls.current?.picked() ?? (selectedNode ? [selectedNode.id] : []))) event.preventDefault();
                return;
            }
            // Shift+Alt+T tidies the flow, as n8n's keymap `shift_alt_t`
            if (!typing && event.shiftKey && event.altKey && event.code === 'KeyT' && doc.value) { event.preventDefault(); doc.change(tidy(doc.value)); return; }
            if (!(event.ctrlKey || event.metaKey) || typing) return;
            const key = event.key.toLowerCase();
            if (key === 's') { event.preventDefault(); void save(); }
            // Ctrl+Enter runs the automation, as n8n's keymap `ctrl_enter` (the toolbar's Run, with its checks)
            else if (key === 'enter' && !runningRef.current && !doc.isNew && !doc.problems.some(problem => problem.severity === 'error')) { event.preventDefault(); void run(); }
            // Ctrl+G groups the selected cards, as n8n's keymap `ctrl_g`
            else if (key === 'g' && !event.shiftKey) {
                const ids = controls.current?.picked() ?? [];
                if (ids.length) { event.preventDefault(); setNaming({ ids, as: 'group' }); }
            }
            else if (key === 'z' && !event.shiftKey) { event.preventDefault(); doc.undo(); }
            else if (key === 'y' || (key === 'z' && event.shiftKey)) { event.preventDefault(); doc.redo(); }
        };
        window.addEventListener('keydown', keys);
        return () => window.removeEventListener('keydown', keys);
    }, [doc, save, selectedNode, insertTarget, docked, graph, run, turnOver]);

    /** Copied steps into the file, as one undo step; the first new one is selected */
    const paste = (text: string, at?: InsertAt | null) => {
        const made = doc.value && pasteEdit(text, doc.value, at ?? insertPlace(insertTarget, selectedNode, doc.value));
        if (!made) return false;
        doc.change(made.edit);
        setSelected(made.first || null);
        setPastedIds(made.ids);
        return true;
    };

    const renamed = renaming ? node(renaming) : undefined;
    /** What the menu acts on, named as n8n's menu names it ("Copy 2 nodes") */
    const menuNode = menu?.ids.length === 1 ? node(menu.ids[0]) : undefined;
    const subject = menu && menu.ids.length > 1 ? ` ${menu.ids.length} nodes` : '';
    const turnable = (menu?.ids ?? []).map(id => node(id)).filter((item): item is GraphNode => Boolean(item && toggleOff(item)));
    /** The right-click menu in n8n's order and look (`useContextMenu.ts`): no icons, shortcuts as key caps, groups split
     * by lines; only what Cluaiz can do */
    const menuActions = (picked: string[]) => picked.length ? [
        ...(menuNode ? [{ id: 'open', label: 'Open…', keys: ['↵'] }] : []),
        ...(menuNode?.type === 'step' ? [{ id: 'upto', label: 'Run up to here' }] : []),
        ...(menuNode?.type === 'step' && runs.shown ? [{ id: 'rerun', label: 'Run again from here' }] : []),
        ...(menuNode?.type === 'step' ? [{ id: 'pin', label: pins[menuNode.id] !== undefined ? 'Unpin output' : 'Pin output', keys: ['P'] }] : []),
        ...(menuNode ? [{ id: 'rename', label: 'Rename', keys: ['F2'] }] : []),
        ...(turnable.length ? [{ id: 'toggle', label: `${turnable.every(item => (item.type === 'step' || item.type === 'trigger') && item.data.off) ? 'Activate' : 'Deactivate'}${subject}`, keys: ['D'] }] : []),
        { id: 'copy', label: `Copy${subject}`, keys: ['Ctrl', 'C'] },
        { id: 'duplicate', label: `Duplicate${subject}`, keys: ['Ctrl', 'D'] },
        ...(picked.some(id => groups.some(group => group.nodes.includes(id))) ? [{ id: 'leave', label: 'Remove from group', divider: true }] : []),
        { id: 'tidy', label: 'Tidy up workflow', keys: ['⇧', 'Alt', 'T'], divider: true },
        { id: 'all', label: 'Select all', keys: ['Ctrl', 'A'], divider: true }, { id: 'none', label: 'Clear selection' },
        { id: 'delete', label: `Delete${subject}`, keys: ['Del'], divider: true },
    ] : [
        { id: 'add', label: 'Add node', keys: ['N'] }, { id: 'note', label: 'Add sticky note', keys: ['⇧', 'S'] }, { id: 'paste', label: 'Paste', keys: ['Ctrl', 'V'] },
        { id: 'tidy', label: 'Tidy up workflow', keys: ['⇧', 'Alt', 'T'], divider: true },
        { id: 'all', label: 'Select all', keys: ['Ctrl', 'A'], divider: true }, { id: 'none', label: 'Clear selection' },
    ];
    const onMenu = (action: string) => {
        if (!menu || !doc.value) return;
        const ids = menu.ids, text = () => copyText(graph, doc.value!, ids);
        const edits: Record<string, () => ReturnType<typeof duplicate>> = {
            delete: () => removeNodes(graph, doc.value!, ids), tidy: () => tidy(doc.value!) };
        if (action === 'open' && menuNode) { setSelected(menuNode.id); setOpened(menuNode.id); }
        else if (action === 'rename' && menuNode) setRenaming(menuNode.id);
        else if (action === 'toggle') turnOver(ids);
        else if (action === 'upto' && menuNode) void runUpTo(menuNode);
        else if (action === 'pin' && menuNode) togglePin(menuNode.id);
        else if (action === 'rerun' && runs.shown && menuNode?.type === 'step') void runs.start({ run: runs.shown, step: menuNode.data.stepId });
        else if (action === 'copy') {
            const copied = text();
            if (copied) void navigator.clipboard.writeText(copied)
                .catch(() => toast.error('The clipboard could not be written. Press Ctrl+C instead.'));
        }
        else if (action === 'duplicate') { const copied = text(); if (copied) paste(copied, placeAfterAll(graph, ids)); }
        else if (action === 'paste') void navigator.clipboard.readText().then(copied => { if (!paste(copied, menu.at)) toast.error('The clipboard holds no steps'); })
            .catch(() => toast.error('The clipboard could not be read. Press Ctrl+V instead.'));
        // A step added from the canvas's menu stands where it was right-clicked, unconnected, as n8n's "Add node" there
        else if (action === 'add' && menu.at && doc.value) { setInsertTarget({ ...looseAt(doc.value), pin: menu.pin }); if (!docked) setPaletteOpen(true); }
        else if (action === 'note') newNote(menu.pin ?? controls.current?.noteAt() ?? { x: 0, y: 0 });
        else if (action === 'leave') doc.change(regroup(doc.value, ids.map(id => ({ id, to: null }))));
        else if (action === 'all') controls.current?.selectAll();
        else if (action === 'none') controls.current?.clear();
        else { const edit = edits[action]?.(); if (edit) doc.change(edit); }
    };

    /** "Ask the chat": the sidebar's Chat tab opens (the sidebar too, when it was folded) and the card goes into its
     * message box, as n8n's "Add node to chat". With no sidebar, a chat window open elsewhere gets it. */
    const ask = (card: ChatContext) => {
        if (!docked) { document.dispatchEvent(new CustomEvent('insert-chat-context', { detail: card })); return; }
        if (collapsed) useLayoutStore.getState().setSidebarCollapsed(false);
        setPane('chat'); setAskCard(card);
    };

    /** The card toolbar, as n8n's: run (again from this step when a run is shown, else the whole automation), turn off or
     * on, delete, ask the chat (the file and this step go to the chat beside, as n8n's "Add node to chat"), the menu */
    const nodeButton = (id: string, action: string, x: number, y: number) => {
        const target = node(id);
        if (!target || !doc.value) return;
        if (action === 'delete') doc.change(removeNodes(graph, doc.value!, [id]));
        else if (action === 'toggle') { const edit = toggleOff(target); if (edit) doc.change(edit); }
        else if (action === 'run') { if (runs.shown && target.type === 'step') void runs.start({ run: runs.shown, step: target.data.stepId }); else void run(); }
        else if (action === 'ask' && doc.text !== null && (target.type === 'step' || target.type === 'trigger'))
            ask({ name: `${flowName} · ${target.data.title}`, text: askContext(doc.text, flowName, target, lineRange(doc.text, target.data.path)) });
        else if (action === 'menu') { setSelected(id); setMenu({ ids: [id], x, y }); }
    };

    /** The bar over two or more selected cards, as n8n's selection toolbar: group (named), move or copy into a new
     * automation (named), delete, ask the chat about all of them */
    const selectionButton = (ids: string[], action: SelectionButton) => {
        if (!doc.value) return;
        if (action === 'delete') doc.change(removeNodes(graph, doc.value!, ids));
        else if (action === 'group' || action === 'extract') setNaming({ ids, as: action });
        else if (action === 'ask' && doc.text !== null) {
            const picked = ids.map(id => node(id)).filter((item): item is GraphNode => item?.type === 'step' || item?.type === 'trigger');
            ask({ name: `${flowName} · ${picked.length} nodes`,
                text: askContextAll(doc.text, flowName, picked.map(item => ({ node: item, lines: item.type === 'step' || item.type === 'trigger' ? lineRange(doc.text!, item.data.path) : null }))) });
        }
    };
    /** A group's title bar: ungroup, move its cards out, ask the chat, close or open it, change its name and icon */
    const groupButton = (index: number, action: string) => {
        const group = groups[index];
        if (!group || !doc.value) return;
        if (action === 'ungroup') doc.change(removeGroup(doc.value, index));
        else if (action === 'collapse') doc.change(changeGroup(doc.value, index, { collapsed: !group.collapsed }));
        else if (action === 'edit') setEditingGroup(index);
        else if (action === 'extract' || action === 'ask') selectionButton(group.nodes, action);
    };
    /** The picked steps saved as a new automation; moving takes them out of this one only once that save worked */
    const extract = async (ids: string[], name: string, moveOut: boolean) => {
        const text = doc.value && extractedFlow(graph, doc.value, ids, name);
        if (!text) { toast.error('Pick at least one step to make a new automation'); return; }
        setNaming(null);
        try {
            const made = await sendAsking(yes => api.save({ text, format: 'yaml', overwrite: false, ...agreed(yes) }), asked =>
                window.confirm([`${name} may do this:`, describePermissions(asked.missing), ...placeLines(asked.places), 'Confirm and save?'].join('\n')));
            if (moveOut) doc.change(removeNodes(graph, doc.value!, ids));
            onCreated?.(made);
            toast.success(`${made.name} made with ${ids.length} nodes`);
        } catch (reason) { toast.error(errorMessage(reason)); }
    };

    /** What the nodes panel says while a pick has a place: after the node a let-go line came from, or at the + */
    const from = node(insertTarget?.after ?? null);
    const slotStep = node(insertTarget?.slot?.step ?? null), slotName = slotStep?.type === 'step' ? SLOTS[slotStep.data.kind]?.find(item => item.id === insertTarget?.slot?.id)?.label : undefined;
    /** Only what fits the place asked for: an input's own things; on a line no triggers, which start a run and take no line */
    const only = insertTarget ? insertTarget.slot?.id ?? 'step' : null;
    const slotData = useMemo(() => insertTarget?.slot?.id === 'data' && slotStep?.type === 'step' ? dataChoices(expressionHints(doc.value, undefined, slotStep.data.path)) : undefined, [insertTarget, slotStep, doc.value]);
    const inserting = !insertTarget ? null : slotStep?.type === 'step' && slotName ? `${slotName} for ${slotStep.data.title}` : from ? `Adding after ${from.type === 'step' || from.type === 'trigger' ? from.data.title : 'the start'}` : insertTarget.list[0] === 'ui' ? 'Goes where you right-clicked, not connected' : insertTarget.pin ? 'Goes where you right-clicked' : 'Goes where you pressed +';

    const inspected = opened === 'flow' ? 'flow' : node(opened);
    const titles = useMemo(() => Object.fromEntries(graph.nodes.flatMap(item => item.type === 'step' || item.type === 'trigger' ? [[item.id, item.data.title]] : [])), [graph]);
    const clearRun = useCallback(() => runs.setShown(null), [runs.setShown]); // eslint-disable-line react-hooks/exhaustive-deps
    const openStep = useCallback((id: string) => { setSelected(id); setOpened(id); }, []);
    /** Runs again from this step, reusing the run's outputs before it (Engine `automations.rerun_from`) */
    const rerunFrom = useCallback((id: string) => { const run = runs.shown; if (run) void runs.start({ run, step: id }); }, [runs.shown, runs.start]); // eslint-disable-line react-hooks/exhaustive-deps
    const pinLatest = useRef(togglePin);
    pinLatest.current = togglePin;
    const pinFromLogs = useCallback((id: string, output: unknown) => pinLatest.current(id, output), []);
    const records = inspected && inspected !== 'flow' && inspected.type === 'step' ? runs.detail?.steps.filter(step => step.id === inspected.id) ?? [] : [];

    // The pickers in the step panels read this home (`useEditorHome`), never the one chosen later
    return <EditorHome.Provider value={home}><div className="flex flex-col h-full min-h-0 bg-[var(--bg-primary)]">
        <StudioToolbar place={placeName && <PlaceLabel name={placeName} personal={home === null} />} doc={doc} runs={runs} problems={doc.problems} yamlView={yamlView}
            paletteOpen={paletteOpen} onBack={() => { if (!doc.dirty || window.confirm('Leave this automation and discard unsaved changes?')) onClose(); }} onPalette={docked ? undefined : () => { setPaletteOpen(open => !open); setInsertTarget(null); }}
            onTidy={() => doc.value && doc.change(tidy(doc.value))} onYaml={() => setYamlView(on => !on)}
            onRun={() => void run()} onSave={() => void save()} onFlowSettings={() => setOpened('flow')}
            onTurn={on => void doc.turn(on).then(result => { if (result) onSaved(result); })}
            running={runningRef.current}
            onProblem={problem => { const id = Object.entries(problems).find(([, list]) => list.includes(problem))?.[0]; setSelected(id ?? null); setOpened(id ?? 'flow'); setYamlView(false); }} />
        <div className="relative flex-1 min-h-0">
            {doc.error && <p role="alert" className="p-xl text-base text-[var(--status-error)]">{doc.error}</p>}
            {!doc.error && doc.text === null && <p role="status" className="p-xl text-base text-[var(--text-secondary)]">Reading the flow…</p>}
            {doc.text !== null && (yamlView || doc.parseError) && <div className="absolute inset-0 flex flex-col">
                {doc.parseError && <p role="alert" className="px-lg py-sm text-sm text-[var(--status-error)] border-b border-[var(--border-color)]">The file does not read as YAML: {doc.parseError}</p>}
                <CodeEditor value={doc.text} onChange={value => doc.replace(value, 'yaml')} language={doc.format} height="100%" showToolbar={false}
                    filePath={doc.summary?.path} fileName={doc.summary?.path?.split(/[\\/]/).pop()} />
            </div>}
            {doc.text !== null && !yamlView && !doc.parseError && <>
                {review && <ReviewBanner review={review} onKeep={() => setReview(null)}
                    onUndo={() => { doc.replace(review.before, 'chat-undo'); setReview(null); }} />}
                <FlowCanvas graph={graph} pinned={pinned} selected={selected} alsoSelected={pastedIds} statuses={statuses} problems={problems}
                    insertTarget={insertTarget} review={review?.marks ?? {}}
                    onInsert={at => { setInsertTarget(at); if (!docked) setPaletteOpen(true); }}
                    onRemoveEdge={(edge, drawn = {}) => {
                        const edit = doc.value && removeEdge(graph, edge, doc.value);
                        if (!edit) { toast.info(lineProblem(graph, edge)); return; }
                        let apart: string[] = [];
                        const also = removalNote(graph, edge, doc.value!);
                        doc.change(followReads(stayPut(graph, drawn, edit, titles => { apart = titles; })));
                        // The step the line led to is seen to be apart; steps and lines that go with it are said
                        const lines = graph.edges.filter(item => item.target === edge.target && item.kind !== 'loop').length;
                        const said = [also, apart.length > 1 || (apart.length && lines > 1) ? apartNote(apart) : ''].filter(Boolean);
                        if (said.length) toast.info(said.join('. '), { duration: 7000 });
                    }}
                    onRelink={(edge, targetId, drawn) => {
                        if (!doc.value) return;
                        const said: string[] = [];
                        doc.change(followReads(stayPut(graph, drawn, relink(graph, edge, doc.value, targetId, note => said.push(note)), titles => { if (titles.length) said.unshift(apartNote(titles)); })));
                        if (said.length) toast.info(said.join('. '), { duration: 7000 });
                    }}
                    onHint={text => toast.info(text)}
                    onSlot={(id, slot) => { const step = node(id); if (step?.type !== 'step') return;
                        // A model is chosen with the App's model picker in the step's window, not from the nodes panel
                        if (slot === 'model') { setSelected(id); setOpened(id); return; }
                        setInsertTarget({ list: [...step.data.path, slot], index: 0, slot: { step: id, id: slot } }); if (!docked) setPaletteOpen(true); if (docked && collapsed) useLayoutStore.getState().setSidebarCollapsed(false); }}
                    onSlotClear={(id, slot, index) => { const step = node(id); if (doc.value && step?.type === 'step') doc.change(clearSlot(doc.value, step.data.path, slot, index)); }}
                    onSelect={id => { setSelected(id); if (!id) setInsertTarget(null); }}
                    onLinkOut={(source, handle, pin) => {
                        const at = doc.value && placeAfter(graph, doc.value, source, handle, pin);
                        if (at) { setInsertTarget(at); if (!docked) setPaletteOpen(true); }
                    }}
                    onMoved={moves => {
                        const flow = doc.value, cards = moves.filter(move => !move.id.startsWith(NOTE_PREFIX));
                        const moved = Object.fromEntries(moves.filter(move => move.id.startsWith(NOTE_PREFIX)).map(move => [move.id.slice(NOTE_PREFIX.length), move.position]));
                        if (flow && moves.length) doc.change(file => { cards.forEach(({ id, position }) => setValue(['ui', 'cluaiz', 'positions', id], position)(file));
                            if (Object.keys(moved).length) changeNotes(flow, moved)(file); });
                    }}
                    notes={notes} editNote={editNote} onAddNote={newNote} onNote={noteChange}
                    canConnect={(source, targetId, handle) => Boolean(doc.value) && canConnect(graph, doc.value!, source, targetId, handle)}
                    onConnect={(source, targetId, handle) => {
                        // A line that cannot be drawn says why: a drag that does nothing looks like a fault
                        const said: string[] = [], made = doc.value && link(graph, doc.value, source, targetId, handle, note => said.push(note));
                        if (!made) return;
                        if (made.problem !== undefined) { toast.info(made.problem); return; }
                        doc.change(followReads(made.edit));
                        if (made.note) said.unshift(made.note);
                        if (said.length) toast.info(said.join('. '), { duration: 7000 });
                    }}
                    onRemove={removeAll}
                    onRename={setRenaming} onOpen={id => { setSelected(id); setOpened(id); }}
                    onCopy={ids => doc.value ? copyText(graph, doc.value, ids) : null}
                    onPaste={text => paste(text)}
                    onDuplicate={ids => { const text = doc.value && copyText(graph, doc.value, ids); if (text) paste(text, placeAfterAll(graph, ids)); }}
                    onContextMenu={next => { if (next.ids.length === 1) setSelected(next.ids[0]); setMenu(next); }} controls={controls}
                    onNodeButton={nodeButton} canRun={Boolean(runs.shown)} pinnedOutputs={pinnedOutputs}
                    groups={groups} onGroupButton={groupButton}
                    onSelectionButton={selectionButton} onRegroup={changes => doc.value && doc.change(regroup(doc.value, changes))}
                    canJoin={(source, handle) => Boolean(doc.value && placeAfter(graph, doc.value, source, handle, { x: 0, y: 0 }))}
                    onDropItem={(raw, target, pin) => {
                        let item: PaletteItem;
                        try { item = JSON.parse(raw) as PaletteItem; } catch { return; }
                        if (!doc.value) return;
                        // On a card with inputs of its own: into the input it fits; else as if the card were not there
                        const card = 'card' in target ? node(target.card) : undefined, what = asInput(item);
                        const slot = card?.type === 'step' && what ? SLOTS[card.data.kind]?.find(input => takes(input.id, what)) : undefined;
                        if (card?.type === 'step' && slot) {
                            const before = slot.many ? undefined : card.data.slots.find(input => input.id === slot.id)?.items[0];
                            const put = putInput(card.id, slot.id, item), now = what?.type === 'tool' ? what.ref : '';
                            if (!put || before?.detail === now) toast.info('It is in this input already');
                            else if (before) toast.info(`${slot.label} is ${now} now, it was ${before.detail}. Ctrl+Z takes it back`);
                            setSelected(card.id);
                            return;
                        }
                        if ('card' in target) target = target.else;
                        if ('card' in target) return;
                        // On a line: that place; near an output: after it; else apart, unconnected, as n8n adds a dropped node
                        const place = 'at' in target ? target.at : 'source' in target ? placeAfter(graph, doc.value, target.source, target.handle, pin ?? { x: 0, y: 0 }) : null;
                        pick(item, place ?? looseAt(doc.value), pin);
                    }} />
                {paletteOpen && !docked && <NodePalette nodes={catalog?.nodes.nodes ?? []} flows={projectFlows} current={flowName} descriptions={descriptions} schema={catalog?.schema ?? null} inserting={inserting} only={only} data={slotData}
                    onPick={pick} onClose={() => { setPaletteOpen(false); setInsertTarget(null); }} />}
                {catalogError && <p className="absolute left-3 bottom-14 z-sticky text-xs text-[var(--status-error)]">{catalogError}</p>}
                {inspected && catalog && <NodeDialog key={opened ?? ''} doc={doc} node={inspected} schema={catalog.schema} nodes={catalog.nodes.nodes} flows={projectFlows} current={flowName}
                    problems={problems[opened ?? ''] ?? []} records={records} runSteps={runs.detail?.steps} runTrigger={runs.detail?.trigger}
                    pinned={inspected !== 'flow' && Boolean(pinnedOutputs[inspected.id])} onPin={inspected !== 'flow' && inspected.type === 'step' ? () => togglePin(inspected.id) : undefined}
                    onRunUpTo={inspected !== 'flow' && inspected.type === 'step' ? () => void runUpTo(inspected) : undefined} onClose={() => setOpened(null)} />}
            </>}
        </div>
        {!yamlView && doc.text !== null && <RunLogs detail={runs.detail} runs={runs.runs} shownRun={runs.shown} statuses={statuses} titles={titles} picked={selected}
            open={logsOpen} onOpen={setLogsOpen} onPick={setSelected} onShowRun={runs.setShown} onClear={clearRun} onOpenStep={openStep} onRerun={rerunFrom} pinned={pinnedOutputs} onPin={pinFromLogs}
            onMoreRuns={runs.more} />}
        {[sidebar, flyout].map((slot, index) => slot && createPortal(<div className="flex h-full min-h-0 w-full flex-col">
            <div className={pane === 'nodes' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
                <NodePalette docked nodes={catalog?.nodes.nodes ?? []} flows={projectFlows} current={flowName} descriptions={descriptions} schema={catalog?.schema ?? null}
                    inserting={inserting} only={only} data={slotData} onPick={stablePick} onClose={insertTarget ? closeInsert : undefined} />
            </div>
            {/* One chat window only: in the sidebar, or in its flyout while the sidebar is folded */}
            {chatSeen && (index === 0) === !collapsed && <div className={pane === 'chat' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
                <FlowChats projectId={home ?? undefined} rootOf={rootOf} automation={doc.summary?.name ?? undefined} runs={runs.runs} context={askCard} onContextTaken={takeCard} />
            </div>}
        </div>, slot, `side-${index}`))}
        {renamed && doc.value && <RenameDialog name={renamed.type === 'step' ? renamed.data.stepId : renamed.type === 'trigger' ? String(valueAt(doc.value, [...renamed.data.path, 'id']) ?? renamed.data.kind) : ''}
            problem={to => renameProblem(renamed, doc.value!, to)} onClose={() => setRenaming(null)}
            onRename={to => { const edit = rename(renamed, doc.value!, to); setRenaming(null); if (!edit) return; doc.change(edit); if (renamed.type === 'step') setSelected(to); }} />}
        {naming?.as === 'group' && doc.value && <GroupDialog name={`Group ${groups.length + 1}`} title="Group nodes" action="Group"
            note={`The ${naming.ids.length} nodes get a box with this icon and name. The automation runs the same.`}
            problem={to => groupProblem(doc.value, to)} onClose={() => setNaming(null)}
            onDone={(to, icon, about) => { doc.change(addGroup(doc.value!, to, naming.ids, icon, about)); setNaming(null); controls.current?.clear(); }} />}
        {editingGroup !== null && groups[editingGroup] && doc.value && <GroupDialog name={groups[editingGroup].name} description={groups[editingGroup].description} icon={groups[editingGroup].icon}
            title="Change the group" action="Save" note="The group's cards stay as they are."
            problem={to => groupProblem(doc.value, to, editingGroup)} onClose={() => setEditingGroup(null)}
            onDone={(to, icon, about) => { doc.change(changeGroup(doc.value!, editingGroup, { name: to, icon, description: about })); setEditingGroup(null); }} />}
        {naming?.as === 'extract' && doc.value && <RenameDialog name={`${flowName}-part`} title="Move to a new automation"
            note={`A new automation with these ${naming.ids.length} nodes shows up in the list. Move takes them out of this one; Copy keeps them here too.`}
            problem={flowNameProblem} onClose={() => setNaming(null)} onRename={() => {}}
            choices={[{ label: 'Copy into it', onPick: to => void extract(naming.ids, to, false) }, { label: 'Move into it', onPick: to => void extract(naming.ids, to, true) }]} />}
        {menu && <ActionListMenu isOpen x={menu.x} y={menu.y} showClose={false} showIcons={false} width={300}
            actions={menuActions(menu.ids)} onAction={onMenu} onClose={() => setMenu(null)} />}
        <Dialog open={Boolean(doc.confirming)} size="sm"
            title="Confirm what this automation may do"
            description={doc.confirming ? <PermissionsText asked={doc.confirming} /> : ''}
            onClose={doc.cancelConfirm}
            actions={[
                { label: 'Cancel', onClick: doc.cancelConfirm },
                { label: doc.confirmLabel, onClick: doc.confirm },
            ]} />
        <Dialog open={Boolean(runs.confirming)} size="sm"
            title="Confirm what this run may do"
            description={runs.confirming ? <PermissionsText asked={runs.confirming} /> : ''}
            onClose={runs.cancelConfirm}
            actions={[
                { label: 'Cancel', onClick: runs.cancelConfirm },
                { label: 'Confirm and run', onClick: runs.confirm },
            ]} />
    </div></EditorHome.Provider>;
}
