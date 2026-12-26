import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Square, X } from '../icon/lucide';
import { Button } from '../button';
import { Spinner } from '../feedback/Spinner';
import { Tooltip } from '../feedback/Tooltip';
import { motionDuration, motionEase } from '../motion/tokens';
import { useReducedMotion } from '../motion/useReducedMotion';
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
    onDecideApproval?: ChatApprovalDecision;
    allowInChat?: boolean;
    /** What an agent did until now, read when its row is opened and again while it works. */
    loadSteps?(id: string): Promise<ToolCallData[]>;
}

/** The steps of an open row are read again this often (ms) while the agent works. */
const EVERY_MS = 1500;
/** So many faces stand in the tool row, and so many names in the hover card. The rest is a number. */
const FACES = 3, NAMES = 5;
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

/** One agent: picture, name, state and time on top, its task, what it does now or why it failed; its steps when the row is open. `asks`: its question is the one that can be answered now. */
function AgentRow({ job, asks, onOpen, onStop, onDecideApproval, allowInChat, loadSteps }: { job: ChatJob; asks: boolean } & Omit<ChatAgentsMenuProps, 'jobs'>) {
    const [open, setOpen] = React.useState(false), name = agentName(job), more = Boolean(loadSteps || onOpen);
    return <li data-chat-agent={job.status} className="py-sm border-t border-[var(--border-subtle)] first:border-t-0">
        <div className="flex items-start gap-xs">
            <Button variant="bare" type="button" disabled={!more} aria-expanded={more ? open : undefined} onClick={() => setOpen(value => !value)} aria-label={`${name}: ${job.title}`}
                className="flex-1 min-w-0 flex flex-col items-start gap-0.5 rounded-[var(--radius-md)] px-sm py-xs text-left cursor-pointer enabled:hover:bg-[var(--state-hover)] disabled:cursor-default disabled:opacity-100">
                <span className="w-full flex items-start gap-sm min-w-0">
                    <ChatAgentAvatar name={name} size="xs" status={job.status} quiet />
                    <span className="flex-1 min-w-0 flex flex-col gap-0.5 pt-0.5">
                        <span className="flex items-baseline gap-sm">
                            <span className="flex-1 min-w-0 break-words text-base font-semibold text-[var(--text-primary)]">{name}</span>
                            <span className="shrink-0 flex items-baseline gap-xs text-xs text-[var(--text-secondary)]"><ChatJobState status={job.status} />{job.startedAt !== undefined && <span aria-hidden="true">·</span>}<ChatJobClock job={job} /></span>
                        </span>
                        {job.title.trim() !== name && <span className={`text-sm text-[var(--text-secondary)] break-words ${open ? '' : 'line-clamp-2'}`}>{job.title}</span>}
                        {job.step && (job.status === 'working' || job.status === 'failed') && <span className={`text-sm text-[var(--text-primary)] break-words ${open ? '' : 'line-clamp-2'}`}>{job.step}</span>}
                    </span>
                    {more && <ChevronDown className={`mt-1 w-3.5 h-3.5 shrink-0 text-[var(--text-secondary)] transition-transform duration-normal ${open ? 'rotate-180' : ''}`} aria-hidden="true" />}
                </span>
            </Button>
            {isJobRunning(job.status) && onStop && <Button variant="bare" type="button" className={small} onClick={() => onStop(job.id)} title={`Stop ${name}`} aria-label={`Stop ${name}: ${job.title}`}><Square className="w-3! h-3! fill-current" /></Button>}
        </div>
        {asks && job.approval && onDecideApproval && <div className="px-sm pt-xs"><ChatApprovalAsk key={job.approval.id} approval={job.approval} onDecide={onDecideApproval} allowInChat={allowInChat} who={name} /></div>}
        {open && <div className="animate-slide-down flex flex-col items-start gap-sm px-sm pt-xs">
            {loadSteps && <div className="w-full pl-sm"><Steps job={job} load={loadSteps} /></div>}
            {onOpen && <Button variant="secondary" size="sm" type="button" onClick={() => onOpen(job.id)}>Open its conversation</Button>}
        </div>}
    </li>;
}

/** The gap between two faces is cut out of the lower one, so it has the colour of whatever lies behind, in each theme and under the pointer. */
const CUT = 'radial-gradient(circle at calc(100% + 0.375rem) 50%, transparent 0.84375rem, #000 0.875rem)';
/** The same around the dot. */
const DOT_CUT = 'radial-gradient(circle at calc(100% - 0.125rem) 0.125rem, transparent 0.34375rem, #000 0.375rem)';
const place = 'relative flex w-6 h-6 shrink-0 rounded-full not-first:-ml-[0.375rem]';

/** The faces in a stack, each one on the one before, and the number of the others on the face of the next one, as the last circle. Who works comes first and has a turning ring; a dot says that something failed. */
function Faces({ jobs }: { jobs: ChatJob[] }) {
    const reduce = useReducedMotion(), shown = jobs.slice(0, FACES), more = jobs.length - shown.length, calm = !jobs.some(job => isJobRunning(job.status)), failed = jobs.some(job => job.status === 'failed');
    const come = { initial: { opacity: 0, scale: 0.8 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.8 }, transition: { duration: reduce ? 0 : motionDuration.normal, ease: motionEase.standard } };
    return <span className="relative flex">
        <span className={`isolate flex transition-[filter] duration-slow ${calm ? 'saturate-60' : ''}`} style={failed ? { maskImage: DOT_CUT } : undefined}><AnimatePresence initial={false}>
            {shown.map((job, at) => <motion.span key={job.id} {...come} className={place} style={at < shown.length - 1 || more ? { maskImage: CUT } : undefined}><ChatAgentAvatar name={agentName(job)} size="xs" status={job.status} quiet /></motion.span>)}
            {more > 0 && <motion.span key="more" {...come} className={place}><ChatAgentAvatar name={agentName(jobs[FACES])} size="xs" quiet over={more > 99 ? '99+' : `+${more}`} /></motion.span>}
        </AnimatePresence></span>
        {failed && <span data-agents-failed aria-hidden="true" className="absolute -right-0.5 -top-0.5 w-2 h-2 rounded-full bg-[var(--status-error)]" />}
    </span>;
}

/** Who the agents are and how each one stands, for the hover card. */
const Names = ({ jobs }: { jobs: ChatJob[] }) => <span className="mt-xs flex w-56 min-w-full flex-col gap-xs text-xs">
    {jobs.slice(0, NAMES).map(job => <span key={job.id} className="flex items-center gap-sm">
        <ChatAgentAvatar name={agentName(job)} size="2xs" status={job.status} quiet /><span className="flex-1 min-w-0 break-words leading-snug text-[var(--text-primary)]">{agentName(job)}</span><span className="shrink-0 text-[var(--text-secondary)]">{job.status === 'waiting' ? 'Needs your answer' : <ChatJobState status={job.status} />}</span>
    </span>)}
    {jobs.length > NAMES && <span className="text-[var(--text-secondary)]">+{jobs.length - NAMES} more</span>}
</span>;

/**
 * The agents of a chat, as one item of the composer's tool row: a stack of at most three clear faces and the
 * next one under the number of the others. The pointer or the keyboard on it names them; a click opens the list of who does what, or did it. It stays when their work is over, so what they did can be read later. A question of an agent stands on
 * the message box as well (ChatJobCards), so it is seen without a click. Both ask the same one at a time (useOneQuestion): rows
 * move when an agent begins to wait, and a click must not reach another agent's question.
 */
export function ChatAgentsMenu({ jobs, onOpen, onDecideApproval, ...row }: ChatAgentsMenuProps) {
    const [open, setOpen] = React.useState(false), own = React.useRef<HTMLDivElement>(null), { job: asking, sure } = useOneQuestion(jobs),
        sorted = sortedJobs(jobs).sort((a, b) => Number(b === asking) - Number(a === asking));
    const close = () => setOpen(false);
    React.useEffect(() => {
        if (!open) return;
        const away = (event: PointerEvent) => { if (!own.current?.contains(event.target as Node)) setOpen(false); };
        document.addEventListener('pointerdown', away);
        return () => document.removeEventListener('pointerdown', away);
    }, [open]);
    if (!jobs.length) return null;
    const title = jobsTitle(jobs);
    return <div ref={own} data-chat-agents className="min-w-0 shrink-0" onKeyDown={event => { if (event.key === 'Escape' && open) { event.preventDefault(); close(); own.current?.querySelector('button')?.focus(); } }}>
        <Tooltip title={jobsTitle(jobs, true)} subtitle={<Names jobs={sorted} />} disabled={open} showOnFocus delay={150}>
            <Button variant="bare" type="button" aria-expanded={open} aria-label={title} onClick={() => setOpen(!open)}
                className={`ui-chat-chip px-0.5! rounded-full! cursor-pointer transition-colors ${open ? 'bg-[var(--state-selected)]' : 'hover:bg-[var(--state-hover)]'}`}>
                <Faces jobs={sorted} />
            </Button>
        </Tooltip>
        <span role="status" className="sr-only">{title}</span>
        {open && <div role="dialog" aria-label="Agents of this chat" className="ui-surface absolute bottom-full left-0 mb-sm z-dropdown w-[26rem] max-w-full max-h-[min(30rem,60vh)] flex flex-col">
            <div className="shrink-0 flex items-center gap-sm pl-lg pr-sm pt-xs"><span className="flex-1 min-w-0 text-sm font-semibold text-[var(--text-primary)]">{jobsTitle(jobs, true)}</span>
                <Button variant="bare" type="button" className={small} onClick={close} title="Close" aria-label="Close the list of agents"><X className="w-4 h-4" /></Button></div>
            <ul className="min-h-0 overflow-y-auto custom-scrollbar px-sm pb-sm">{sorted.map(job => <AgentRow key={job.id} job={job} asks={job === asking} {...row} onDecideApproval={onDecideApproval && ((...answer) => sure() ? onDecideApproval(...answer) : undefined)} onOpen={onOpen && (id => { setOpen(false); onOpen(id); })} />)}</ul>
        </div>}
    </div>;
}
