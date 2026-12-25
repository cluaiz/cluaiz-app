import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronRight, Square } from '../icon/lucide';
import { Button } from '../button';
import { Badge } from '../display/Badge';
import { motionDuration, motionEase } from '../motion/tokens';
import { useReducedMotion } from '../motion/useReducedMotion';
import { MarkdownRenderer } from '../markdown';
import { ChatAgentAvatar } from './ChatAgentAvatar';
import { ChatApprovalAsk, type ChatApprovalDecision, type ChatPendingApproval } from './ChatApprovalCards';
import { callTime } from './ChatCallView';
import { ComposerAttachment, composerAttachmentIcon } from './ComposerAttachment';
import { useOneQuestion } from './useOneQuestion';

/** `waiting`: it needs the user's yes or no. */
export type ChatJobStatus = 'working' | 'waiting' | 'done' | 'failed' | 'stopped';

/** Something an agent made, such as a file or an automation. */
export interface ChatAgentMade { name: string; onOpen?(): void }

/** Work that an agent does beside the chat. */
export interface ChatJob {
    id: string;
    /** What it was asked to do. */
    title: string;
    /** The agent's own name. Its picture is drawn from it, so the same name has the same picture in every place. Default "Agent". */
    agent?: string;
    status: ChatJobStatus;
    /** What it does now, or why it failed. */
    step?: string;
    /** Start and end (ms), for the time. */
    startedAt?: number;
    endedAt?: number;
    /** The call it waits with. With onDecideApproval the question is asked in the agent's own tile. */
    approval?: ChatPendingApproval;
    /** What it made, on top of its profile. */
    made?: ChatAgentMade[];
}

/** An agent as a row of the chat, like a message of its own in a group chat. */
export interface ChatJobResult extends Partial<Pick<ChatJob, 'agent' | 'step' | 'startedAt' | 'endedAt'>> {
    title: string;
    status: ChatJobStatus;
    text: string;
    /** `start`: it was given the work, one quiet line. Default `result`: what it brought back. */
    part?: 'start' | 'result';
    /** A click opens the agent's profile. Without it a result opens in its place. */
    onOpen?(): void;
}

export const isJobRunning = (status: ChatJobStatus): boolean => status === 'working' || status === 'waiting';
export const agentName = (job: { agent?: string }): string => job.agent?.trim() || 'Agent';

const STATUS: Record<ChatJobStatus, string> = { working: 'Working', waiting: 'Needs your answer', done: 'Done', failed: 'Failed', stopped: 'Stopped' };
/** What needs the user comes first, what is over comes last; inside each the host's order stays. */
const PLACE: Record<ChatJobStatus, number> = { waiting: 0, working: 1, done: 2, failed: 2, stopped: 2 };

/** The state in words. The one that waits for the user is a badge, so it is seen first. */
export const ChatJobState = ({ status }: { status: ChatJobStatus }) => status === 'waiting' ? <Badge tone="warning" size="sm" className="text-[color-mix(in_oklab,var(--status-warning)_40%,var(--text-primary))]!">{STATUS.waiting}</Badge> : <>{STATUS[status]}</>;

/** Time since the start, or the whole time of a finished job. */
export function ChatJobClock({ job: { status, startedAt, endedAt } }: { job: Pick<ChatJob, 'status' | 'startedAt' | 'endedAt'> }) {
    const running = isJobRunning(status);
    const [now, setNow] = React.useState(Date.now);
    React.useEffect(() => {
        if (!running) return;
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [running]);
    return startedAt === undefined ? null
        : <span className="text-xs tabular-nums text-[var(--text-secondary)] shrink-0" aria-hidden="true">{callTime((running ? now : endedAt ?? startedAt) - startedAt)}</span>;
}

/** "2 agents working, 1 needs your answer", or how the finished ones ended. */
export function jobsTitle(jobs: ChatJob[]): string {
    const count = (status: ChatJobStatus) => jobs.filter(job => job.status === status).length;
    const working = count('working'), waiting = count('waiting');
    const agents = (n: number) => `${n} ${n === 1 ? 'agent' : 'agents'}`;
    if (working || waiting) return [working && `${agents(working)} working`, waiting && `${working ? waiting : agents(waiting)} ${waiting === 1 ? 'needs' : 'need'} your answer`].filter(Boolean).join(', ');
    return [count('done') && `${agents(count('done'))} done`, count('failed') && `${count('failed')} failed`, count('stopped') && `${count('stopped')} stopped`].filter(Boolean).join(', ');
}

/** What needs the user comes first, what is over comes last. */
export const sortedJobs = (jobs: ChatJob[]): ChatJob[] => [...jobs].sort((a, b) => PLACE[a.status] - PLACE[b.status]);

export interface ChatJobCardsProps {
    jobs: ChatJob[];
    /** A click on an agent: show its profile. */
    onOpen?(id: string): void;
    onStop?(id: string): void;
    /** Answers the call that an agent waits with (ChatJob.approval). */
    onDecideApproval?: ChatApprovalDecision;
    allowInChat?: boolean;
}

/**
 * The question of an agent, on top of the message box, so it is seen without a click. One at a time (useOneQuestion): the agent
 * that waits longest asks, and how many wait behind it is said. Everything else about the agents stands in ChatAgentsMenu.
 */
export function ChatJobCards({ jobs, onOpen, onStop, onDecideApproval, allowInChat }: ChatJobCardsProps) {
    const reduce = useReducedMotion(), { job, sure, behind } = useOneQuestion(onDecideApproval ? jobs : []), name = job && agentName(job);
    return <><span role="status" className="sr-only">{job && `${name} needs your answer`}</span><AnimatePresence initial={false}>{job && <motion.div key="question" data-chat-jobs data-chat-job={job.status} className="mx-5 -mb-[1px] relative overflow-hidden rounded-t-[var(--radius-lg)]"
        initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: reduce ? 0 : motionDuration.normal, ease: motionEase.standard }}>
        <ComposerAttachment below={<ChatApprovalAsk key={job.approval!.id} approval={job.approval!} onDecide={(...answer) => sure() ? onDecideApproval!(...answer) : undefined} allowInChat={allowInChat} who={name} />}
            actions={onStop && <Button variant="bare" type="button" className={composerAttachmentIcon} onClick={() => { if (sure()) onStop(job.id); }} title={`Stop ${name}`} aria-label={`Stop ${name}: ${job.title}`}><Square className="w-3 h-3 fill-current" /></Button>}>
            <Button variant="bare" type="button" disabled={!onOpen} onClick={() => onOpen?.(job.id)} title={`${name}: ${job.title}`} className="flex items-center gap-sm min-w-0 text-left cursor-pointer disabled:cursor-default disabled:opacity-100">
                <ChatAgentAvatar name={name!} size="xs" /><span className="truncate font-semibold text-[var(--text-primary)]">{name}</span><ChatJobState status="waiting" />
                {behind > 0 && <span className="shrink-0 text-xs text-[var(--text-secondary)]">{behind} more</span>}
            </Button>
        </ComposerAttachment>
    </motion.div>}</AnimatePresence></>;
}

/** A longer result is cut at first, and opens in its place. */
const LONG_TEXT = { letters: 900, lines: 14 };

/** What a quiet line says about the agent. */
const said = ({ part, status }: ChatJobResult) => status === 'stopped' ? 'Stopped' : part === 'start' ? 'Started' : status === 'waiting' ? 'Needs your answer' : 'Asked you';

/**
 * An agent in the chat: its picture and name on top, its task under them, and then, over the whole width, what it brings back.
 * That it started, asked something or was stopped has no text; what it does now stands in the list of agents. The top opens its profile.
 */
export function ChatJobResultCard({ job, renderText }: { job: ChatJobResult; renderText?(text: string): React.ReactNode }) {
    const [all, setAll] = React.useState(false), name = agentName(job), start = job.part === 'start', quiet = start || isJobRunning(job.status) || !job.text;
    const cut = !all && (job.text.length > LONG_TEXT.letters || job.text.split('\n').length > LONG_TEXT.lines);
    return <div {...start ? { 'data-chat-job-start': job.status } : { 'data-chat-job-result': job.status }} className="w-full flex flex-col gap-sm select-text">
        <Button variant="bare" type="button" disabled={!job.onOpen} onClick={job.onOpen} title={job.onOpen ? `Open ${name}` : undefined}
            className="group/agent w-full flex flex-col items-start gap-xs text-left cursor-pointer disabled:cursor-default disabled:opacity-100">
            <span className="w-full flex items-center gap-sm min-w-0">
                <ChatAgentAvatar name={name} size={quiet ? 'xs' : 'sm'} status={quiet ? undefined : job.status} />
                <span className="truncate text-base font-semibold text-[var(--text-primary)] group-enabled/agent:group-hover/agent:underline underline-offset-4">{name}</span>
                <span className="shrink-0 flex items-center gap-xs text-xs text-[var(--text-secondary)]">{quiet && job.status !== 'done' && job.status !== 'failed' ? said(job) : <ChatJobState status={job.status} />}{!quiet && <ChatJobClock job={job} />}</span>
                {job.onOpen && <ChevronRight className="ml-auto w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />}
            </span>
            <span className="text-sm text-[var(--text-secondary)] break-words line-clamp-2">{job.title}</span>
        </Button>
        {job.text && !start && <div className="w-full min-w-0 text-base text-[var(--text-primary)]">
            <div className={cut ? 'max-h-64 overflow-hidden [mask-image:linear-gradient(to_bottom,black_70%,transparent)]' : undefined}>{renderText ? renderText(job.text) : <MarkdownRenderer content={job.text} />}</div>
            {cut && <Button variant="bare" type="button" aria-expanded={false} onClick={() => setAll(true)} className="pt-xs text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer">Show all</Button>}
        </div>}
    </div>;
}
