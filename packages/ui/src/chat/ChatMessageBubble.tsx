import React from 'react';
import { Volume2, VolumeX } from '../icon/lucide';
import { Button } from '../button';
import { Checkbox } from '../choice/Checkbox';
import { LottieEmoji, EmojiMeta } from '../emoji';
import { AssistantMessage, AssistantMessageFooter, AssistantMessageText } from './AssistantMessage';
import { AttachmentStagingDeck, type AttachmentPreviewAsset, type StagedAttachment } from './AttachmentStagingDeck';
import { ChatErrorCard } from './ChatErrorCard';
import { ChatPersonMessage, type ChatPersonFields } from './ChatPersonMessage';
import { CollapsibleUserMessage } from './CollapsibleUserMessage';
import { formatDisplayTime, formatSecondsOnly, getEmojiCodepoint } from './formatters';
import type { MessageTelemetryProps } from './MessageTelemetry';
import { SourcesList, type ToolSource } from './SourcesList';
import { ThoughtProcessCard } from './ThoughtProcessCard';
import { ToolCallAccordion, type ToolCallData } from './ToolCallAccordion';
import { MessageBookmarkBadge, UserMessageBubble } from './UserMessageBubble';
import { WaitingIndicator } from './WaitingIndicator';

/** With `from`, `form` or `system` it is a message between people (ChatPersonMessage). Without them nothing of it is drawn. */
export interface ChatMessageBubbleProps extends ChatPersonFields {
    id?: string;
    index: number;
    role: 'user' | 'assistant';
    text: string;
    /** Raw time ("14:05:22" or an ISO date); drawn as HH:mm. */
    time?: string;
    bookmarked?: boolean;
    replyTo?: { from: string; text: string };
    /** Reaction emojis, animated (Lottie) when the emoji has an animation. */
    reactions?: string[];

    /** Selection mode: a checkbox before the message; a click toggles it. */
    selectable?: boolean;
    selected?: boolean;
    onToggleSelect?(): void;
    onContextMenu?(event: React.MouseEvent, index: number): void;
    /** Text selected in the message (the App's reply-to-selection bar). */
    onMouseUp?(): void;

    /** User message: the files, drawn as the same deck the composer stages them in. */
    attachments?: StagedAttachment[];
    onPreviewAttachment?(asset: AttachmentPreviewAsset): void;
    /** User message text; default plain text with line breaks. The App draws Markdown and `@[path]` chips. */
    renderUserText?(text: string): React.ReactNode;

    /** Answer parts, in order. `before` comes first (the App's model load steps). */
    before?: React.ReactNode;
    thinking?: string;
    thinkingStreaming?: boolean;
    thinkingDuration?: string | number;
    onSkipThinking?(): void;
    renderThought?(text: string, className: string): React.ReactNode;
    toolCalls?: ToolCallData[];
    /** After the tool calls (the App's permission cards). */
    afterTools?: React.ReactNode;
    postToolThinking?: string;
    postToolThinkingStreaming?: boolean;
    postToolThinkingDuration?: string | number;
    /** Answer text; default plain text. The App passes its MarkdownRenderer. */
    renderAnswer?(text: string): React.ReactNode;
    /** The answer failed: the text after "Request failed:" shows in the error card, any text before it above it. */
    failed?: boolean;
    onRetry?(): void;
    sources?: ToolSource[];
    /** Waiting dots with this label before the first token. */
    waiting?: boolean;
    waitingLabel?: string;
    telemetry?: MessageTelemetryProps;
    /** The Read aloud button; `active` while the audio player of this message is open. */
    speaker?: { active: boolean; onToggle(): void };
}

const plain = (text: string) => <span className="whitespace-pre-wrap">{text}</span>;

/** Reaction emojis: Lottie when the emoji has an animation, else the plain character. */
export function ChatReactions({ reactions }: { reactions?: string[] }) {
    if (!reactions?.length) return null;
    return <>{reactions.map((r, ri) => {
        const meta = EmojiMeta[getEmojiCodepoint(r)];
        return <span key={ri} className="flex items-center justify-center w-4.5 h-4.5 cursor-pointer transition-transform" data-press="" title={r}>
            {meta?.path
                ? <LottieEmoji path={meta.path} loop={false} autoplay={true} playOnHover={true} shouldPreload={true} alt={r} style={{ width: 16, height: 16 }} />
                : <span className="text-sm leading-none">{r}</span>}
        </span>;
    })}</>;
}

/** The Read aloud button under an answer: animated speaker, crossed out while its player is open. */
export function ChatSpeakerButton({ active, onToggle }: { active: boolean; onToggle(): void }) {
    return <Button variant="bare" type="button" onClick={onToggle}
        className={`p-xs rounded-[var(--radius-md)] transition-colors cursor-pointer flex items-center justify-center ${active
            ? 'text-[var(--accent-color)] bg-[var(--bg-tertiary)]'
            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'}`}
        title={active ? 'Close audio player' : 'Read aloud'}>
        {active ? <VolumeX size={14} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}
    </Button>;
}

/**
 * One chat message exactly as the App draws it (the App's MessageBubble renders this): the user bubble with its file
 * deck, or the answer with model steps, thinking, tool calls, approvals, text or error card, sources, waiting dots
 * and the footer with speed, reactions, time and Read aloud. It holds no store; every part comes in as a prop.
 */
export function ChatMessageBubble(p: ChatMessageBubbleProps) {
    const { index, role, text, bookmarked, replyTo, selectable, selected, onToggleSelect, onContextMenu, onMouseUp } = p;
    const isUser = role === 'user';
    const time = formatDisplayTime(p.time);
    const reactions = p.reactions?.length ? <ChatReactions reactions={p.reactions} /> : null;
    const contextMenu = (e: React.MouseEvent) => { if (!selectable) onContextMenu?.(e, index); };
    const renderAnswer = p.renderAnswer ?? plain;
    const files = p.attachments && p.attachments.length > 0 && <div className="w-full max-w-full overflow-hidden">
        <AttachmentStagingDeck attachments={p.attachments} onPreview={p.onPreviewAttachment} />
    </div>;

    const body = () => {
        if (!p.failed) return text ? <AssistantMessageText data-speech-root onMouseUp={onMouseUp}
            className="group-[.chat-turn-focused]/turn:brightness-125">{renderAnswer(text)}</AssistantMessageText> : null;
        let partialText = '', errorDetail = text || '';
        const at = errorDetail.indexOf('Request failed:');
        if (at !== -1) { partialText = errorDetail.slice(0, at).trim(); errorDetail = errorDetail.slice(at).trim(); }
        return <div className="w-full flex flex-col">
            {partialText ? <AssistantMessageText onMouseUp={onMouseUp} className="mb-sm">{renderAnswer(partialText)}</AssistantMessageText> : null}
            <ChatErrorCard errorText={errorDetail || 'Request failed to complete.'} hasPartialContent={Boolean(partialText)} onRetry={p.onRetry} />
        </div>;
    };

    return <div id={`msg-turn-${p.id || index}`} data-message-index={index}
        className={`flex relative w-full items-start gap-md group group/turn transition-colors duration-fast ${selectable ? 'cursor-pointer rounded-[var(--radius-lg)] px-sm py-xs' : ''} ${selectable && selected ? 'bg-[var(--state-hover)]' : ''}`}
        onClick={() => { if (selectable && onToggleSelect) onToggleSelect(); }}>
        {selectable && (
            <span className="pt-sm shrink-0 flex items-center" onClick={e => e.stopPropagation()}>
                <Checkbox
                    checked={Boolean(selected)}
                    onChange={() => onToggleSelect?.()}
                    aria-label="Select message"
                />
            </span>
        )}

        <div className={`flex-1 min-w-0 flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
            {p.from || p.form || p.system ? <ChatPersonMessage side={isUser ? 'right' : 'left'} text={text} renderText={renderAnswer} time={time} from={p.from} delivery={p.delivery}
                privateNote={p.privateNote} form={p.form} system={p.system} follows={p.follows} waiting={p.waiting} failed={p.failed} onRetry={p.onRetry} bookmarked={bookmarked}
                replyTo={replyTo} reactions={reactions} files={files} selectable={selectable} onContextMenu={contextMenu} onMouseUp={onMouseUp} />
            : isUser ? <div className="flex flex-col items-end self-end max-w-[92%] @lg/chat:max-w-[85%] @2xl/chat:max-w-[75%] w-fit min-w-0 max-w-full gap-1.5 group/bubble select-text">
                {files}
                {text ? <UserMessageBubble onContextMenu={contextMenu} selectable={selectable} bookmarked={bookmarked} replyTo={replyTo} time={time} reactions={reactions}>
                    <CollapsibleUserMessage text={text} renderContent={p.renderUserText ?? plain} onMouseUp={onMouseUp} />
                </UserMessageBubble> : <div className="flex items-center justify-end gap-xs px-sm py-0.5 rounded-full bg-[var(--bg-secondary)] font-[family-name:var(--font-family)] text-2xs text-[var(--text-muted)] select-none ml-auto"
                    style={{ fontFamily: 'var(--font-family)' }}>
                    {bookmarked && <MessageBookmarkBadge />}
                    <span>{time}</span>
                </div>}
            </div> : <AssistantMessage onContextMenu={contextMenu} selectable={selectable} bookmarked={bookmarked} replyTo={replyTo}>
                {p.before}
                {p.thinking && <div className="w-full mb-xs">
                    <ThoughtProcessCard thinking={p.thinking} isStreaming={Boolean(p.thinkingStreaming)} duration={p.thinkingDuration}
                        onSkipThinking={p.onSkipThinking} renderMarkdown={p.renderThought} />
                </div>}
                {p.toolCalls && p.toolCalls.length > 0 && <div className="flex flex-col gap-1.5 my-1.5 w-full">
                    {p.toolCalls.map(tc => <ToolCallAccordion key={tc.id} toolCall={tc} />)}
                </div>}
                {p.afterTools}
                {p.postToolThinking && <div className="w-full mb-xs">
                    <ThoughtProcessCard thinking={p.postToolThinking} isStreaming={Boolean(p.postToolThinkingStreaming)} duration={p.postToolThinkingDuration}
                        onSkipThinking={p.onSkipThinking} renderMarkdown={p.renderThought} />
                </div>}
                {body()}
                {p.sources && <SourcesList sources={p.sources} />}
                {p.waiting && <WaitingIndicator label={p.waitingLabel} />}
                <AssistantMessageFooter
                    telemetry={p.telemetry ? { tps: p.telemetry.tps, elapsed: formatSecondsOnly(p.telemetry.elapsed),
                        ttft: formatSecondsOnly(p.telemetry.ttft), tokens: p.telemetry.tokens } : undefined}
                    reactions={reactions}
                    bookmarked={bookmarked}
                    time={time}
                    actions={p.speaker ? <ChatSpeakerButton active={p.speaker.active} onToggle={p.speaker.onToggle} /> : undefined} />
            </AssistantMessage>}
        </div>
    </div>;
}
