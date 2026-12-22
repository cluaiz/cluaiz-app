import { memo, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MutableRefObject, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { Braces, ChevronsDownUp, ChevronsUpDown, FolderOpen, Lucide, Search, X } from '@cluaiz/ui/icon';
import { AccordionGroup, AccordionItem } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { Tooltip } from '@cluaiz/ui/feedback';
import { IconButton } from '@cluaiz/ui/button';
import { Tabs } from '@cluaiz/ui/navigation';
import { stringify } from 'yaml';
import type { FlowNodeRef, FlowSummary, JsonSchema } from '../../../api/engine/automation';
import { STEP_KINDS, TRIGGER_KINDS, type KindView } from '../model/kinds';
import { automationPreset, DATA_PRESETS, SOURCE_PRESETS, type Preset } from '../model/presets';
import { installed, toolTitle, WEB_PRESETS } from '../model/webNodes';
import { webViewOf } from '../model/webViews';
import { useInstalledTools } from './useInstalledTools';
import { DRAG_TYPE } from '../canvas/FlowCanvas';
import { NodePreview } from '../canvas/FlowNodes';
import { kindSchema, resolveRef } from './useFlowCatalog';
import { ANSWER_SHAPES, type SlotId } from '../model/slots';

/** What the palette hands over: a trigger, a step kind, an installed tool or Engine method, or a preset (another
 * automation to run, a file or folder to read, a list to filter). A model is not a node: an ask or agent step picks it in
 * its settings with the App's model picker (local and cloud), as the chat does */
export type PaletteItem = { type: 'trigger'; kind: string } | { type: 'step'; kind: string } | { type: 'node'; node: FlowNodeRef }
    | { type: 'preset'; preset: Preset }
    // Only for an input of a step (`model/slots.ts`): a value it reads, the shape of its answer
    | { type: 'data'; name: string; ref: string } | { type: 'answer'; title: string; schema: Record<string, unknown> };
/** What the panel offers: everything; only what goes on a line (`step`); or only what goes into one input of a step */
export type PaletteFilter = 'step' | SlotId | null;

interface Entry { key: string; title: string; description: string; icon: ReactNode; item: PaletteItem; marks?: string[];
    /** Shown in place of the description: why the node cannot run here (its tool is not installed) */
    note?: string }
interface Folder { id: string; title: string; icon: ReactNode; entries: Entry[]; empty?: string }
interface Group { id: string; title: string; icon: ReactNode; entries: Entry[]; folders: Folder[]; empty?: string }

/** Step kinds by group, as n8n's nodes panel groups its nodes (AI, Flow, Data transformation, Human in the loop) */
const KINDS = { ai: ['ask', 'agent'], flow: ['if', 'switch', 'each', 'parallel', 'repeat', 'wait', 'run', 'emit', 'return', 'fail'], data: ['set', 'code'], human: ['approve'] };
const CLOSED_KEY = 'cluaiz_flow_nodes_closed', DETAILS_KEY = 'cluaiz_flow_nodes_details';
/** The filter tabs over the groups: All, or one group */
type Category = 'all' | 'triggers' | 'ai' | 'web' | 'tools' | 'sources' | 'automations' | 'flow' | 'data' | 'human' | 'engine';
const TABS: { id: Category; label: string }[] = [{ id: 'all', label: 'All' }, { id: 'triggers', label: 'Triggers' }, { id: 'ai', label: 'AI' }, { id: 'web', label: 'Web' }, { id: 'tools', label: 'Tools' },
    { id: 'sources', label: 'Files' }, { id: 'automations', label: 'Automations' }, { id: 'flow', label: 'Flow' }, { id: 'data', label: 'Data' }, { id: 'human', label: 'Human' }, { id: 'engine', label: 'Engine' }];
/** How long the pointer rests on a row before its details are drawn: moving down the list draws nothing in between */
const HOVER_MS = 90;
const icon = (Icon: React.ComponentType<{ className?: string }>, tint: string, size = 'w-4 h-4') => <Icon className={`${size} shrink-0 ${tint}`} />;

const kindEntry = (type: 'trigger' | 'step', kind: string, view: KindView, description = ''): Entry =>
    ({ key: `${type}:${kind}`, title: view.label, description, icon: icon(view.icon, view.tint, 'w-3.5 h-3.5'), item: { type, kind } });

const nodeEntry = (node: FlowNodeRef): Entry => {
    const view = STEP_KINDS[node.step];
    const marks = [node.sends && 'sends out', node.destructive && 'changes or deletes', node.needs_approval && 'asks first', node.scope && `scope ${node.scope}`].filter((mark): mark is string => Boolean(mark));
    return { key: `node:${node.ref}`, title: node.title || node.ref, description: node.description || node.ref, icon: icon(view.icon, view.tint, 'w-3.5 h-3.5'), item: { type: 'node', node }, marks };
};

const presetEntry = (preset: Preset): Entry => {
    const view = (preset.steps.length === 1 && webViewOf(preset.steps[0])) || STEP_KINDS[preset.kind];
    return { key: preset.key, title: preset.title, description: preset.description, icon: icon(view.icon, view.tint, 'w-3.5 h-3.5'), item: { type: 'preset', preset } };
};

/** The step an item adds, as the file will hold it (its id is given when it is added) */
export function stepOf(item: PaletteItem): Record<string, unknown> {
    if (item.type === 'trigger') return structuredClone(TRIGGER_KINDS[item.kind].template);
    if (item.type === 'step') return structuredClone(STEP_KINDS[item.kind].template);
    if (item.type === 'preset') return { ...item.preset.steps[0] };
    if (item.type === 'data') return { with: { [item.name]: `\${{ ${item.ref} }}` } };
    if (item.type === 'answer') return { output_schema: item.schema };
    return { [item.node.step]: item.node.ref, with: {} };
}

/** The fields an item's step takes, from the file's JSON Schema (a tool: its own input schema) */
function fieldsOf(item: PaletteItem, schema: JsonSchema | null): { name: string; description: string; required: boolean }[] {
    const object = (value: unknown): value is JsonSchema => value !== null && typeof value === 'object' && !Array.isArray(value);
    const read = (part: JsonSchema | null | undefined) => {
        const props = part && object(part.properties) ? part.properties : {};
        const required = new Set(Array.isArray(part?.required) ? part.required as string[] : []);
        return Object.entries(props).map(([name, value]) => {
            const field = object(value) && schema ? resolveRef(schema, value) : {};
            return { name, description: typeof field.description === 'string' ? field.description : '', required: required.has(name) };
        });
    };
    if (item.type === 'node') return read(item.node.input_schema ?? null);
    if (!schema || item.type === 'data' || item.type === 'answer') return [];
    // The kind's own fields first (ask, model, system…), then those every step shares (id, name, when…)
    const shared = new Set(['id', 'name', 'when', 'needs', 'with', 'output', 'retry', 'timeout', 'on_error', 'approve_before', 'secret_output', 'description']);
    const kind = item.type === 'preset' ? item.preset.kind : item.kind;
    return read(kindSchema(schema, item.type === 'trigger' ? 'trigger' : 'step', kind)).sort((a, b) => Number(shared.has(a.name)) - Number(shared.has(b.name)) || Number(b.name === kind) - Number(a.name === kind));
}

/**
 * Every trigger, step kind, connector, skill, plugin and Engine method, in folding groups as the API Explorer's
 * list (`AccordionGroup`): search across all of them (Enter adds the first), fold or open every group at once, and
 * see what the hovered one adds (its step as written, its fields) before adding it.
 * Click to add, or drag onto the canvas. Docked, it fills the App sidebar while an automation is open; else it floats.
 */
export const NodePalette = memo(function NodePalette({ nodes, flows, current, descriptions, schema, inserting, only = null, data, docked = false, onPick, onClose }: {
    nodes: FlowNodeRef[]; flows: FlowSummary[] | null; current?: string; descriptions: Record<string, string>; schema: JsonSchema | null; inserting: string | null; only?: PaletteFilter; docked?: boolean;
    /** What the Data input of the step can take, when that input is being filled */
    data?: { name: string; ref: string; detail: string }[];
    onPick: (item: PaletteItem) => void; onClose?: () => void;
}) {
    const [query, setQuery] = useState('');
    const { tools } = useInstalledTools();
    const [closed, setClosed] = useState<Set<string>>(() => { try { return new Set(JSON.parse(localStorage.getItem(CLOSED_KEY) ?? '[]') as string[]); } catch { return new Set(); } });
    const [category, setCategory] = useState<Category>('all');
    /** The details panel draws the hovered row itself (its own state), so a hover does not draw the whole list again */
    const show = useRef<((entry: Entry) => void) | null>(null);
    const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const hover = (entry: Entry) => { clearTimeout(hoverTimer.current); hoverTimer.current = setTimeout(() => show.current?.(entry), HOVER_MS); };
    useEffect(() => () => clearTimeout(hoverTimer.current), []);
    const [dragged, setDragged] = useState<Entry | null>(null);
    const preview = useRef<HTMLDivElement>(null);
    const search = useRef<HTMLInputElement>(null);
    useEffect(() => { if (inserting) search.current?.focus(); }, [inserting]);
    useEffect(() => { localStorage.setItem(CLOSED_KEY, JSON.stringify([...closed])); }, [closed]);

    const groups = useMemo((): Group[] => {
        const step = (kinds: string[]) => kinds.map(kind => kindEntry('step', kind, STEP_KINDS[kind], descriptions[`step:${kind}`]));
        const bySource = (source: string) => nodes.filter(node => node.source === source);
        /** MCP and plugin tools under their server or plugin (`mcp:<server>/<tool>`) */
        const byOwner = (source: string, label: string, Icon: typeof Lucide.Plug) => {
            const owners = new Map<string, FlowNodeRef[]>();
            for (const node of bySource(source)) { const owner = node.ref.slice(source.length + 1).split('/')[0]; owners.set(owner, [...owners.get(owner) ?? [], node]); }
            return [...owners].map(([owner, list]): Folder => ({ id: `${source}:${owner}`, title: `${owner} · ${label}`, icon: icon(Icon, 'text-sky-400', 'w-3.5 h-3.5'), entries: list.map(nodeEntry) }));
        };
        const methods = new Map<string, FlowNodeRef[]>();
        for (const node of nodes.filter(item => item.step === 'call')) { const space = node.ref.split('.')[0]; methods.set(space, [...methods.get(space) ?? [], node]); }
        const mcp = byOwner('mcp', 'connector', Lucide.Plug), plugins = byOwner('plugin', 'plugin', Lucide.Box);
        const skills = bySource('skill').map(nodeEntry);
        // Every other automation of the project, as a run step (an automation running itself would never end)
        const others = (flows ?? []).filter(flow => flow.name !== current).map(flow => presetEntry(automationPreset(flow.name, flow.description)));
        // An input of a step takes only its own kind of thing, as n8n's creator opened from an agent's input (`ai_tool`, `ai_languageModel`)
        const single = (id: string, title: string, Icon: typeof Lucide.Plug, tint: string, entries: Entry[], empty: string): Group[] => [{ id, title, icon: icon(Icon, tint), entries, folders: [], empty }];
        if (only === 'data') return single('data', 'What this step can read', Lucide.Table, 'text-teal-400', (data ?? []).map(item => ({ key: `data:${item.ref}`, title: item.name, description: item.detail,
            icon: icon(Lucide.Table, 'text-teal-400', 'w-3.5 h-3.5'), item: { type: 'data', name: item.name, ref: item.ref } })), 'No step runs before this one yet. Draw a line into it first.');
        if (only === 'answer') return single('answer', 'Answer shapes', Braces, 'text-cyan-400', ANSWER_SHAPES.map(item => ({ key: `answer:${item.title}`, title: item.title, description: item.detail,
            icon: icon(Braces, 'text-cyan-400', 'w-3.5 h-3.5'), item: { type: 'answer', title: item.title, schema: item.schema } })), '');
        const all: Group[] = [
            { id: 'triggers', title: 'Triggers', icon: icon(Lucide.Zap, 'text-amber-400'), entries: Object.entries(TRIGGER_KINDS).map(([kind, view]) => kindEntry('trigger', kind, view, descriptions[`trigger:${kind}`])), folders: [] },
            { id: 'ai', title: 'AI', icon: icon(Lucide.Sparkles, 'text-purple-400'), entries: step(KINDS.ai), folders: [] },
            // Web and data: each a tool step on a registry tool; without the tool it still shows, says what to install, and cannot run
            { id: 'web', title: 'Web and data', icon: icon(Lucide.Globe, 'text-sky-400'), folders: [], entries: WEB_PRESETS.map(preset => {
                const tool = String(preset.steps[0].tool);
                return { ...presetEntry(preset), ...(!installed(tool, tools) && { note: `Install ${toolTitle(tool)} in Toolkit`, marks: ['not installed'] }) };
            }) },
            { id: 'tools', title: 'Tools, connectors and skills', icon: icon(Lucide.Plug, 'text-sky-400'), entries: [], folders: [
                ...(mcp.length ? mcp : [{ id: 'mcp', title: 'Connectors (MCP)', icon: icon(Lucide.Plug, 'text-sky-400', 'w-3.5 h-3.5'), entries: [], empty: 'No MCP connector is installed. Add one in Tools.' }]),
                { id: 'skills', title: 'Skills', icon: icon(Lucide.Sparkles, 'text-sky-400', 'w-3.5 h-3.5'), entries: skills, empty: 'No skill is turned on. Add one in Tools.' },
                ...(plugins.length ? plugins : [{ id: 'plugins', title: 'Plugins', icon: icon(Lucide.Box, 'text-sky-400', 'w-3.5 h-3.5'), entries: [], empty: 'No plugin is installed. Add one in Tools.' }]),
            ] },
            { id: 'sources', title: 'Files and projects', icon: icon(FolderOpen, 'text-amber-400'), entries: SOURCE_PRESETS.map(presetEntry), folders: [] },
            { id: 'automations', title: 'Automations', icon: icon(Lucide.Workflow, 'text-pink-400'), entries: others, folders: [],
                empty: flows === null ? 'Reading the automations…' : 'No other automation in this project yet. Save one, and it can be run from here.' },
            { id: 'flow', title: 'Flow', icon: icon(Lucide.Workflow, 'text-orange-400'), entries: step(KINDS.flow), folders: [] },
            { id: 'data', title: 'Data', icon: icon(Lucide.Table, 'text-teal-400'), entries: [...step(KINDS.data), ...DATA_PRESETS.map(presetEntry)], folders: [] },
            { id: 'human', title: 'Human', icon: icon(Lucide.ShieldCheck, 'text-sky-400'), entries: step(KINDS.human), folders: [] },
            { id: 'engine', title: 'Engine', icon: icon(Lucide.Terminal, 'text-[var(--text-secondary)]'), entries: [],
                folders: [...methods].map(([space, list]) => ({ id: `engine:${space}`, title: space, icon: icon(Lucide.Terminal, 'text-[var(--text-muted)]', 'w-3.5 h-3.5'), entries: list.map(nodeEntry) })) },
        ];
        return only === 'tools' || only === 'notify' ? all.filter(group => group.id === 'tools') : only === 'step' ? all.filter(group => group.id !== 'triggers') : all;
    }, [nodes, flows, current, descriptions, only, data, tools]);
    const oneInput = only !== null && only !== 'step';
    // The tab chosen for the whole list can hold nothing of what fits here
    useEffect(() => { if (only) setCategory('all'); }, [only]);

    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const hits = (entry: Entry) => words.every(word => `${entry.title} ${entry.description} ${entry.key}`.toLowerCase().includes(word));
    const visible = useMemo(() => groups.filter(group => category === 'all' || group.id === category).map(group => ({ ...group, entries: group.entries.filter(hits),
        folders: group.folders.map(folder => ({ ...folder, entries: folder.entries.filter(hits) })).filter(folder => !words.length || folder.entries.length) }))
        .filter(group => !words.length || group.entries.length || group.folders.length), [groups, query, category]); // eslint-disable-line react-hooks/exhaustive-deps
    const count = (group: Group) => group.entries.length + group.folders.reduce((sum, folder) => sum + folder.entries.length, 0);
    const first = visible.flatMap(group => [...group.entries, ...group.folders.flatMap(folder => folder.entries)])[0];
    // While searching every group with a match is open
    const isOpen = (id: string) => oneInput || words.length > 0 || !closed.has(id);
    const flip = (id: string) => setClosed(now => { const next = new Set(now); if (next.has(id)) next.delete(id); else next.add(id); return next; });
    const allIds = groups.flatMap(group => [group.id, ...group.folders.map(folder => folder.id)]);
    const allClosed = groups.every(group => closed.has(group.id));
    const pick = (entry: Entry) => { onPick(entry.item); if (inserting) setQuery(''); };

    const row = (entry: Entry) => <AccordionItem key={entry.key} selected={false} title={entry.description} onClick={() => pick(entry)}>
        <span draggable className="flex items-center gap-sm min-w-0 w-full" onMouseEnter={() => hover(entry)} onFocus={() => show.current?.(entry)}
            onDragEnd={() => setDragged(null)}
            onDragStart={event => {
                event.dataTransfer.setData(DRAG_TYPE, JSON.stringify(entry.item)); event.dataTransfer.effectAllowed = 'copy';
                flushSync(() => setDragged(entry));
                const card = preview.current?.firstElementChild as HTMLElement | null;
                if (card) event.dataTransfer.setDragImage(card, card.offsetWidth / 2, card.offsetHeight / 2);
            }}>
            {entry.icon}
            <span className="min-w-0 flex-1">
                <span className="block truncate text-[var(--text-primary)]">{entry.title}</span>
                {entry.note ? <span className="block truncate text-2xs text-[var(--status-warning)]">{entry.note}</span>
                    : entry.description && entry.description !== entry.title && <span className="block truncate text-2xs text-[var(--text-muted)]">{entry.description}</span>}
            </span>
        </span>
    </AccordionItem>;

    return <aside aria-label="Nodes" className={docked ? 'flex h-full min-h-0 w-full flex-col'
        : 'absolute left-3 top-3 bottom-3 z-20 w-80 flex flex-col rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]/95 backdrop-blur-md shadow-[var(--shadow-overlay)] overflow-hidden'}
>
        <div className="flex items-center justify-between gap-sm px-md pt-md pb-sm">
            <div className="min-w-0">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">Nodes
                    <span className="rounded-[var(--radius-full)] bg-[var(--text-primary)]/[0.06] px-1.5 font-mono text-2xs text-[var(--text-secondary)]">{groups.reduce((sum, group) => sum + count(group), 0)}</span></h3>
                <p className="truncate text-2xs text-[var(--text-muted)]">{inserting ?? 'Click to add, or drag onto the canvas'}</p>
            </div>
            <div className="flex items-center gap-0.5">
                <Tooltip title={allClosed ? 'Open every group' : 'Fold every group'}>
                    <button type="button" aria-label={allClosed ? 'Open every group' : 'Fold every group'} onClick={() => setClosed(allClosed ? new Set() : new Set(allIds))}
                        className="flex items-center gap-1 rounded-[var(--radius-md)] border border-[var(--border-color)] px-1.5 py-0.5 text-2xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer">
                        {allClosed ? <ChevronsUpDown className="w-3 h-3" /> : <ChevronsDownUp className="w-3 h-3" />}{allClosed ? 'Open' : 'Compact'}</button>
                </Tooltip>
                {onClose && <button type="button" onClick={onClose} title="Close" aria-label="Close" className="shrink-0 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"><X className="w-4 h-4" /></button>}
            </div>
        </div>
        <div className="px-md pb-sm">
            <Input ref={search} sizeVariant="sm" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search nodes and tools…" aria-label="Search nodes"
                onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => { if (event.key === 'Enter' && first) { event.preventDefault(); pick(first); } }}
                leftIcon={<Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />} wrapperClassName="w-full" />
        </div>
        {!oneInput && <Tabs<Category> variant="underline" size="sm" aria-label="Node category" value={category} onChange={setCategory} items={only === 'step' ? TABS.filter(tab => tab.id !== 'triggers') : TABS} className="px-sm" />}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-sm py-sm space-y-1.5">
            {visible.map(group => <section key={group.id} aria-label={group.title}>
                <AccordionGroup icon={group.icon} title={group.title} count={count(group)} open={isOpen(group.id)} onToggle={() => flip(group.id)}>
                    {group.entries.map(row)}
                    {group.folders.map(folder => <AccordionGroup key={folder.id} level="subgroup" icon={folder.icon} title={folder.title} count={folder.entries.length}
                        open={isOpen(folder.id)} onToggle={() => flip(folder.id)}>
                        {folder.entries.length ? folder.entries.map(row) : <p className="px-sm py-1 text-2xs text-[var(--text-muted)]">{folder.empty}</p>}
                    </AccordionGroup>)}
                    {!group.entries.length && !group.folders.length && <p className="px-sm py-1 text-2xs text-[var(--text-muted)]">{group.empty ?? 'Nothing here yet'}</p>}
                </AccordionGroup>
            </section>)}
            {!visible.length && <p className="p-lg text-center text-sm text-[var(--text-muted)]">Nothing matches &ldquo;{query}&rdquo;</p>}
        </div>
        <NodeDetails show={show} schema={schema} />
        {createPortal(<div ref={preview} aria-hidden data-drag-preview className="fixed top-0 -left-[10000px] pointer-events-none">
            {dragged && dragged.item.type !== 'data' && dragged.item.type !== 'answer' && <NodePreview trigger={dragged.item.type === 'trigger'} kind={dragged.item.type === 'node' ? dragged.item.node.step : dragged.item.type === 'preset' ? dragged.item.preset.kind : dragged.item.kind}
                title={dragged.item.type === 'node' || dragged.item.type === 'preset' ? dragged.title : dragged.description || dragged.title}
                detail={dragged.item.type === 'node' ? dragged.item.node.ref : undefined} />}
        </div>, document.body)}
    </aside>;
});

/**
 * Under the list: what the hovered row adds (its step as written, its fields), as n8n
 * shows a node's description in its creator. The chevron on the right folds it to its title bar; folded, it draws
 * nothing on hover. It keeps its own state, so hovering down the list draws only this panel.
 */
const NodeDetails = memo(function NodeDetails({ show, schema }: { show: MutableRefObject<((entry: Entry) => void) | null>; schema: JsonSchema | null }) {
    const [entry, setEntry] = useState<Entry | null>(null);
    const [open, setOpen] = useState(() => localStorage.getItem(DETAILS_KEY) !== 'closed');
    useEffect(() => { show.current = next => { if (open) setEntry(next); }; return () => { show.current = null; }; }, [show, open]);
    useEffect(() => { localStorage.setItem(DETAILS_KEY, open ? 'open' : 'closed'); }, [open]);
    const body = useMemo(() => {
        if (!entry || !open) return null;
        const fields = fieldsOf(entry.item, schema), step = stepOf(entry.item);
        return <div className="max-h-[40vh] overflow-y-auto custom-scrollbar px-md pb-sm space-y-sm">
            <div className="flex items-start gap-sm">
                {entry.icon}
                <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">{entry.title}</p>
                    {entry.description && <p className="text-xs text-[var(--text-secondary)]">{entry.description}</p>}
                    {entry.note && <p className="text-xs text-[var(--status-warning)]">{entry.note}. Until then the step cannot run.</p>}
                    {entry.marks?.length ? <p className="mt-0.5 flex flex-wrap gap-1">{entry.marks.map(mark => <span key={mark} className="rounded bg-[var(--bg-secondary)] px-1 text-2xs text-[var(--status-warning)]">{mark}</span>)}</p> : null}
                </div>
            </div>
            <div>
                <p className="text-2xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">{entry.item.type === 'trigger' ? 'Trigger' : entry.item.type === 'preset' && entry.item.preset.steps.length > 1 ? `${entry.item.preset.steps.length} steps` : 'Step'} it adds</p>
                <pre className="mt-1 whitespace-pre-wrap rounded border border-[var(--border-color)] bg-[var(--bg-secondary)] p-sm font-mono text-xs text-[var(--text-primary)]">{stringify(entry.item.type === 'trigger' ? [step] : entry.item.type === 'preset' ? entry.item.preset.steps : [{ id: '…', ...step }], { lineWidth: 0 })}</pre>
            </div>
            {fields.length > 0 && <div>
                <p className="text-2xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Fields</p>
                <ul className="mt-1 space-y-0.5">{fields.map(field => <li key={field.name} className="text-xs">
                    <span className="font-mono text-[var(--text-primary)]">{field.name}</span>{field.required && <span className="text-[var(--status-error)]"> *</span>}
                    {field.description && <span className="text-[var(--text-muted)]"> — {field.description}</span>}
                </li>)}</ul>
            </div>}
        </div>;
    }, [entry, open, schema]);
    return <div className="shrink-0 border-t border-[var(--border-color)] bg-[var(--bg-primary)]" aria-label="What it adds">
        <div className="flex items-center gap-sm px-md py-1">
            <span className="text-2xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Details</span>
            <span className="min-w-0 flex-1 truncate text-xs text-[var(--text-secondary)]">{open ? entry ? '' : 'Point at a node to see what it adds' : 'Folded'}</span>
            <IconButton size="xs" aria-label={open ? 'Fold the details' : 'Show the details'} aria-expanded={open} onClick={() => setOpen(on => !on)}>
                {open ? <Lucide.ChevronDown /> : <Lucide.ChevronUp />}</IconButton>
        </div>
        {body}
    </div>;
});
