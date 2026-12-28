import { useRef, useState } from 'react';
import { Bot, CheckCircle2, CircleAlert, Clock3, Folder, FolderInput, MoreHorizontal, Pencil, Play, Trash2, Workflow, XCircle } from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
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

/** Shared columns of the header and every row, so they line up. The columns need 700 px of the list itself: beside the sidebar and the folders a window of 1024 px has less */
export const ROW_GRID = 'grid grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-x-md @[700px]:grid-cols-[20px_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.1fr)_60px_140px]';

export const isAgent = (flow: FlowSummary) => Boolean(flow.triggers?.some(item => item.kind === 'tool'));

/** The first trigger's icon stands for the workflow; an agent shows a bot */
function FlowIcon({ flow }: { flow: FlowSummary }) {
    const kind = flow.triggers?.[0]?.kind;
    const Icon = isAgent(flow) ? Bot : (kind && TRIGGER_KINDS[kind]?.icon) || Workflow;
    return <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)]"><Icon className="h-4 w-4" /></span>;
}

/** One workflow: select box, what it is and where it is filed, what starts it, its last run, runs today, controls */
export function WorkflowRow({ flow, flowId, place, folder, today, selected, onSelect, busy, onToggle, onRun, onOpen, onRemove, onMove }: WorkflowActions & {
    flow: FlowSummary; flowId: string; /** Shown when the list holds more than one place */ place?: string; folder: string; today: number; selected: boolean; onSelect: (on: boolean) => void;
}) {
    const [menu, setMenu] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    const errors = errorsOf(flow);
    const starts = [...new Set((flow.triggers ?? []).map(item => item.kind))];
    const nextAt = nextRun(flow);
    const locked = Boolean(busy);
    const last = flow.last_run;
    const look = last ? LAST[last.status] : undefined;

    return <div className={`${ROW_GRID} group border-b border-[var(--border-color)]/60 px-lg py-2.5 transition-colors last:border-b-0 ${selected ? 'bg-[var(--accent-color)]/5' : 'hover:bg-[var(--bg-tertiary)]/40'}`}>
        <Checkbox checked={selected} onChange={event => onSelect(event.target.checked)} aria-label={`Select ${flow.name}`} />
        <button type="button" onClick={() => onOpen(flow)} className="flex min-w-0 items-center gap-md text-left cursor-pointer">
            <span className="hidden sm:block"><FlowIcon flow={flow} /></span>
            <span className="min-w-0">
                {/* The place and the folder go under a name that needs the line */}
                <span className="flex flex-wrap items-center gap-x-sm">
                    <span className="max-w-full truncate text-base font-medium text-[var(--text-primary)] max-sm:line-clamp-2 max-sm:whitespace-normal max-sm:[overflow-wrap:anywhere] group-hover:text-[var(--accent-color)]">{flow.name}</span>
                    {place && <PlaceLabel name={place} personal={homeOfFlow(flow, null) === null} className="max-w-40 shrink-0 text-xs" />}
                    {folder && <span className="hidden max-w-full shrink-0 items-center gap-xs truncate text-xs text-[var(--text-muted)] sm:inline-flex"><Folder className="h-3 w-3" />{folder}</span>}
                </span>
                <span className="block truncate text-sm text-[var(--text-muted)]">
                    {errors.length ? <span className="inline-flex items-center gap-xs text-[var(--status-error)]"><CircleAlert className="h-3 w-3" />{errors[0].message}</span> : flow.description || 'No description'}
                </span>
            </span>
        </button>

        <div className="hidden min-w-0 flex-wrap items-center gap-1.5 @[700px]:flex">
            {starts.length === 0 && <span className="text-sm text-[var(--text-muted)]">Not set</span>}
            {starts.map(kind => {
                const view = TRIGGER_KINDS[kind];
                const Icon = kind === 'tool' ? Bot : view?.icon;
                return <span key={kind} className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border-color)] px-sm py-0.5 text-sm text-[var(--text-secondary)]">
                    {Icon && <Icon className="h-3.5 w-3.5" />}{kind === 'tool' ? 'Used in chat' : view?.label ?? kind}
                </span>;
            })}
        </div>

        <div className="hidden min-w-0 items-center gap-sm text-sm @[700px]:flex">
            {look ? <look.icon className="h-4 w-4 shrink-0" color={look.tone} /> : null}
            <span className="min-w-0">
                <span className="block text-[var(--text-secondary)]">{last ? `${look?.word ?? last.status} ${ago(last.finished_at)}` : 'Never run'}</span>
                {flow.enabled && nextAt && <span className="block text-[var(--text-muted)]">Next {ago(nextAt)}</span>}
            </span>
        </div>

        <div className="hidden text-base tabular-nums text-[var(--text-primary)] @[700px]:block" title="Runs in the last 24 hours">{today}</div>

        <div className="flex items-center gap-1.5">
            <ToggleSwitch active={flow.enabled} loading={busy === flowId} disabled={locked || errors.length > 0}
                onToggle={() => onToggle(flow, !flow.enabled)} />
            <Button size="icon" variant="outline" title="Run now" aria-label={`Run ${flow.name} now`} disabled={locked || errors.length > 0} onClick={() => onRun(flow)}>
                <Play className="h-3.5 w-3.5" />
            </Button>
            <Button ref={trigger} size="icon" variant="ghost" aria-label={`More for ${flow.name}`} aria-expanded={menu} disabled={locked} onClick={() => setMenu(!menu)}>
                <MoreHorizontal className="h-4 w-4" />
            </Button>
            <Dropdown open={menu} onOpenChange={setMenu} anchorRef={trigger} align="end" panelClassName="w-48">
                <DropdownItem icon={<Pencil size={14} />} onClick={() => { setMenu(false); onOpen(flow); }}>Open</DropdownItem>
                <DropdownItem icon={<FolderInput size={14} />} onClick={() => { setMenu(false); onMove([flow]); }}>Move to folder</DropdownItem>
                <DropdownItem danger icon={<Trash2 size={14} />} onClick={() => { setMenu(false); onRemove(flow); }}>Remove</DropdownItem>
            </Dropdown>
        </div>
        <TriggerNotes flow={flow} busy={locked} onAllow={() => onToggle(flow, true)} className="col-start-2 -col-end-1 mt-sm" />
    </div>;
}
