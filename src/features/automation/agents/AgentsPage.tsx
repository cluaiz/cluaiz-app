import { Bot, MessageSquare, Plus } from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import type { FlowSummary } from '../../../api/engine/automation';
import { flowKey } from '../useFlows';
import { ago, errorsOf } from '../home/homeText';
import { TriggerNotes } from '../home/TriggerNotes';

/**
 * Agents: workflows with a `tool` trigger. When one is on (valid, permissions confirmed), every chat can call it as
 * `flow_<name>` when the message fits its name or description (Engine: docs/automation/triggers.md, `tool`).
 */
export function AgentsPage({ agents, busy, onNew, onOpen, onToggle }: {
    agents: FlowSummary[]; busy: string | null; onNew: () => void; onOpen: (flow: FlowSummary) => void; onToggle: (flow: FlowSummary, on: boolean) => void;
}) {
    return <div className="space-y-lg">
        <div className="flex flex-wrap items-center justify-between gap-md">
            <p className="max-w-2xl text-base text-[var(--text-secondary)]">
                An agent is an automation your chats can use as a tool. Turn on <b>Use in chat</b>, then ask for it in any chat; the chat calls it when your message fits what it does.
            </p>
            <Button size="sm" onClick={onNew}><Plus className="mr-xs h-4 w-4" /> New agent</Button>
        </div>

        {agents.length === 0
            ? <section className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-color)] p-10 text-center">
                <Bot className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
                <h2 className="mt-md text-lg font-semibold text-[var(--text-primary)]">No agents yet</h2>
                <p className="mx-auto mt-xs max-w-md text-base text-[var(--text-secondary)]">Give it a name, say what it does and which tools it may use. It becomes a tool in your chats.</p>
                <Button className="mt-lg" onClick={onNew}><Plus className="mr-xs h-4 w-4" /> Create your first agent</Button>
            </section>
            : <div className="grid gap-lg [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
                {agents.map(agent => {
                    const key = flowKey(agent);
                    const errors = errorsOf(agent);
                    return <article key={key} className="flex flex-col gap-md rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-lg">
                        <div className="flex items-start gap-md">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-secondary)]"><Bot className="h-5 w-5" /></span>
                            <button type="button" onClick={() => onOpen(agent)} className="min-w-0 flex-1 text-left cursor-pointer">
                                <span className="block truncate text-base font-semibold text-[var(--text-primary)] hover:text-[var(--accent-color)]">{agent.name}</span>
                                <span className="mt-0.5 line-clamp-2 text-sm text-[var(--text-secondary)]">{agent.description || 'No description: chats will not know when to call it.'}</span>
                            </button>
                        </div>
                        {errors.length > 0 && <p role="alert" className="text-sm text-[var(--status-error)]">{errors[0].message}</p>}
                        <TriggerNotes flow={agent} busy={Boolean(busy)} onAllow={() => onToggle(agent, true)} />
                        <div className="mt-auto flex items-center justify-between gap-sm border-t border-[var(--border-color)]/60 pt-md">
                            <span className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)]">
                                <MessageSquare className="h-3.5 w-3.5" /> flow_{agent.name.replace(/-/g, '_')}
                                {agent.last_run && <span>· used {ago(agent.last_run.finished_at)}</span>}
                            </span>
                            <span className="flex items-center gap-sm text-sm text-[var(--text-secondary)]">Use in chat
                                <ToggleSwitch active={agent.enabled} loading={busy === key} disabled={Boolean(busy) || errors.length > 0} onToggle={() => onToggle(agent, !agent.enabled)} />
                            </span>
                        </div>
                    </article>;
                })}
            </div>}
    </div>;
}
