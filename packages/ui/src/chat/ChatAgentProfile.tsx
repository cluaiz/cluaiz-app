import React from 'react';
import { motion } from 'framer-motion';
import { FileText, X } from '../icon/lucide';
import { Button } from '../button';
import { IconButton } from '../button/IconButton';
import { Spinner } from '../feedback/Spinner';
import { motionDuration, motionEase } from '../motion/tokens';
import { useReducedMotion } from '../motion/useReducedMotion';
import { Drawer } from '../overlay/Drawer';
import { MarkdownRenderer } from '../markdown';
import { ChatAgentAvatar } from './ChatAgentAvatar';
import { ChatAgentSteps } from './ChatAgentSteps';
import { ChatCallBar, type ChatCall } from './ChatCallView';
import type { ChatApprovalDecision, ChatPendingApproval } from './ChatApprovalCards';
import { ChatJobClock, ChatJobState, agentName, isJobRunning, type ChatJob } from './ChatJobCards';
import { ChatWindow } from './ChatWindow';
import type { ChatWindowComposerProps } from './ChatWindowComposer';
import { ChatWindowMessageView, type ChatWindowMessage, type ChatWindowMessageRenderers } from './ChatWindowMessages';

export interface ChatAgentProfileProps extends Pick<ChatWindowMessageRenderers, 'renderMarkdown'> {
    job: ChatJob;
    /** The agent's own conversation. */
    messages: ChatWindowMessage[];
    onClose(): void;
    /** Gives the agent more work. What is written while it works waits for its end. */
    onSend?: ChatWindowComposerProps['onSend'];
    onStop?(): void;
    /** Calls of this agent that wait for a yes or no. Default: job.approval. */
    approvals?: ChatPendingApproval[];
    onDecideApproval?: ChatApprovalDecision;
    /** Why the agent failed, or why its conversation cannot be read. */
    notice?: string | null;
    /** The voice call of the chat. Where the profile covers the chat, the call stays in reach in a slim row. */
    call?: ChatCall;
}

/** The chat and the profile together need this width (px) to stand side by side. It turns back a little later, so a window near the limit does not jump. */
const BESIDE = { from: 880, until: 820 };

/** The answer of an agent: its steps in plain words, then its text. */
function AgentAnswer({ message, renderMarkdown }: { message: ChatWindowMessage } & Pick<ChatAgentProfileProps, 'renderMarkdown'>) {
    const steps = message.toolCalls ?? [], thinks = message.streaming && !message.text && !steps.some(step => step.status === 'running');
    return <div className="w-full my-sm flex flex-col gap-md text-base text-[var(--text-primary)] select-text">
        {(steps.length > 0 || thinks) && <div>
            {steps.length > 0 && <ChatAgentSteps steps={steps} />}
            {thinks && <p className="flex items-center gap-sm -mx-sm px-sm py-1.5 rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] font-medium"><span className="w-5 flex justify-center"><Spinner size="sm" className="text-[var(--accent-color)]" aria-hidden="true" /></span>Thinking</p>}
        </div>}
        {message.text && (renderMarkdown ? renderMarkdown(message.text, message) : <MarkdownRenderer content={message.text} />)}
    </div>;
}

const made = (name: string) => <><FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /><span className="truncate">{name}</span></>;

function Profile({ job, messages, onClose, onSend, onStop, approvals, onDecideApproval, notice, renderMarkdown }: ChatAgentProfileProps) {
    const name = agentName(job), running = isJobRunning(job.status);
    // The task stands on top already
    const talk = messages[0]?.role === 'user' && messages[0].text.trim() === job.title.trim() ? messages.slice(1) : messages;
    return <>
        <header className="shrink-0 flex flex-col gap-md p-lg bg-[var(--bg-secondary)]">
            <div className="flex items-center gap-lg">
                <ChatAgentAvatar name={name} status={job.status} size="lg" />
                <div className="flex-1 min-w-0">
                    <h2 className="truncate text-xl font-semibold text-[var(--text-primary)]" title={name}>{name}</h2>
                    <p className="flex items-center gap-xs text-sm text-[var(--text-secondary)]"><ChatJobState status={job.status} />{job.startedAt !== undefined && <span aria-hidden="true">·</span>}<ChatJobClock job={job} /></p>
                </div>
                <IconButton size="sm" className="self-start" aria-label={`Close ${name}`} onClick={onClose}><X aria-hidden="true" /></IconButton>
            </div>
            <p className="text-base text-[var(--text-primary)] break-words line-clamp-3" title={job.title}>{job.title}</p>
            {job.made && job.made.length > 0 && <ul aria-label={`Made by ${name}`} className="flex flex-wrap gap-xs">{job.made.map((item, index) => <li key={index} className="max-w-full">
                {item.onOpen ? <Button variant="secondary" size="sm" type="button" className="max-w-full" onClick={item.onOpen} title={`Open ${item.name}`}>{made(item.name)}</Button>
                    : <span title={item.name} className="flex items-center gap-xs max-w-full rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] px-md py-xs text-sm text-[var(--text-primary)]">{made(item.name)}</span>}
            </li>)}</ul>}
            {notice && <p role="alert" className="rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] px-md py-sm text-sm text-[var(--text-primary)] break-words">{notice}</p>}
        </header>
        <ChatWindow className="flex-1 min-h-0" showHeader={false} showContext={false} showMinimap={false} showSpeaker={false}
            showAttach={false} showSettings={false} showApproval={false} showEffort={false} showVoice={false} textOnly
            placeholder={`Give ${name} more work`}
            messages={talk} streaming={running} showEmptyState={false} renderMarkdown={renderMarkdown}
            renderMessage={(message, index, row) => message.role === 'user' ? <ChatWindowMessageView message={message} index={index} row={row} renderMarkdown={renderMarkdown} />
                : <AgentAnswer message={message} renderMarkdown={renderMarkdown} />}
            pendingApprovals={approvals ?? (job.approval && [job.approval])} approvalFrom={name} onDecideApproval={onDecideApproval} onStop={onStop} onSend={onSend} />
    </>;
}

/**
 * One agent's profile: its picture, name, state and task, what it made, its steps in plain words, and a box to give it more work.
 * Put it directly after the chat in the same flex row. With enough room it is a panel beside the chat, and the chat and its
 * call stay in use; in a narrow window it is a Drawer.
 */
export function ChatAgentProfile(props: ChatAgentProfileProps) {
    const { job, onClose } = props, name = agentName(job);
    const reduce = useReducedMotion(), place = React.useRef<HTMLSpanElement>(null), panel = React.useRef<HTMLElement>(null);
    const [beside, setBeside] = React.useState<boolean | null>(null);
    React.useLayoutEffect(() => {
        const chat = place.current?.previousElementSibling;
        if (!chat) { setBeside(false); return; }
        const measure = () => {
            const width = chat.getBoundingClientRect().width + (panel.current?.offsetWidth ?? 0);
            setBeside(now => width >= (now ? BESIDE.until : BESIDE.from));
        };
        measure();
        const watch = new ResizeObserver(measure);
        watch.observe(chat);
        return () => watch.disconnect();
    }, []);
    // The keyboard goes into the panel and, when it closes, back to what opened it. The Drawer does this itself
    React.useEffect(() => {
        if (!beside) return;
        const from = document.activeElement as HTMLElement | null, own = panel.current;
        own?.focus({ preventScroll: true });
        return () => { if (from?.isConnected && (own?.contains(document.activeElement) || document.activeElement === document.body)) from.focus({ preventScroll: true }); };
    }, [beside, job.id]);
    return <>
        <span ref={place} hidden />
        {beside === true && <motion.aside ref={panel} data-agent-profile="beside" aria-label={`${name}: ${job.title}`} tabIndex={-1}
            onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented) { event.stopPropagation(); onClose(); } }}
            initial={reduce ? false : { opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: motionDuration.normal, ease: motionEase.standard }}
            className="shrink-0 w-md h-full min-h-0 flex flex-col overflow-hidden outline-none border-l border-[var(--border-color)] bg-[var(--bg-primary)]"><Profile key={job.id} {...props} /></motion.aside>}
        {beside === false && <Drawer open onClose={onClose} size="lg" showClose={false} aria-label={`${name}: ${job.title}`}
            className="[&>.ui-drawer-body]:p-0! [&>.ui-drawer-body]:flex [&>.ui-drawer-body]:flex-col [&>.ui-drawer-body]:bg-[var(--bg-primary)]">{props.call && <ChatCallBar call={props.call} />}<Profile key={job.id} {...props} /></Drawer>}
    </>;
}
