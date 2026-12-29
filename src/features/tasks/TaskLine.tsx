import { useEffect, useRef, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Checkbox } from '@cluaiz/ui/choice';
import { Badge, type BadgeProps } from '@cluaiz/ui/display';
import { Tooltip } from '@cluaiz/ui/feedback';
import { Bot } from '@cluaiz/ui/icon';
import { Loader2, MessageSquare, ShieldCheck, Workflow } from '@cluaiz/ui/icon/lucide';
import { openHistory } from '../automation/chat/agentsChats';
import { openChat } from '../chat/origins/openChat';
import { addDays, dayOf, dayWords, timeWords } from './days';
import { answer, canStop, complete, moveTo, runAgain, stop } from './taskActions';
import { TaskForm } from './TaskForm';
import { useTaskFocus } from './taskNavigation';
import { useTasksStore } from './tasksStore';
import type { TaskKind, TaskRow, TaskState } from './taskRows';

export const KINDS: Record<TaskKind, { icon?: typeof Workflow; word: string; many: string }> = {
    mine: { word: 'My task', many: 'My tasks' }, automation: { icon: Workflow, word: 'Automation', many: 'Automations' },
    agent: { icon: Bot as unknown as typeof Workflow, word: 'Agent', many: 'Agents' }, question: { icon: ShieldCheck, word: 'Question', many: 'Questions' },
};
/** An own task says it with its box; the others with one word, the same as on the pages of the automations */
const ENDS: Partial<Record<TaskState, { word: string; tone: BadgeProps['tone'] }>> = {
    done: { word: 'Worked', tone: 'success' }, failed: { word: 'Failed', tone: 'danger' }, stopped: { word: 'Stopped', tone: 'neutral' }, missed: { word: 'Did not run', tone: 'warning' },
};

/** The day and the time in the words of a row; `plain`: a heading over it says the day already */
function whenOf(row: TaskRow, plain: boolean, today: string): string {
    if (!row.day) return '';
    const time = row.time ? timeWords(row.time) : '';
    return plain ? time : [dayWords(row.day, today), time].filter(Boolean).join(', ');
}

export interface TaskLineProps {
    row: TaskRow;
    /** The name of its project or Personal; left out inside a project */
    place?: string;
    now: number;
    /** A heading over the row says its day */
    dayKnown?: boolean;
    editing?: boolean;
    onEditingChange?: (open: boolean) => void;
}

/** One line: what, when, whose, and what can be done with it. A click on an own task opens it for changes in its place. */
export function TaskLine({ row, place, now, dayKnown = false, editing, onEditingChange }: TaskLineProps) {
    const [localOpen, setLocalOpen] = useState(false), [busy, setBusy] = useState(false), line = useRef<HTMLLIElement>(null);
    const open = editing ?? localOpen;
    const setOpen = (next: boolean) => { if (onEditingChange) onEditingChange(next); else setLocalOpen(next); };
    const cooling = useTasksStore(state => state.approvalCooldown);
    const focus = useTaskFocus(state => state.id), today = dayOf(now), { kind, state, todo } = row;
    useEffect(() => {
        if (!todo || focus !== todo.id || state === 'done') return;
        useTaskFocus.setState({ id: null });
        if (onEditingChange) onEditingChange(true); else setLocalOpen(true);
        line.current?.scrollIntoView({ block: 'center' });
    }, [focus, todo, state, onEditingChange]);
    const run = async (work: Promise<unknown>) => { setBusy(true); await work; setBusy(false); };
    const mine = kind === 'mine', done = state === 'done', Icon = KINDS[kind].icon, asked = kind === 'question', end = mine ? undefined : ENDS[state];
    const request = row.question?.target ?? (row.job?.approval ? JSON.stringify(row.job.approval.parameters ?? {}) : undefined), canAnswer = asked && Boolean(row.question || row.job?.approval);
    const flow = row.flow, toFlow = flow && (() => void openHistory(flow)), toChat = row.chat && (() => void openChat(row.chat!));
    const act = mine ? todo && (() => setOpen(!open)) : asked && request ? () => setOpen(!open) : toFlow || toChat || undefined;
    const when = asked ? '' : whenOf(row, dayKnown, today);
    const about = [place, asked ? flow && `Asked by ${flow.name}` : undefined, row.repeat, row.times! > 1 && (mine ? `${row.times} days not done` : `${row.times} times today`)].filter(Boolean).join(' · ');
    if (open && mine && todo) return <li ref={line} className="rounded-[var(--radius-lg)] bg-[var(--bg-secondary)]"><TaskForm row={row} onDone={() => setOpen(false)} /></li>;
    return <li ref={line} data-task={row.key} data-state={state} aria-busy={busy || undefined} className="group rounded-[var(--radius-md)] px-sm py-sm transition-colors hover:bg-[var(--state-hover)]">
        <div className="flex items-start gap-md max-sm:flex-wrap max-sm:gap-y-sm">
            <span className="grid h-5 w-5 shrink-0 place-items-center text-[var(--text-secondary)]">{mine
                // The label takes the click: the box itself is only drawn over the real one
                ? <label className="-m-2 grid cursor-pointer p-2"><Checkbox checked={done} disabled={busy || !todo} aria-label={done ? `Not done: ${row.title}` : `Done: ${row.title}`} onChange={() => void run(complete(row, !done))} /></label>
                : <Tooltip title={KINDS[kind].word} position="right">{state === 'running' ? <Loader2 size={16} aria-label={`${KINDS[kind].word}, running`} className="animate-spin text-[var(--accent-color)] motion-reduce:animate-none" />
                    : Icon && <Icon size={16} aria-label={KINDS[kind].word} className={asked ? 'text-[var(--status-warning)]' : undefined} />}</Tooltip>}</span>
            <div className="min-w-0 flex-1 max-sm:basis-[calc(100%-3rem)]">
                <Button variant="bare" type="button" disabled={!act} onClick={act} aria-expanded={mine || (asked && request) ? open : undefined}
                    className={`block max-w-full text-left text-base leading-5 [overflow-wrap:anywhere] disabled:opacity-100 ${done && mine ? 'text-[var(--text-muted)] line-through' : 'text-[var(--text-primary)]'} ${act ? 'cursor-pointer hover:underline' : ''}`}>{row.title}</Button>
                {about && <p className="mt-0.5 truncate text-sm text-[var(--text-secondary)]">{about}</p>}
                {row.text && <p className={`mt-0.5 line-clamp-2 text-sm [overflow-wrap:anywhere] ${state === 'failed' ? 'text-[var(--status-error)]' : 'text-[var(--text-secondary)]'}`} title={row.text}>{row.text}</p>}
                {open && asked && request && <pre className="mt-sm max-h-48 overflow-auto whitespace-pre-wrap rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] p-sm font-mono text-xs text-[var(--text-primary)] [overflow-wrap:anywhere]">{request}</pre>}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-sm max-sm:ml-9">
                {end && <Badge size="sm" dot tone={end.tone}>{end.word}</Badge>}
                {when && <time className={`text-sm tabular-nums ${state === 'late' ? 'text-[var(--status-error)]' : 'text-[var(--text-secondary)]'}`}>{when}</time>}
                {toChat && !(kind === 'agent') && <Tooltip title="Open its chat" position="bottom"><Button variant="ghost" size="icon" type="button" aria-label={`Open the chat of ${row.title}`} onClick={toChat}><MessageSquare size={14} /></Button></Tooltip>}
                {state === 'late' && row.day !== today && todo && <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(moveTo(row, today, null))}>Move to today</Button>}
                {state === 'late' && row.day === today && todo && <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(moveTo(row, addDays(today, 1), row.time ?? null))}>Tomorrow</Button>}
                {(state === 'failed' || state === 'missed') && flow && <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(runAgain(row))}>{state === 'missed' ? 'Run now' : 'Run again'}</Button>}
                {canStop(row) && <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(stop(row))}>Stop</Button>}
                {canAnswer ? <><Button size="sm" variant="outline" disabled={busy || cooling} onClick={() => void run(answer(row, false))}>Deny</Button>
                    <Button size="sm" disabled={busy || cooling} onClick={() => void run(answer(row, true))}>Approve</Button></> : asked && toFlow && <Button size="sm" variant="outline" onClick={toFlow}>Open</Button>}
            </div>
        </div>
    </li>;
}
