import { useState } from 'react';
import { CheckCircle2, FileCode2, LayoutGrid, Loader2, Lucide, Plus, Redo2, Save, TriangleAlert, Undo2, Workflow } from '@cluaiz/ui/icon';
import type { FlowProblem } from '../../../api/engine/automation';
import { BackButton, Button } from '@cluaiz/ui/button';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { Tooltip } from '@cluaiz/ui/feedback';
import type { FlowDocument } from './useFlowDocument';
import type { useFlowRuns } from './useFlowRuns';

interface StudioToolbarProps {
    /** Where the automation is kept: Personal or its project */
    place?: React.ReactNode;
    doc: FlowDocument;
    runs: ReturnType<typeof useFlowRuns>;
    problems: FlowProblem[];
    yamlView: boolean; paletteOpen: boolean;
    onBack: () => void; /** Left out while the nodes panel is docked in the sidebar: it is always there */
    onPalette?: () => void; onTidy: () => void; onYaml: () => void;
    onRun: () => void; onSave: () => void; onFlowSettings: () => void; onProblem: (problem: FlowProblem) => void;
    /** Turns the saved automation on or off (its triggers start runs only while on) */
    onTurn: (on: boolean) => void;
    /** A run started here is still being played on the canvas */
    running: boolean;
}

function IconButton({ title, onClick, active, disabled, children }: { title: string; onClick: () => void; active?: boolean; disabled?: boolean; children: React.ReactNode }) {
    return <Tooltip title={title} position="bottom">
        <Button size="icon" variant="ghost" aria-label={title} disabled={disabled} onClick={onClick}
            className={active ? '!text-[var(--accent-color)] !bg-[var(--accent-color)]/10' : ''}>{children}</Button>
    </Tooltip>;
}

/** The flow's name and checks on the left; building, viewing, running and saving on the right */
export function StudioToolbar({ doc, place, runs, problems, yamlView, paletteOpen, onBack, onPalette, onTidy, onYaml,
    onRun, onSave, onFlowSettings, onProblem, onTurn, running }: StudioToolbarProps) {
    const [listOpen, setListOpen] = useState(false);
    const errors = problems.filter(problem => problem.severity === 'error').length;
    const name = typeof doc.value?.name === 'string' ? doc.value.name : doc.summary?.name ?? 'Flow';
    const icon = 'w-4 h-4', state = doc.checking ? 'Checking' : problems.length ? `${problems.length} problem${problems.length === 1 ? '' : 's'}` : 'Valid';

    // The page bar rule (PageBar): 40px high and 12px padding, so the arrow has 12px on every side; to the flow's
    // icon it is the 6px gap and the name button's own 6px (measured in .agent/back-spacing-browser.cjs)
    return <div className="flow-bar @container shrink-0 flex h-10 items-center gap-1.5 px-md border-b border-[var(--border-color)] bg-[var(--bg-secondary)]">
        <BackButton className="flow-back" label="All flows" onClick={onBack} />
        <button type="button" onClick={onFlowSettings} title="Flow settings"
            className="flow-bar-name flex items-center gap-sm min-w-0 shrink rounded-[var(--radius-md)] px-1.5 py-xs hover:bg-[var(--state-hover)] cursor-pointer">
            <Workflow className="w-4 h-4 text-[var(--accent-color)] shrink-0" />
            <span className="text-base font-semibold text-[var(--text-primary)] truncate">{name}</span>
            {doc.dirty && <span title="Not saved" className="w-1.5 h-1.5 rounded-full bg-[var(--status-warning)] shrink-0" />}
        </button>
        {place && <span className="hidden min-w-0 max-w-40 shrink-0 @[640px]:flex">{place}</span>}
        <div className="relative shrink-0">
            <button type="button" aria-label={state} title={state} onClick={() => problems.length && setListOpen(open => !open)}
                className={`flow-bar-state flex items-center gap-1.5 rounded-full border px-sm py-0.5 text-xs font-medium ${problems.length ? 'cursor-pointer' : 'cursor-default'} ${
                    errors ? 'border-[var(--status-error)]/40 text-[var(--status-error)]' : problems.length ? 'border-[var(--status-warning)]/40 text-[var(--status-warning)]' : 'border-[var(--border-color)] text-[var(--text-muted)]'}`}>
                {doc.checking ? <Loader2 className="w-3 h-3 animate-spin" /> : problems.length ? <TriangleAlert className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3 text-[var(--status-success)]" />}
                {/* On a phone the icon and the number say it, so that Save stays in sight */}
                <span className="hidden @[480px]:inline">{state}</span>{problems.length > 0 && !doc.checking && <span className="@[480px]:hidden">{problems.length}</span>}
            </button>
            {listOpen && problems.length > 0 && <ul className="absolute left-0 top-full mt-xs z-30 w-80 max-w-[calc(100vw-1rem)] max-h-72 overflow-y-auto custom-scrollbar rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] shadow-[var(--shadow-overlay)] p-xs">
                {problems.map((problem, index) => <li key={index}>
                    <button type="button" onClick={() => { setListOpen(false); onProblem(problem); }}
                        className="w-full text-left rounded-sm px-sm py-1.5 hover:bg-[var(--state-hover)] cursor-pointer">
                        <span className={`block text-xs ${problem.severity === 'error' ? 'text-[var(--status-error)]' : 'text-[var(--status-warning)]'}`}>{problem.message}</span>
                        <span className="block text-2xs font-mono text-[var(--text-muted)]">{problem.line ? `line ${problem.line} · ` : ''}{problem.path || 'flow'}</span>
                    </button>
                </li>)}
            </ul>}
        </div>

        <div className="flex-1 min-w-2" />
        {doc.summary && <Tooltip title={doc.summary.enabled ? 'On: its triggers start runs. Turn off' : 'Off: only Run starts it. Turn on'} position="bottom">
            <span className="shrink-0 flex items-center gap-xs px-xs text-xs text-[var(--text-muted)]">
                <ToggleSwitch size="sm" aria-label={`${doc.summary.name} on`} active={doc.summary.enabled} loading={doc.turning}
                    disabled={doc.turning || errors > 0} onToggle={() => onTurn(!doc.summary!.enabled)} />
                <span className="hidden @[760px]:inline">{doc.summary.enabled ? 'On' : 'Off'}</span>
            </span>
        </Tooltip>}
        <div className="shrink-0 flex items-center gap-0.5">
        {onPalette && <IconButton title="Add a step or trigger" active={paletteOpen} disabled={yamlView} onClick={onPalette}><Plus className={icon} /></IconButton>}
        <IconButton title="Undo (Ctrl+Z)" disabled={!doc.canUndo} onClick={doc.undo}><Undo2 className={icon} /></IconButton>
        <span className="hidden @[480px]:contents"><IconButton title="Redo (Ctrl+Y)" disabled={!doc.canRedo} onClick={doc.redo}><Redo2 className={icon} /></IconButton></span>
        <span className="hidden @[480px]:contents"><IconButton title="Tidy up the layout" disabled={yamlView} onClick={onTidy}><LayoutGrid className={icon} /></IconButton></span>
        <IconButton title={yamlView ? 'Back to the canvas' : 'The whole file as YAML'} active={yamlView} onClick={onYaml}><FileCode2 className={icon} /></IconButton>
        <Button size="sm" variant="outline" disabled={doc.isNew || runs.starting || running || errors > 0} onClick={onRun}
            title={doc.isNew ? 'Save the automation before running it' : running ? 'Running' : 'Run'}>
            {/* A plain icon (the animated one grew on hover); a spinner while the run goes */}
            {runs.starting || running ? <Loader2 className="w-3.5 h-3.5 @[640px]:mr-xs animate-spin" /> : <Lucide.Play className="w-3.5 h-3.5 @[640px]:mr-xs" />}
            <span className="hidden @[640px]:inline">{running ? 'Running' : 'Run'}</span>
        </Button>
        {runs.canStop && <Button size="sm" variant="outline" disabled={runs.stopping} onClick={() => void runs.stop()} title="Stop the run shown" aria-label="Stop the run">
            {runs.stopping ? <Loader2 className="w-3.5 h-3.5 @[640px]:mr-xs animate-spin" /> : <Lucide.Square className="w-3.5 h-3.5 @[640px]:mr-xs" />}
            <span className="hidden @[640px]:inline">Stop</span>
        </Button>}
        <Button size="sm" disabled={!doc.dirty || doc.saving} onClick={onSave} title="Save (Ctrl+S)">
            {doc.saving ? <Loader2 className="w-3.5 h-3.5 @[640px]:mr-xs animate-spin" /> : <Save className="w-3.5 h-3.5 @[640px]:mr-xs" />}<span className="hidden @[640px]:inline">Save</span>
        </Button>
        </div>
    </div>;
}
