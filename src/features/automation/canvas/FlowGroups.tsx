import { memo, type MouseEvent, type ReactNode } from 'react';
import { Handle, NodeToolbar, Position, type Node, type NodeProps } from '@xyflow/react';
import { Lucide } from '@cluaiz/ui/icon';
import { IconButton } from '@cluaiz/ui/button';
import { Tooltip } from '@cluaiz/ui/feedback';
import { ChoiceGlyph, type IconEmojiChoice } from '@cluaiz/ui/picker';
import { LABEL_ROOM, NODE_SIZE, slotRoom } from '../model/layout';
import type { SlotView } from '../model/slots';
import { useCanvas, type GroupButton } from './canvasContext';
import { STEP_KINDS, TRIGGER_KINDS } from '../model/kinds';

export type CanvasGroup = { name: string; description?: string; nodes: string[]; icon?: IconEmojiChoice; collapsed?: boolean };
export type SelectionButton = 'group' | 'extract' | 'delete' | 'ask';
export const GROUP_PREFIX = 'group:';

/** Room around a group's cards, its title bar, and a closed group's width. n8n pads 56 / 40 / 88 around its 100 px cards
 * (`canvasNodeGroups.constants.ts`); ours keep the same card size, so the room is the same order, less the label room
 * our cards already have under them. */
const PAD = 20, HEADER = 44, CLOSED_WIDTH = 260, LABEL_WIDTH = 180;
/** A closed group shows at most this many of its cards' icons (28 px and a 6 px gap each), then "+N" */
const ICONS = 8, ICON_ROOM = 34;
/** A closed group is as tall as a card, as n8n's closed group is (`GROUP_HEADER_HEIGHT` = its node height): the title bar
 * and a row of its cards under it */
const CLOSED_HEIGHT = NODE_SIZE.step.height;

/** A member as the closed group draws it: its kind's icon, its name for the tip */
type Member = { id: string; title: string; kind: string; trigger: boolean };
type GroupData = CanvasGroup & { index: number; ids: string[]; members: Member[]; width: number; height: number };

/** Each group as a card of its own behind its members: a title bar (icon, name, open or close) over a dashed box that fits
 * the cards and their names. A closed group is only its title bar, with the lines of its cards drawn to it. */
export function groupNodes(groups: CanvasGroup[], cards: Node[]): Node[] {
    return groups.flatMap((group, index): Node[] => {
        const members = cards.filter(card => group.nodes.includes(card.id));
        if (!members.length) return [];
        const sides = members.map(card => {
            const slots = (card.data as { slots?: SlotView[] }).slots, room = slots?.length ? slotRoom(slots) : null;
            const width = room?.width ?? card.measured?.width ?? NODE_SIZE.step.width, height = room?.height ?? card.measured?.height ?? NODE_SIZE.step.height;
            // The name under a card is as wide as its text (up to 180 px, then cut): the box takes that, not always 180 px,
            // so it does not reach over the cards beside it
            const text = card.data as { title?: string; detail?: string };
            const label = Math.min(LABEL_WIDTH, Math.max((text.title?.length ?? 0) * 8.2, (text.detail?.length ?? 0) * 7.2));
            const middle = card.position.x + width / 2;
            return { left: Math.min(card.position.x, middle - label / 2), right: Math.max(card.position.x + width, middle + label / 2),
                top: card.position.y, bottom: card.position.y + height + LABEL_ROOM };
        });
        const left = Math.min(...sides.map(side => side.left)), top = Math.min(...sides.map(side => side.top));
        const right = Math.max(...sides.map(side => side.right)), bottom = Math.max(...sides.map(side => side.bottom));
        const open = { x: left - PAD, y: top - PAD - HEADER, width: right - left + 2 * PAD, height: bottom - top + 2 * PAD + HEADER };
        // The title bar never moves: a closed group keeps its top left corner and folds into a short row of its cards'
        // icons, only as wide as that row and its name need (a wide group closed at its full width took the same room
        // as open; a group that moved to the middle on closing was clicked in the wrong place)
        const closed = Math.max(CLOSED_WIDTH, Math.min(members.length, ICONS) * ICON_ROOM + 130, group.name.length * 8.5 + 120);
        const width = group.collapsed ? closed : Math.max(open.width, CLOSED_WIDTH), height = group.collapsed ? CLOSED_HEIGHT : open.height;
        const list: Member[] = members.map(card => { const info = card.data as { title?: string; kind?: string };
            return { id: card.id, title: info.title ?? card.id, kind: info.kind ?? '', trigger: card.type === 'trigger' }; });
        const data: GroupData = { ...group, index, ids: members.map(card => card.id), members: list, width, height };
        // Size and handles are given, not measured: the group is made again on every change, and React Flow forgets the
        // measured handles of a node given without them, which dropped the lines to a closed group
        const middle = height / 2;
        return [{ id: `${GROUP_PREFIX}${index}`, type: 'cluster', position: { x: open.x, y: open.y }, data, width, height, measured: { width, height },
            handles: [{ type: 'target', position: Position.Left, x: 0, y: middle, width: 1, height: 1 }, { type: 'source', position: Position.Right, x: width - 1, y: middle, width: 1, height: 1 }],
            zIndex: -1, selectable: false, draggable: true, dragHandle: '.flow-group-header', deletable: false }];
    });
}

/** A closed group stands in for its cards: a line from or to a card in it is drawn from or to the group, once */
export function groupEdges<T extends { id: string; source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null }>(edges: T[], groups: CanvasGroup[]): T[] {
    const owner = new Map<string, string>();
    groups.forEach((group, index) => { if (group.collapsed) group.nodes.forEach(id => owner.set(id, `${GROUP_PREFIX}${index}`)); });
    if (!owner.size) return edges;
    const seen = new Set<string>();
    return edges.flatMap(edge => {
        const source = owner.get(edge.source), target = owner.get(edge.target);
        if (!source && !target) return [edge];
        if (source && source === target) return [];
        const moved = { ...edge, source: source ?? edge.source, target: target ?? edge.target,
            sourceHandle: source ? null : edge.sourceHandle, targetHandle: target ? null : edge.targetHandle };
        const key = `${moved.source}>${moved.target}`;
        if (seen.has(key)) return [];
        seen.add(key);
        return [moved];
    });
}

const bar = (title: string, icon: ReactNode, onPress: (event: MouseEvent<HTMLButtonElement>) => void) =>
    <Tooltip title={title}><IconButton size="xs" aria-label={title} onClick={onPress}>{icon}</IconButton></Tooltip>;

/** A group, as n8n's group title bar (`CanvasNodeGroupTitleBar.vue`): the bar drags the whole group, a click on it (or
 * its chevron) closes or opens it, as n8n's plain header click does, a double-click changes its name and icon; ungroup,
 * move to a new automation and ask the chat show over the bar only while it is hovered. Closed, the bar stays where it
 * is and the box under it becomes a row of its cards' icons, each marked as the run reaches it. */
export const GroupNode = memo(({ id, data }: NodeProps<Node<GroupData>>) => {
    const { onGroupButton, statuses } = useCanvas();
    const press = (action: GroupButton) => (event: MouseEvent<HTMLElement>) => {
        event.stopPropagation();
        const box = event.currentTarget.getBoundingClientRect();
        onGroupButton?.(data.index, action, box.left, box.bottom + 4);
    };
    const count = `${data.ids.length} node${data.ids.length === 1 ? '' : 's'}`;
    const state = statuses[id];
    const running = data.members.find(member => statuses[member.id] === 'running');
    return <div className="flow-group relative" data-group={data.name} style={{ width: data.width, height: data.height }}>
        {data.collapsed && state === 'running' && <span className="flow-run-ring" />}
        {data.collapsed
            ? <div key="closed" className="flow-group-fold absolute inset-x-0 bottom-0 flex items-center gap-1.5 overflow-hidden rounded-b-lg border border-t-0 border-[var(--border-color)] bg-[var(--bg-secondary)] px-4"
                style={{ top: HEADER }}>
                {data.members.slice(0, ICONS).map(member => {
                    const view = (member.trigger ? TRIGGER_KINDS : STEP_KINDS)[member.kind];
                    const Icon = view?.icon ?? Lucide.Box, status = statuses[member.id];
                    return <span key={member.id} title={member.title}
                        className={`flow-group-member flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${status === 'running' ? 'is-running border-[var(--accent-color)]'
                            : status === 'succeeded' ? 'border-[var(--status-success)]/60' : status === 'failed' ? 'border-[var(--status-error)]/70' : 'border-[var(--border-color)]'}`}>
                        <Icon className={`h-4 w-4 ${view?.tint ?? 'text-[var(--text-secondary)]'}`} />
                    </span>;
                })}
                {data.members.length > ICONS && <span className="shrink-0 text-xs text-[var(--text-secondary)]">+{data.members.length - ICONS}</span>}
                <span className="ml-auto truncate pl-2 text-xs text-[var(--text-muted)]">{running ? `Running ${running.title}` : count}</span>
            </div>
            : <div key="open" className="flow-group-frame absolute inset-x-0 bottom-0 rounded-b-lg border border-t-0 border-dashed border-[var(--border-color)] bg-[var(--text-primary)]/[0.025]" style={{ top: HEADER }} />}
        <div className="flow-group-header relative flex items-center gap-2 rounded-t-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] pl-4 pr-2"
            style={{ height: HEADER }} onClick={press('collapse')} onDoubleClick={press('edit')}>
            <div className="flow-group-bar nodrag nopan absolute bottom-full left-1/2 -translate-x-1/2 flex justify-center pb-1.5">
                <div className="flex items-center rounded-[var(--radius-md)] bg-[var(--bg-primary)]">
                    {bar('Ungroup', <Lucide.Ungroup />, press('ungroup'))}
                    {bar(`Move ${count} to a new automation`, <Lucide.FilePlus />, press('extract'))}
                    {bar(`Ask the chat about ${count}`, <Lucide.Sparkles />, press('ask'))}
                </div>
            </div>
            <span className="flex shrink-0 items-center text-[var(--accent-color)]">
                {data.icon ? <ChoiceGlyph choice={data.icon} size="md" /> : <Lucide.Group className="h-5 w-5" />}</span>
            <span className="min-w-0 flex-1" title={data.description ? `${data.name}\n${data.description}` : data.name}>
                <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">{data.name}</span>
                {data.description && <span className="block truncate text-2xs text-[var(--text-secondary)]">{data.description}</span>}
            </span>
            {!data.collapsed && <span className="shrink-0 text-xs text-[var(--text-muted)]">{count}</span>}
            <Tooltip title={data.collapsed ? 'Open the group' : 'Close the group'}>
                <IconButton size="xs" className="nodrag" aria-label={data.collapsed ? 'Open the group' : 'Close the group'} aria-expanded={!data.collapsed}
                    onClick={press('collapse')}>{data.collapsed ? <Lucide.ChevronDown /> : <Lucide.ChevronUp />}</IconButton>
            </Tooltip>
        </div>
        {/* Given to React Flow with the node too (groupNodes): a closed group takes its cards' lines in the middle of its sides */}
        <Handle type="target" position={Position.Left} isConnectable={false} className={data.collapsed ? '' : 'flow-group-handle-off'} />
        <Handle type="source" position={Position.Right} isConnectable={false} className={data.collapsed ? '' : 'flow-group-handle-off'} />
    </div>;
});

/** Over two or more selected cards, as n8n's selection toolbar (`CanvasSelectionToolbar.vue`): group them, move or copy
 * them into a new automation, delete them, ask the chat about them. One card shows its own bar on hover instead. */
export function SelectionBar({ ids, onAction }: { ids: string[]; onAction: (action: SelectionButton, x: number, y: number) => void }) {
    const count = `${ids.length} nodes`;
    const press = (action: SelectionButton) => (event: MouseEvent<HTMLButtonElement>) => {
        event.stopPropagation();
        const box = event.currentTarget.getBoundingClientRect();
        onAction(action, box.left, box.bottom + 4);
    };
    // Above the selection box's own room (flowTheme.css keeps 12 px around the cards)
    return <NodeToolbar nodeId={ids} isVisible position={Position.Top} offset={22} className="flow-selection-bar nodrag nopan">
        <div className="flex items-center rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-primary)] px-0.5">
            {bar('Group nodes', <Lucide.Group />, press('group'))}
            {bar(`Move ${count} to a new automation`, <Lucide.FilePlus />, press('extract'))}
            {bar(`Delete ${count}`, <Lucide.Trash2 />, press('delete'))}
            {bar(`Ask the chat about ${count}`, <Lucide.Sparkles />, press('ask'))}
        </div>
    </NodeToolbar>;
}
