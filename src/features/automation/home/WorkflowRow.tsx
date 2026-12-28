import { useRef, useState } from 'react';
import { Bot, CheckCircle2, Clock3, Folder, FolderInput, MessageSquare, MoreHorizontal, Pencil, Play, Trash2, Workflow, XCircle } from '@cluaiz/ui/icon';
import { IconButton } from '@cluaiz/ui/button';
import { Checkbox, ToggleSwitch } from '@cluaiz/ui/choice';
import { Dropdown, DropdownItem } from '@cluaiz/ui/select';
import type { FlowSummary } from '../../../api/engine/automation';
import { TRIGGER_KINDS } from '../model/kinds';
import { ago, errorsOf, nextRun } from './homeText';
import { PlaceLabel } from '../places/PlaceChooser';
import { homeOfFlow } from '../useFlows';
import { TriggerNotes } from './TriggerNotes';

export interface WorkflowActions {
    busy: string | null;
    onToggle: (flow: FlowSummary, enabled: boolean) => void;
    onRun: (flow: FlowSummary) => void;
    onOpen: (flow: FlowSummary) => void;
    onRemove: (flow: FlowSummary) => void;
    onMove: (flows: FlowSummary[]) => void;
}

const LAST: Record<string, { icon: typeof CheckCircle2; tone: string; word: string }> = {
    succeeded: { icon: CheckCircle2, tone: 'var(--status-success)', word: 'Worked' },
    failed: { icon: XCircle, tone: 'var(--status-error)', word: 'Failed' },
    waiting: { icon: Clock3, tone: 'var(--status-warning)', word: 'Waiting' },
};

/** The columns need 700 px of the list itself: beside the sidebar a window of 1024 px has less */
const ROW_GRID = 'grid grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-x-md @[700px]:grid-cols-[16px_minmax(0,1fr)_180px_150px_128px]';

export const isAgent = (flow: FlowSummary) => Boolean(flow.triggers?.some(item => item.kind === 'tool'));

/** How it starts, in words: "Schedule, next in 2 hours" */
function startText(flow: FlowSummary): string {
    const kinds = [...new Set((flow.triggers ?? []).map(item => item.kind))].map(kind => kind === 'tool' ? 'Used in chat' : TRIGGER_KINDS[kind]?.label ?? kind);
    const nextAt = flow.enabled && nextRun(flow);
    return `${kinds.join(', ') || 'By hand'}${nextAt ? `, next ${ago(nextAt)}` : ''}`;
}

/** One automation: what it is, how it starts, its last result, on or off. A narrow list has start and result in the second line instead of the description. Selecting and Run now show under the pointer; touch has both in sight or in the menu */
export function WorkflowRow({ flow, flowId, where, chats, picking, selected, onSelect, busy, onToggle, onRun, onOpen, onRemove, onMove, onChats }: WorkflowActions & {
    flow: FlowSummary; flowId: string; /** Its place and folder, when the list is not grouped by them */ where?: { place?: string; folder: string };
    /** Chats its steps keep */ chats: number; onChats: (flow: FlowSummary) => void;
    /** Something is selected, so every box shows */ picking: boolean; selected: boolean; onSelect: (on: boolean) => void;
}) {
    const [menu, setMenu] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    const errors = errorsOf(flow), locked = Boolean(busy), last = flow.last_run, look = last ? LAST[last.status] : undefined;
    // Not the trigger's icon: that of a file trigger is a folder, and folders are headings here
    const Icon = isAgent(flow) ? Bot : Workflow;
    const result = last ? `${look?.word ?? (last.status[0].toUpperCase() + last.status.slice(1))} ${ago(last.finished_at)}` : 'Never run';
    const quiet = 'opacity-0 group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100';

    return <div className={`${ROW_GRID} group min-h-12 rounded-[calc(var(--radius-md)-var(--space-xs))] px-sm py-1.5 transition-colors ${selected ? 'bg-[var(--state-selected)]' : 'hover:bg-[var(--state-hover)]'}`}>
        <span className={`flex ${picking || selected ? '' : quiet}`}><Checkbox checked={selected} onChange={event => onSelect(event.target.checked)} aria-label={`Select ${flow.name}`} /></span>
        <button type="button" onClick={() => onOpen(flow)} className="flex min-w-0 cursor-pointer items-center gap-md text-left">
            <Icon className={`h-4 w-4 shrink-0 ${flow.enabled ? 'text-[var(--text-secondary)]' : 'text-[var(--text-muted)]'}`} aria-hidden="true" />
            <span className="min-w-0 flex-1">
                <span className="flex min-w-0 items-center gap-sm">
                    <span className={`min-w-0 truncate text-base font-medium ${flow.enabled ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>{flow.name}</span>
                    {chats > 0 && <span className="inline-flex shrink-0 items-center gap-0.5 text-xs tabular-nums text-[var(--text-muted)]" title={`Its steps keep ${chats} chat${chats === 1 ? '' : 's'}`}><MessageSquare size={12} aria-hidden="true" />{chats}<span className="sr-only"> chats</span></span>}
                    {where?.place && <PlaceLabel name={where.folder ? `${where.place} / ${where.folder}` : where.place} personal={homeOfFlow(flow, null) === null} className="max-w-56 shrink-[3] text-xs" />}
                    {where && !where.place && where.folder && <span className="inline-flex min-w-0 shrink-[3] items-center gap-xs text-xs text-[var(--text-secondary)]"><Folder className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{where.folder}</span></span>}
                </span>
                <span className="block truncate text-sm text-[var(--text-muted)]">
                    {errors.length ? <span className="text-[var(--status-error)]">{errors[0].message}</span> : <>
                        <span className="hidden @[700px]:inline">{flow.description}</span>
                        <span className="@[700px]:hidden">{look && <look.icon className="mr-1 inline h-3.5 w-3.5 align-[-2px]" color={look.tone} aria-hidden="true" />}{result} · {startText(flow)}</span>
                    </>}
                </span>
            </span>
        </button>
        <span className="hidden min-w-0 truncate text-sm text-[var(--text-secondary)] @[700px]:block" title={startText(flow)}>{startText(flow)}</span>
        <span className="hidden min-w-0 items-center gap-1.5 text-sm text-[var(--text-secondary)] @[700px]:flex" title={result}>
            {look && <look.icon className="h-3.5 w-3.5 shrink-0" color={look.tone} aria-hidden="true" />}<span className="truncate">{result}</span>
        </span>
        <div className="flex items-center justify-end gap-xs">
            <span className={`hidden @[700px]:flex ${quiet}`}><IconButton size="sm" title="Run now" aria-label={`Run ${flow.name} now`} disabled={locked || errors.length > 0} onClick={() => onRun(flow)}><Play size={14} /></IconButton></span>
            <ToggleSwitch size="sm" aria-label={`${flow.name} on`} active={flow.enabled} loading={busy === flowId} disabled={locked || errors.length > 0} onToggle={() => onToggle(flow, !flow.enabled)} />
            <IconButton ref={trigger} size="sm" aria-label={`More for ${flow.name}`} aria-expanded={menu} disabled={locked} onClick={() => setMenu(!menu)}><MoreHorizontal size={16} /></IconButton>
            <Dropdown open={menu} onOpenChange={setMenu} anchorRef={trigger} align="end" panelClassName="w-48">
                <DropdownItem icon={<Pencil size={14} />} onClick={() => { setMenu(false); onOpen(flow); }}>Open</DropdownItem>
                {errors.length === 0 && <DropdownItem icon={<Play size={14} />} onClick={() => { setMenu(false); onRun(flow); }}>Run now</DropdownItem>}
                {chats > 0 && <DropdownItem icon={<MessageSquare size={14} />} onClick={() => { setMenu(false); onChats(flow); }}>{`Chats (${chats})`}</DropdownItem>}
                <DropdownItem icon={<FolderInput size={14} />} onClick={() => { setMenu(false); onMove([flow]); }}>Move to folder</DropdownItem>
                <DropdownItem danger icon={<Trash2 size={14} />} onClick={() => { setMenu(false); onRemove(flow); }}>Remove</DropdownItem>
            </Dropdown>
        </div>
        <TriggerNotes flow={flow} busy={locked} onAllow={() => onToggle(flow, true)} className="col-start-2 -col-end-1 mt-xs pl-7" />
    </div>;
}
