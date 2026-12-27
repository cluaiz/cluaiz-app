import { memo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { Braces, CheckCircle2, CircleSlash, Loader2, Lucide, MessageSquare, PauseCircle, Play, Plus, SkipForward, TriangleAlert, Wrench, XCircle, Zap } from '@cluaiz/ui/icon';
import { IconButton } from '@cluaiz/ui/button';
import { Tooltip } from '@cluaiz/ui/feedback';
import { STEP_KINDS, TRIGGER_KINDS, type KindView } from '../model/kinds';
import { WEB_VIEWS } from '../model/webViews';
import { NODE_SIZE } from '../model/layout';
import type { StepData, TriggerData } from '../model/flowGraph';
import type { InsertAt } from '../model/flowDoc';
import { SLOT, slotPlaces, type SlotId, type SlotView } from '../model/slots';
import { sameInsert, useCanvas, type NodeButton, type StepStatus } from './canvasContext';
import { GroupNode } from './FlowGroups';
import { StickyNode } from './FlowNotes';

const STATUS: Record<StepStatus, { icon: typeof Play; className: string; ring: string; label: string }> = {
    succeeded: { icon: CheckCircle2, className: 'text-[var(--status-success)]', ring: 'border-[var(--status-success)]/60', label: 'Succeeded' },
    failed: { icon: XCircle, className: 'text-[var(--status-error)]', ring: 'border-[var(--status-error)]/70', label: 'Failed' },
    running: { icon: Loader2, className: 'text-[var(--accent-color)] animate-spin', ring: 'border-transparent', label: 'Running' },
    waiting: { icon: PauseCircle, className: 'text-[var(--status-warning)]', ring: 'border-[var(--status-warning)]/60', label: 'Waiting' },
    skipped: { icon: SkipForward, className: 'text-[var(--text-muted)]', ring: 'border-[var(--border-color)] opacity-70', label: 'Skipped' },
    cancelled: { icon: CircleSlash, className: 'text-[var(--text-muted)]', ring: 'border-[var(--border-color)]', label: 'Cancelled' },
};

/** n8n's node box (`CanvasNodeDefault.vue`): a square on the canvas colour, a thicker border, the accent when selected */
const shell = (selected: boolean, ring: string) =>
    `relative h-full bg-[var(--bg-secondary)] border-2 transition-[border-color,box-shadow] duration-fast ${
        selected ? 'border-[var(--accent-color)] shadow-[0_0_0_4px_var(--accent-glow)]' : ring || 'border-[var(--text-muted)]/40 hover:border-[var(--text-muted)]/80'}`;

/** The kind's icon in the middle of the box, as n8n draws a node's icon */
function KindIcon({ view }: { view: KindView }) {
    const Icon = view.icon;
    return <div className="absolute inset-0 flex items-center justify-center pointer-events-none"><Icon className={`w-10 h-10 ${view.tint}`} /></div>;
}

function Problems({ id }: { id: string }) {
    const problems = useCanvas().problems[id];
    if (!problems?.length) return null;
    const errors = problems.filter(problem => problem.severity === 'error').length;
    return <Tooltip className="!absolute right-1 bottom-1" title={errors ? `${errors} problem${errors === 1 ? '' : 's'}` : 'Warnings'} subtitle={problems.map(problem => problem.message).join('\n')}>
        <TriangleAlert className={`w-4 h-4 ${errors ? 'text-[var(--status-error)]' : 'text-[var(--status-warning)]'}`} />
    </Tooltip>;
}

const REVIEW = {
    added: { ring: 'border-[var(--status-success)]/70 shadow-[0_0_0_3px_rgb(34_197_94_/_0.15)]', pill: 'border-[var(--status-success)]/50 text-[var(--status-success)]', label: 'new' },
    changed: { ring: 'border-[var(--status-warning)]/70 shadow-[0_0_0_3px_rgb(245_158_11_/_0.15)]', pill: 'border-[var(--status-warning)]/50 text-[var(--status-warning)]', label: 'changed' },
};

/** The ring of a node: a change under review first, then its run state */
function useRing(id: string) {
    const { review, statuses } = useCanvas();
    const mark = review[id];
    return { ring: mark ? REVIEW[mark].ring : statuses[id] ? STATUS[statuses[id]].ring : '', mark, status: statuses[id] };
}

function ReviewPill({ mark }: { mark?: keyof typeof REVIEW }) {
    if (!mark) return null;
    return <span className={`absolute -top-2 left-1/2 -translate-x-1/2 rounded-full border bg-[var(--bg-primary)] px-1.5 text-px-9 leading-4 font-semibold ${REVIEW[mark].pill}`}>{REVIEW[mark].label}</span>;
}

/** A run state in the box's lower right corner, as n8n's status icons */
function StatusMark({ status }: { status?: StepStatus }) {
    if (!status) return null;
    const { icon: Icon, className, label } = STATUS[status];
    return <Icon className={`absolute right-1.5 bottom-1.5 w-4 h-4 ${className}`} aria-label={label} />;
}

/** The name and subtitle under the box, outside it, as n8n writes them */
function Label({ title, detail, marks }: { title: string; detail?: string; marks?: string[] }) {
    return <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-[180px] text-center pointer-events-none">
        <div className="text-px-13 font-semibold leading-tight text-[var(--text-primary)] line-clamp-2">{title}</div>
        {detail && <div className="text-xs leading-tight text-[var(--text-muted)] truncate mt-0.5">{detail}</div>}
        {marks && marks.length > 0 && <div className="text-px-9 leading-tight text-[var(--text-muted)] truncate mt-0.5">{marks.join(' · ')}</div>}
    </div>;
}

/** n8n's line through a deactivated node (`CanvasNodeDisabledStrikeThrough.vue`) */
const Strike = () => <span className="absolute left-[-8px] right-[-8px] top-1/2 h-0.5 bg-[var(--text-muted)] pointer-events-none" />;

/** Over a hovered card (a selection has its own bar, `SelectionBar`), as n8n's node toolbar (`CanvasNodeToolbar.vue`): run, turn off or on, delete, ask the
 * chat, and the menu; plain icon buttons centred over the card, a tip on each */
function NodeBar({ id, off, canOff }: { id: string; off: boolean; canOff: boolean }) {
    const { onNodeButton, canRun } = useCanvas();
    if (!onNodeButton) return null;
    const press = (action: NodeButton) => (event: MouseEvent<HTMLButtonElement>) => {
        event.stopPropagation();
        const box = event.currentTarget.getBoundingClientRect();
        onNodeButton(id, action, box.left, box.bottom + 4);
    };
    const button = (action: NodeButton, title: string, icon: ReactNode, disabled = false) =>
        <Tooltip title={title}><IconButton size="xs" aria-label={title} disabled={disabled} onClick={press(action)}>{icon}</IconButton></Tooltip>;
    // The padding under the bar keeps the card hovered while the pointer moves up to it
    return <div className="flow-node-bar nodrag nopan absolute bottom-full left-1/2 -translate-x-1/2 flex justify-center pb-1.5">
        <div className="flex items-center rounded-[var(--radius-md)] bg-[var(--bg-primary)]">
            {/* Plain icons: the animated ones grew on hover */}
            {button('run', canRun ? 'Run from here' : 'Run the automation', <Lucide.Play />)}
            {button('toggle', off ? 'Turn on' : 'Turn off', <Lucide.Power />, !canOff)}
            {button('delete', 'Delete', <Lucide.Trash2 />)}
            {button('ask', 'Ask the chat about this', <Lucide.Sparkles />)}
            {button('menu', 'More actions', <Lucide.MoreHorizontal />)}
        </div>
    </div>;
}

/** A palette item as the card it becomes, shown under the pointer while it is dragged */
export function NodePreview({ trigger, kind, title, detail }: { trigger: boolean; kind: string; title: string; detail?: string }) {
    const view = (trigger ? TRIGGER_KINDS : STEP_KINDS)[kind];
    if (!view) return null;
    return <div className={`${shell(true, '')} ${trigger ? 'rounded-l-[36px] rounded-r-lg' : 'rounded-lg'}`} style={NODE_SIZE.step}>
        <KindIcon view={view} /><Label title={title} detail={detail} />
    </div>;
}

const SLOT_VIEW: Record<SlotId, { icon: typeof Play; tint: string }> = {
    model: { icon: Lucide.Brain, tint: 'text-purple-400' }, tools: { icon: Wrench, tint: 'text-blue-400' }, notify: { icon: MessageSquare, tint: 'text-blue-400' },
    data: { icon: Lucide.Table, tint: 'text-teal-400' }, answer: { icon: Braces, tint: 'text-cyan-400' },
};

/** A card's own inputs, as n8n draws an AI agent's (`CanvasHandleNonMainInput.vue`): a diamond for each on its lower side
 * with its name, dashed lines to the round cards it holds, and a "+" that opens the nodes panel with only what fits */
export function Slots({ id, slots }: { id: string; slots: SlotView[] }) {
    const { onSlot, onSlotClear, insertTarget } = useCanvas();
    /** The round card that was tapped: with a finger its remove button shows, and goes with the next tap (`flowTheme.css`) */
    const [shown, setShown] = useState<string | null>(null), onCard = useRef(false), show = (key: string) => setShown(old => (old === key ? null : key));
    const places = slotPlaces(slots), top = SLOT.row, active = insertTarget?.slot?.step === id ? insertTarget.slot.id : null;
    const curve = (from: number, to: number) => `M ${from} ${SLOT.card + 4} C ${from} ${SLOT.card + 38}, ${to} ${top - 34}, ${to} ${top}`;
    const press = (action: () => void) => (event: MouseEvent) => { event.stopPropagation(); action(); };
    return <>
        <svg className="absolute left-0 top-0 overflow-visible pointer-events-none" width={1} height={1} aria-hidden>
            {[...places.items, ...places.plus].map((item, index) => <path key={index} d={curve(places.dots[item.slot], item.x)} fill="none" stroke="var(--text-muted)" strokeWidth={1.5} strokeDasharray="4 4"
                opacity={index < places.items.length ? 0.9 : 0.45} />)}
        </svg>
        {slots.map((slot, at) => <div key={slot.id} className="absolute" style={{ left: places.dots[at], top: SLOT.card }}>
            <span className={`absolute -left-[5px] -top-[5px] h-2.5 w-2.5 rotate-45 border-2 bg-[var(--bg-secondary)] ${active === slot.id ? 'border-[var(--accent-color)]' : 'border-[var(--text-muted)]'}`} />
            <span className="pointer-events-none absolute top-2.5 left-0 -translate-x-1/2 whitespace-nowrap bg-[var(--bg-primary)] px-1 text-2xs leading-4 text-[var(--text-secondary)]">
                {slot.label}{slot.required && !slot.items.length && <span className="text-[var(--status-error)]"> *</span>}</span>
        </div>)}
        {places.items.map(({ slot: at, index, x }) => {
            const slot = slots[at], item = slot.items[index], { icon: Icon, tint } = SLOT_VIEW[slot.id], key = `${slot.id}-${index}-${item.detail}`;
            return <div key={`${slot.id}-${index}`} data-slot-item={`${slot.id}:${item.detail}`} data-shown={shown === key || undefined} onClick={() => show(key)}
                onPointerDown={event => { const { left, top: up, width } = event.currentTarget.getBoundingClientRect(); onCard.current = event.pointerType !== 'mouse' && Math.hypot(event.clientX - left - width / 2, event.clientY - up - width / 2) <= width / 2; }} title={`${slot.label}: ${item.detail}`} className="group/slot absolute" style={{ left: x - SLOT.size / 2, top, width: SLOT.size, height: SLOT.size }}>
                <div className="flex h-full w-full items-center justify-center rounded-full border-2 border-[var(--text-muted)]/40 bg-[var(--bg-secondary)]"><Icon className={`h-6 w-6 ${tint}`} /></div>
                <button type="button" aria-label={`Remove ${item.title} from ${slot.label}`} title={`Remove from ${slot.label}`}
                    // A browser gives a tap close to a button to the button, but a finger that came down on the round card did not mean it. A mouse means what it points at, and a key has no `detail`
                    onClick={event => press(() => (event.detail !== 0 && onCard.current ? show(key) : onSlotClear?.(id, slot.id, index)))(event)}
                    className="nodrag nopan absolute -right-1.5 -top-1.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-[var(--status-error)]/40 bg-[var(--bg-primary)] text-[var(--status-error)] opacity-0 transition-opacity duration-fast focus-visible:opacity-100 group-hover/slot:opacity-100">
                    <Lucide.X className="h-3 w-3" /></button>
                <span className="pointer-events-none absolute left-1/2 top-full mt-1 -translate-x-1/2 text-center text-2xs leading-tight text-[var(--text-secondary)] line-clamp-2" style={{ width: SLOT.item - 6 }}>{item.title}</span>
            </div>;
        })}
        {places.plus.map(({ slot: at, x }) => {
            const slot = slots[at];
            return <button key={slot.id} type="button" data-slot-add={slot.id} aria-label={`Add to ${slot.label}`} title={slot.items.length ? `Add to ${slot.label}` : `Add to ${slot.label}. ${slot.empty}`} onClick={press(() => onSlot?.(id, slot.id))}
                className={`nodrag nopan absolute flex h-6 w-6 -translate-x-1/2 cursor-pointer items-center justify-center rounded-md border bg-[var(--bg-secondary)] transition-colors ${active === slot.id
                    ? 'border-[var(--accent-color)] text-[var(--accent-color)]' : 'border-[var(--text-muted)]/60 text-[var(--text-secondary)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)]'}`} style={{ left: x, top }}>
                <Plus className="h-3.5 w-3.5" /></button>;
        })}
    </>;
}

/** A step: its kind's icon in a square, its name under it; branching kinds send along one handle per branch on the right. A step
 * with inputs of its own (`Slots`) is a wide card with its name in it, as n8n's agent */
export const StepNode = memo(({ id, data, selected }: NodeProps<Node<StepData>>) => {
    const { ring, mark, status } = useRing(id);
    const { pinnedOutputs } = useCanvas();
    const view = data.web ? WEB_VIEWS[data.web] : STEP_KINDS[data.kind];
    const outlets = data.outlets, slots = data.slots, Icon = view.icon;
    return <div className={`${shell(selected, ring)} rounded-lg ${data.off ? 'opacity-60' : ''} ${status === 'succeeded' ? 'flow-run-done' : ''}`} style={slots.length ? { width: slotPlaces(slots).card, height: NODE_SIZE.step.height } : NODE_SIZE.step} title={view.label}>
        {status === 'running' && <span className="flow-run-ring" />}
        <ReviewPill mark={mark} />
        <NodeBar id={id} off={data.off} canOff={!data.ownWhen} />
        <Handle type="target" position={Position.Left} />
        {data.loops && <Handle type="target" id="loop" position={Position.Bottom} />}
        {slots.length ? <div className="absolute inset-0 flex items-center gap-3 px-4 pointer-events-none">
            <Icon className={`h-9 w-9 shrink-0 ${view.tint}`} />
            <div className="min-w-0 flex-1">
                <div className="text-px-13 font-semibold leading-tight text-[var(--text-primary)] line-clamp-2">{data.title}</div>
                {data.detail && <div className="mt-0.5 truncate text-xs leading-tight text-[var(--text-muted)]">{data.detail}</div>}
                {data.marks.length > 0 && <div className="mt-0.5 truncate text-px-9 leading-tight text-[var(--text-muted)]">{data.marks.join(' · ')}</div>}
            </div>
        </div> : <KindIcon view={view} />}
        {data.off && <Strike />}
        <StatusMark status={status} />
        {/* As n8n marks a node with pinned data: runs started in the editor use its pinned output */}
        {pinnedOutputs?.[id] && <Lucide.Pin className="absolute right-1.5 top-1.5 h-3.5 w-3.5 text-[var(--accent-color)]" aria-label="Output pinned" data-pinned="true" />}
        {outlets.length ? outlets.map((outlet, index) => {
            const top = `${((index + 1) / (outlets.length + 1)) * 100}%`, share = { '--flow-share': `${NODE_SIZE.step.height / (outlets.length + 1)}px` };
            const touch = outlets.length < 2 ? '' : index === 0 ? 'flow-outlet flow-outlet-first' : index === outlets.length - 1 ? 'flow-outlet flow-outlet-last' : 'flow-outlet';
            return <div key={outlet.id}>
                <Handle type="source" id={outlet.id} position={Position.Right} style={{ top, ...share }} className={`${touch} ${outlet.tone === 'error' ? '!border-[var(--status-error)]' : ''}`} />
                <span className={`absolute left-full ml-3 -translate-y-1/2 whitespace-nowrap text-px-9 leading-4 pointer-events-none ${
                    outlet.tone === 'error' ? 'text-[var(--status-error)]' : outlet.tone === 'loop' ? 'text-orange-400' : 'text-[var(--text-secondary)]'}`} style={{ top }}>
                    {outlet.label}
                </span>
            </div>;
        }) : !data.ends && <Handle type="source" position={Position.Right} />}
        <Problems id={id} />
        {slots.length ? <Slots id={id} slots={slots} /> : <Label title={data.title} detail={data.detail} marks={data.marks} />}
    </div>;
});

/** A trigger: n8n's trigger shape, round on its left with a bolt before it */
export const TriggerNode = memo(({ id, data, selected }: NodeProps<Node<TriggerData>>) => {
    const view = TRIGGER_KINDS[data.kind];
    const { ring, mark } = useRing(id);
    return <div className={`${shell(selected, ring)} rounded-l-[36px] rounded-r-lg ${data.off ? 'opacity-60' : ''}`} style={NODE_SIZE.trigger} title={view.label}>
        <ReviewPill mark={mark} />
        <NodeBar id={id} off={data.off} canOff />
        <Zap className="absolute -left-6 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--status-warning)] pointer-events-none" />
        <KindIcon view={view} />
        {data.off && <Strike />}
        <Handle type="source" position={Position.Right} />
        <Problems id={id} />
        <Label title={data.title} detail={data.detail} />
    </div>;
});

/** Where a flow without triggers starts, and where its failure steps start: a trigger-shaped box */
export const StartNode = memo(({ data }: NodeProps<Node<{ label: string }>>) =>
    <div className={`${shell(false, '')} rounded-l-[36px] rounded-r-lg`} style={NODE_SIZE.start}>
        <div className="absolute inset-0 flex items-center justify-center"><Play className="w-8 h-8 text-[var(--accent-color)]" /></div>
        <Handle type="source" position={Position.Right} />
        <Label title={data.label} />
    </div>);

/** The end of a list: a step can be added here (n8n's dashed "+" box after the last node) */
export const AddNode = memo(({ data }: NodeProps<Node<{ at: InsertAt }>>) => {
    const { onInsert, insertTarget } = useCanvas();
    const active = sameInsert(insertTarget, data.at);
    return <button type="button" title="Add a step here" onClick={event => { event.stopPropagation(); onInsert(data.at); }}
        className={`flow-add nodrag flex items-center justify-center rounded-lg border-2 border-dashed cursor-pointer transition-colors ${
            active ? 'border-[var(--accent-color)] text-[var(--accent-color)] bg-[var(--accent-glow)]'
                : 'border-[var(--text-muted)]/60 text-[var(--text-muted)] bg-[var(--bg-secondary)] hover:border-[var(--accent-color)] hover:text-[var(--accent-color)]'}`}
        style={NODE_SIZE.add}>
        <Handle type="target" position={Position.Left} isConnectable={false} />
        <Plus className="w-5 h-5" />
    </button>;
});

export const NODE_TYPES = { step: StepNode, trigger: TriggerNode, start: StartNode, add: AddNode, cluster: GroupNode, sticky: StickyNode };
