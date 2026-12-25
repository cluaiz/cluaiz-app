import React from 'react';
import { ChevronDown, Square, X } from '../icon/lucide';
import { Button } from '../button';
import { Spinner } from '../feedback/Spinner';
import { ChatAgentAvatar } from './ChatAgentAvatar';
import { ChatAgentSteps } from './ChatAgentSteps';
import { ChatApprovalAsk, type ChatApprovalDecision } from './ChatApprovalCards';
import { ChatJobClock, ChatJobState, agentName, isJobRunning, jobsTitle, sortedJobs, type ChatJob } from './ChatJobCards';
import type { ToolCallData } from './ToolCallAccordion';
import { useOneQuestion } from './useOneQuestion';

export interface ChatAgentsMenuProps {
    jobs: ChatJob[];
    /** Opens an agent's profile. */
    onOpen?(id: string): void;
    onStop?(id: string): void;
    /** Called when the list is closed and all agents are finished. */
    onDismiss?(): void;
    onDecideApproval?: ChatApprovalDecision;
    allowInChat?: boolean;
    /** What an agent did until now, read when its row is opened and again while it works. */
    loadSteps?(id: string): Promise<ToolCallData[]>;
}

/** The steps of an open row are read again this often (ms) while the agent works. */
const EVERY_MS = 1500;
const small = 'ui-chat-icon shrink-0 cursor-pointer text-[var(--text-secondary)] hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)]';

function Steps({ job, load }: { job: ChatJob; load(id: string): Promise<ToolCallData[]> }) {
    const [steps, setSteps] = React.useState<ToolCallData[] | null>(null), [failed, setFailed] = React.useState(false), latest = React.useRef(load), running = isJobRunning(job.status);
    latest.current = load;
    React.useEffect(() => {
        let over = false, timer: ReturnType<typeof setTimeout> | undefined;
        const read = async () => {
            try { const list = await latest.current(job.id); if (!over) { setSteps(list); setFailed(false); } } catch { if (!over) setFailed(true); }
            if (!over && running) timer = setTimeout(() => void read(), EVERY_MS);
        };
        void read();
        return () => { over = true; clearTimeout(timer); };
    }, [job.id, running]);
    if (steps?.length) return <ChatAgentSteps steps={steps} />;
    return <p className="flex items-center gap-sm text-sm text-[var(--text-secondary)]">{failed ? 'Its steps could not be read.' : steps ? 'No steps yet.' : <><Spinner size="sm" aria-hidden="true" />Reading its steps</>}</p>;
}

/** One agent: picture and name on top, its task, what it does now; its steps when the row is open. `asks`: its question is the one that can be answered now. */
function AgentRow({ job, asks, onOpen, onStop, onDecideApproval, allowInChat, loadSteps }: { job: ChatJob; asks: boolean } & Omit<ChatAgentsMenuProps, 'jobs' | 'onDismiss'>) {
    const [open, setOpen] = React.useState(false), name = agentName(job), more = Boolean(loadSteps || onOpen);
    return <li data-chat-agent={job.status} className="py-sm border-t border-[var(--border-subtle)] first:border-t-0">
        <div className="flex items-start gap-xs">
            <Button variant="bare" type="button" disabled={!more} aria-expanded={more ? open : undefined} onClick={() => setOpen(value => !value)} aria-label={`${name}: ${job.title}`}
                className="flex-1 min-w-0 flex flex-col items-start gap-0.5 rounded-[var(--radius-md)] px-sm py-xs text-left cursor-pointer enabled:hover:bg-[var(--state-hover)] disabled:cursor-default disabled:opacity-100">
                <span className="w-full flex items-center gap-sm min-w-0">
                    <ChatAgentAvatar name={name} size="xs" status={job.status} />
                    <span className="flex-1 min-w-0 truncate text-sm font-semibold text-[var(--text-primary)]">{name}</span>
                    <ChatJobClock job={job} />
                    {more && <ChevronDown className={`w-3.5 h-3.5 shrink-0 text-[var(--text-secondary)] transition-transform duration-normal ${open ? 'rotate-180' : ''}`} aria-hidden="true" />}
                </span>
                <span className={`w-full text-xs text-[var(--text-secondary)] break-words ${open ? '' : 'truncate'}`}>{job.title}</span>
                <span className="w-full text-sm text-[var(--text-primary)] line-clamp-2 break-words">{job.status === 'working' ? job.step ? <><span className="text-[var(--text-secondary)]">Now: </span>{job.step}</> : 'Working' : job.status === 'failed' && job.step ? <><span className="text-[var(--text-secondary)]">Failed: </span>{job.step}</> : <ChatJobState status={job.status} />}</span>
            </Button>
            {isJobRunning(job.status) && onStop && <Button variant="bare" type="button" className={small} onClick={() => onStop(job.id)} title={`Stop ${name}`} aria-label={`Stop ${name}: ${job.title}`}><Square className="w-3 h-3 fill-current" /></Button>}
        </div>
        {asks && job.approval && onDecideApproval && <div className="px-sm pt-xs"><ChatApprovalAsk key={job.approval.id} approval={job.approval} onDecide={onDecideApproval} allowInChat={allowInChat} who={name} /></div>}
        {open && <div className="animate-slide-down flex flex-col items-start gap-sm px-sm pt-xs">
            {loadSteps && <div className="w-full pl-sm"><Steps job={job} load={loadSteps} /></div>}
            {onOpen && <Button variant="secondary" size="sm" type="button" onClick={() => onOpen(job.id)}>Open its conversation</Button>}
        </div>}
    </li>;
}

/**
 * The agents at work, as one item of the composer's tool row: their pictures and how many there are. It opens a list of who
 * does what now. It is there while an agent works, and until the list is closed after that. A question of an agent stands on
 * the message box as well (ChatJobCards), so it is seen without a click. Both ask the same one at a time (useOneQuestion): rows
 * move when an agent begins to wait, and a click must not reach another agent's question.
 */
export function ChatAgentsMenu({ jobs, onDismiss, onOpen, onDecideApproval, ...row }: ChatAgentsMenuProps) {
    const [open, setOpen] = React.useState(false), own = React.useRef<HTMLDivElement>(null), { job: asking, sure } = useOneQuestion(jobs),
        sorted = sortedJobs(jobs).sort((a, b) => Number(b === asking) - Number(a === asking)), running = jobs.filter(job => isJobRunning(job.status)), waits = running.some(job => job.status === 'waiting');
    const latest = React.useRef({ onDismiss, over: !running.length });
    latest.current = { onDismiss, over: !running.length };
    const close = React.useCallback(() => { setOpen(false); if (latest.current.over) latest.current.onDismiss?.(); }, []);
    React.useEffect(() => {
        if (!open) return;
        const away = (event: PointerEvent) => { if (!own.current?.contains(event.target as Node)) close(); };
        document.addEventListener('pointerdown', away);
        return () => document.removeEventListener('pointerdown', away);
    }, [open, close]);
    if (!jobs.length || (!running.length && !open)) return null;
    const count = running.length, title = jobsTitle(jobs);
    return <div ref={own} data-chat-agents className="min-w-0 shrink-0" onKeyDown={event => { if (event.key === 'Escape' && open) { event.preventDefault(); close(); own.current?.querySelector('button')?.focus(); } }}>
        <Button variant="bare" type="button" aria-expanded={open} title={title} aria-label={title} onClick={() => open ? close() : setOpen(true)}
            className={`ui-chat-chip font-medium cursor-pointer transition-colors ${open ? 'bg-[var(--bg-tertiary)]' : 'hover:bg-[var(--bg-tertiary)]'} text-[var(--text-primary)]`}>
            <span className="flex -space-x-1.5">{sorted.slice(0, 3).map((job, index) => <span key={job.id} className={`flex rounded-full ring-[1.5px] ring-[var(--bg-secondary)] ${index ? 'hidden @sm/chat:flex' : ''}`}><ChatAgentAvatar name={agentName(job)} size="2xs" /></span>)}</span>
            <span className="tabular-nums">{count}</span><span className="hidden @lg/chat:inline text-[var(--text-secondary)]">{count === 1 ? 'agent' : 'agents'}</span>
            {waits && <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-warning)]" aria-hidden="true" />}
        </Button>
        <span role="status" className="sr-only">{title}</span>
        {open && <div role="dialog" aria-label="Agents at work" className="ui-surface absolute bottom-full left-0 mb-sm z-dropdown w-[26rem] max-w-full max-h-[min(30rem,60vh)] flex flex-col">
            <div className="shrink-0 flex items-center gap-sm pl-lg pr-sm pt-xs"><span className="flex-1 truncate text-sm font-semibold text-[var(--text-primary)]">{title}</span>
                <Button variant="bare" type="button" className={small} onClick={close} title="Close" aria-label="Close the list of agents"><X className="w-4 h-4" /></Button></div>
            <ul className="min-h-0 overflow-y-auto custom-scrollbar px-sm pb-sm">{sorted.map(job => <AgentRow key={job.id} job={job} asks={job === asking} {...row} onDecideApproval={onDecideApproval && ((...answer) => sure() ? onDecideApproval(...answer) : undefined)} onOpen={onOpen && (id => { setOpen(false); onOpen(id); })} />)}</ul>
        </div>}
    </div>;
}
