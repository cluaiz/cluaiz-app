import React from 'react';
import { Volume2 } from '../icon';
import { Button } from '../button';
import { ContextChip } from '../display';
import { MarkdownRenderer } from '../markdown';
import { AssistantMessage, AssistantMessageFooter, AssistantMessageText } from './AssistantMessage';
import { CollapsibleUserMessage } from './CollapsibleUserMessage';
import type { MessageTelemetryProps } from './MessageTelemetry';
import { SourcesList, type ToolSource } from './SourcesList';
import { ThoughtProcessCard } from './ThoughtProcessCard';
import { ToolCallAccordion, type ToolCallData } from './ToolCallAccordion';
import { UserMessageBubble } from './UserMessageBubble';
import { WaitingIndicator } from './WaitingIndicator';
import type { ChatSearchKind } from './ChatSearchField';

/** A file sent with a message. `kind` feeds the search filter (Images, Documents, Code, Audio & video). */
export interface ChatWindowAttachment { id: string; name: string; path?: string; kind?: ChatSearchKind }

/** One message of a ChatWindow. Every part is optional; leave one out and it is not drawn. */
export interface ChatWindowMessage {
    id: string;
    role: 'user' | 'assistant';
    text: string;
    /** Time, already formatted. */
    time?: string;
    /** When it was sent, for the search date filter. */
    date?: Date | number;
    attachments?: ChatWindowAttachment[];
    thinking?: string;
    thinkingDuration?: string | number;
    toolCalls?: ToolCallData[];
    sources?: ToolSource[];
    telemetry?: MessageTelemetryProps;
    /** The answer is still being written. */
    streaming?: boolean;
    /** Shown while streaming with no text yet, e.g. "Loading model". */
    waitingLabel?: string;
    starred?: boolean;
    reactions?: string[];
    replyTo?: { from: string; text: string };
}

/** Which parts of a message are drawn. Every flag defaults to true. */
export interface ChatWindowMessageParts {
    showAttachments?: boolean;
    showThinking?: boolean;
    showTools?: boolean;
    showSources?: boolean;
    showTelemetry?: boolean;
    showTime?: boolean;
    showReactions?: boolean;
    /** The Read aloud button under an answer; it calls onSpeak. */
    showSpeaker?: boolean;
}

export interface ChatWindowMessageViewProps extends ChatWindowMessageParts {
    message: ChatWindowMessage;
    /** Index in the list, written to data-message-index (the search hides non-matching rows by it). */
    index: number;
    renderMarkdown?: (text: string) => React.ReactNode;
    onSpeak?: (message: ChatWindowMessage) => void;
    /** The message being read aloud, to show the speaker as active. */
    speaking?: boolean;
}

const plain = (text: string) => <span className="whitespace-pre-wrap">{text}</span>;
const markdown = (text: string) => <MarkdownRenderer content={text} />;

/** One message as the App draws it: user bubble with its files, or the answer with thinking, tools, text, sources and footer. */
export function ChatWindowMessageView({ message: m, index, renderMarkdown = markdown, onSpeak, speaking = false,
    showAttachments = true, showThinking = true, showTools = true, showSources = true, showTelemetry = true,
    showTime = true, showReactions = true, showSpeaker = true }: ChatWindowMessageViewProps) {
    const reactions = showReactions && m.reactions?.length
        ? <>{m.reactions.map(r => <span key={r} className="text-sm">{r}</span>)}</> : undefined;
    if (m.role === 'user') {
        return <div data-message-index={index} className="flex w-full justify-end">
            <div className="flex flex-col items-end gap-1.5 max-w-[92%] @lg/chat:max-w-[85%] @2xl/chat:max-w-[75%] min-w-0">
                {showAttachments && m.attachments && m.attachments.length > 0 && <div className="flex flex-wrap justify-end gap-xs">
                    {m.attachments.map(a => <ContextChip key={a.id} id={a.id} type="file" name={a.name} rawPath={a.path} />)}
                </div>}
                {m.text && <UserMessageBubble time={showTime ? m.time : undefined} starred={m.starred} replyTo={m.replyTo} reactions={reactions}>
                    <CollapsibleUserMessage text={m.text} renderContent={plain} />
                </UserMessageBubble>}
            </div>
        </div>;
    }
    const waiting = m.streaming && !m.text && !(showThinking && m.thinking);
    return <div data-message-index={index}>
        <AssistantMessage starred={m.starred} replyTo={m.replyTo}>
            {showThinking && m.thinking !== undefined && (m.thinking || m.streaming) &&
                <ThoughtProcessCard thinking={m.thinking} isStreaming={m.streaming && !m.text} duration={m.thinkingDuration} />}
            {showTools && m.toolCalls?.map(call => <ToolCallAccordion key={call.id} toolCall={call} />)}
            {m.text && <AssistantMessageText>{renderMarkdown(m.text)}</AssistantMessageText>}
            {waiting && <WaitingIndicator label={m.waitingLabel} />}
            {showSources && !m.streaming && m.sources && m.sources.length > 0 && <SourcesList sources={m.sources} />}
            {!m.streaming && <AssistantMessageFooter telemetry={showTelemetry ? m.telemetry : undefined} reactions={reactions}
                time={showTime ? m.time : undefined}
                actions={showSpeaker && onSpeak && m.text ? <Button variant="bare" type="button" onClick={() => onSpeak(m)}
                    title={speaking ? 'Stop reading' : 'Read aloud'} aria-pressed={speaking}
                    className={`p-xs rounded-[var(--radius-md)] transition-colors cursor-pointer flex items-center justify-center ${speaking
                        ? 'text-[var(--accent-color)] bg-[var(--bg-tertiary)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'}`}>
                    <Volume2 size={14} />
                </Button> : undefined} />}
        </AssistantMessage>
    </div>;
}
