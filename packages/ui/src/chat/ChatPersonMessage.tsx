import React from 'react';
import { AlertCircle, FileText, Lock, Sparkles } from '../icon/lucide';
import { Button } from '../button';
import { Avatar } from '../display/Avatar';
import { Spinner } from '../feedback/Spinner';
import { MessageBookmarkBadge } from './UserMessageBubble';
import type { ChatDelivery, ChatFormAnswer, ChatSender } from './ChatWindowMessages';
import { DELIVERY_SIGNS } from './deliverySigns';

/** The fields of a message in a chat between people. */
export interface ChatPersonFields {
    from?: ChatSender;
    delivery?: ChatDelivery;
    privateNote?: boolean;
    form?: ChatFormAnswer;
    system?: boolean;
    /** The row before has the same writer: no name again, and less space. */
    follows?: boolean;
}

export interface ChatPersonMessageProps extends ChatPersonFields {
    side: 'left' | 'right';
    text: string;
    /** The text of the AI, as Markdown. What people write is drawn as it was typed. */
    renderText(text: string): React.ReactNode;
    time?: string;
    /** The AI has begun, but there is no text yet. */
    waiting?: boolean;
    failed?: boolean;
    onRetry?(): void;
    bookmarked?: boolean;
    replyTo?: { from: string; text: string };
    reactions?: React.ReactNode;
    /** The files, over the text. */
    files?: React.ReactNode;
    selectable?: boolean;
    onContextMenu?(event: React.MouseEvent): void;
    onMouseUp?(): void;
}

const WHO = { visitor: 'Visitor', ai: 'AI', team: 'Team' };
const LOOK = {
    visitor: 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]',
    ai: 'border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-primary)]',
    team: 'bg-[var(--chat-bubble-bg-my)] text-[var(--chat-bubble-fg-my)]',
    note: 'border border-dashed border-[var(--text-muted)] text-[var(--text-primary)]',
};
const quiet = 'flex items-center gap-xs px-xs text-xs text-[var(--text-secondary)]';

function Delivery({ state }: { state: ChatDelivery }) {
    const [Icon, word] = DELIVERY_SIGNS[state];
    return <span className="flex items-center gap-0.5" title={word}><Icon size={13} aria-hidden="true" /><span className={state === 'read' ? '' : 'sr-only'}>{word}</span></span>;
}

/** The somebody-writes sign: a bubble with three dots on the left. */
export function ChatTypingSign({ from }: { from: ChatSender }) {
    const label = `${from.name || WHO[from.kind]} is typing`;
    return <div data-chat-typing={from.kind} className="flex w-full animate-pop"><span className={`flex items-center rounded-[var(--radius-lg)] rounded-tl-none px-md py-md ${LOOK.visitor}`} title={label}>
        <Spinner variant="dots" size="sm" className="text-[var(--text-secondary)]" aria-label={label} /></span></div>;
}

/** One message of a chat between people, such as a website visitor and a team. ChatMessageBubble draws it in its row, so the menu, search and selection are those of each other message. */
export function ChatPersonMessage(p: ChatPersonMessageProps) {
    const { side, text, from, privateNote, form, follows } = p, kind = from?.kind ?? (side === 'left' ? 'visitor' : 'team'), right = side === 'right';
    if (p.system) return <p data-chat-system className="m-0 self-center max-w-[92%] px-md text-center text-sm text-[var(--text-secondary)] break-words select-text" onContextMenu={p.onContextMenu} onMouseUp={p.onMouseUp}>{text}</p>;
    const name = from?.name || WHO[kind], named = privateNote || !follows && Boolean(from?.name || kind === 'ai');
    const body = 'max-w-full min-w-0 rounded-[var(--radius-lg)] px-md py-sm';
    return <div data-chat-from={kind} onContextMenu={p.onContextMenu}
        className={`flex min-w-0 w-fit max-w-[92%] @lg/chat:max-w-[85%] @2xl/chat:max-w-[75%] flex-col gap-xs select-text ${right ? 'items-end' : 'items-start'} ${follows ? '-mt-sm' : ''}`}>
        {named ? <span className={quiet}>
            {privateNote ? <Lock size={12} aria-hidden="true" /> : from?.picture ? <Avatar name={from.name} picture={from.picture} size="2xs" /> : kind === 'ai' ? <Sparkles size={12} aria-hidden="true" /> : null}
            <span className="min-w-0 break-words">{privateNote ? `Private note${from?.name ? `, ${from.name}` : ''}` : name}</span>
        </span> : <span className="sr-only">{name}</span>}
        {p.files}
        {form ? <section data-chat-form aria-label={`Form: ${form.title}`} className={`${body} w-96 border border-[var(--border-color)] py-md! text-[var(--text-primary)]`} onMouseUp={p.onMouseUp}>
            <h4 className="m-0 mb-sm flex items-start gap-sm text-sm font-semibold"><FileText size={14} className="mt-0.5 shrink-0" aria-hidden="true" /><span className="min-w-0 break-words">Sent the form “{form.title}”</span></h4>
            <dl className="m-0 grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-md gap-y-sm text-sm">{form.rows.map((row, at) => <React.Fragment key={at}>
                <dt className="break-words text-[var(--text-secondary)]">{row.label}</dt><dd dir="auto" className="m-0 whitespace-pre-wrap break-words">{row.value.trim() || <span className="text-[var(--text-secondary)]">No answer</span>}</dd></React.Fragment>)}</dl>
        </section> : (text || p.waiting) && <div className={`${body} ${LOOK[privateNote ? 'note' : kind]} ${right ? 'rounded-tr-none' : 'rounded-tl-none'} ${p.selectable ? 'cursor-pointer' : ''}`}>
            {p.replyTo?.text && <div className="mb-sm rounded-[var(--radius-md)] bg-[color-mix(in_srgb,currentColor_12%,transparent)] px-sm py-xs text-xs"><div className="font-semibold">{p.replyTo.from}</div><div className="line-clamp-2">{p.replyTo.text}</div></div>}
            {text ? <div dir="auto" data-speech-root onMouseUp={p.onMouseUp} className="min-w-0 break-words [overflow-wrap:anywhere] leading-relaxed" style={{ fontSize: 'var(--chat-bubble-font-size, 14px)' }}>
                {kind === 'ai' && !privateNote ? p.renderText(text) : <span className="whitespace-pre-wrap">{text}</span>}</div>
                : <Spinner variant="dots" size="sm" className="py-xs text-[var(--text-secondary)]" aria-label={`${name} is typing`} />}
        </div>}
        <span className={`${quiet} flex-wrap`}>
            {p.reactions}{p.bookmarked && <MessageBookmarkBadge />}
            {p.failed ? <><span className="flex items-center gap-xs text-[var(--status-error)]"><AlertCircle size={13} aria-hidden="true" />Not sent</span>{p.onRetry && <Button variant="bare" type="button" className="cursor-pointer rounded-sm font-semibold text-[var(--text-primary)] underline underline-offset-2" onClick={event => { event.stopPropagation(); p.onRetry?.(); }}>Try again</Button>}</> : <>
                {p.time && <span className="tabular-nums">{p.time}</span>}{p.delivery && <Delivery state={p.delivery} />}</>}
        </span>
    </div>;
}
