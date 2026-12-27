import { Bot, MessageSquare, Plus } from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import type { FlowSummary } from '../../../api/engine/automation';
import { EmptyState } from '@cluaiz/ui/feedback';
import { flowId, homeOfFlow } from '../useFlows';
import type { Filters } from '../automationRoute';
import { NothingFound, SearchBox } from '../listParts';
import { PlaceLabel } from '../places/PlaceChooser';
import { chatToolName } from './agentFlow';
import { ago, errorsOf } from '../home/homeText';
import { TriggerNotes } from '../home/TriggerNotes';

/**
 * Used in chat: automations with a `tool` trigger. When one is on (valid, permissions confirmed), a chat of its place can
 * call it as `chatToolName` when the message fits its name or description (Engine: docs/automation/triggers.md, `tool`).
 */
export function AgentsPage({ agents, busy, placeOf, filters, onFilter, onNew, onOpen, onToggle }: {
    agents: FlowSummary[]; busy: string | null; placeOf?: (flow: FlowSummary) => string; filters: Filters; onFilter: (change: Filters) => void;
    onNew: () => void; onOpen: (flow: FlowSummary) => void; onToggle: (flow: FlowSummary, on: boolean) => void;
}) {
    const query = filters.q ?? '', needle = query.trim().toLowerCase();
    const shown = agents.filter(agent => !needle || `${agent.name} ${agent.description ?? ''} ${placeOf?.(agent) ?? ''}`.toLowerCase().includes(needle));
    const clear = () => onFilter({ q: undefined });
    return <div className="space-y-lg">
        <p className="max-w-3xl text-base text-[var(--text-secondary)]">
            Your chats can start these automations by themselves. Example: with one named “release-notes” turned on, write “make the release notes” in a chat and it runs.
            Automations of a project work in the chats of that project, Personal ones in chats outside a project.
        </p>
        {agents.length > 0 && <SearchBox value={query} onChange={q => onFilter({ q: q || undefined })} placeholder="Search automations" />}

        {agents.length === 0
            ? <EmptyState icon={<Bot />} title="No automation is used in chat yet" description="Give one a name, say what it does and which tools it may use. Then turn it on for your chats."
                action={<Button size="sm" onClick={onNew}><Plus className="h-4 w-4" />New automation for chats</Button>} />
            : shown.length === 0 ? <NothingFound what="automations" filters={[{ label: `Search: ${query}`, onRemove: clear }]} onClear={clear} />
            : <div className="grid gap-lg [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
                {shown.map(agent => {
                    const key = flowId(agent);
                    const errors = errorsOf(agent);
                    return <article key={key} className="flex flex-col gap-md rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-lg">
                        <div className="flex items-start gap-md">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)]"><Bot className="h-5 w-5" /></span>
                            <button type="button" onClick={() => onOpen(agent)} className="min-w-0 flex-1 text-left cursor-pointer">
                                <span className="block truncate text-base font-semibold text-[var(--text-primary)] hover:text-[var(--accent-color)]">{agent.name}</span>
                                <span className="mt-0.5 line-clamp-2 text-sm text-[var(--text-secondary)]">{agent.description || 'No description: chats will not know when to call it.'}</span>
                            </button>
                        </div>
                        {placeOf && <PlaceLabel name={placeOf(agent)} personal={homeOfFlow(agent, null) === null} />}
                        {errors.length > 0 && <p role="alert" className="text-sm text-[var(--status-error)]">{errors[0].message}</p>}
                        <TriggerNotes flow={agent} busy={Boolean(busy)} onAllow={() => onToggle(agent, true)} />
                        <div className="mt-auto flex items-center justify-between gap-sm border-t border-[var(--border-color)]/60 pt-md">
                            <span className="flex min-w-0 items-center gap-1.5 text-sm text-[var(--text-muted)]" title={`Chats call it ${chatToolName(agent.name)}`}>
                                <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">{agent.last_run ? `Last run ${ago(agent.last_run.finished_at) || agent.last_run.status}` : 'Never run'}</span>
                            </span>
                            <span className="flex items-center gap-sm text-sm text-[var(--text-secondary)]">{agent.enabled ? 'On' : 'Off'}
                                <ToggleSwitch aria-label={`Use ${agent.name} in chat`} active={agent.enabled} loading={busy === key} disabled={Boolean(busy) || errors.length > 0} onToggle={() => onToggle(agent, !agent.enabled)} />
                            </span>
                        </div>
                    </article>;
                })}
            </div>}
    </div>;
}
