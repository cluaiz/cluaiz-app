import React from 'react';
import { MarkdownRenderer } from '../markdown';
import type { AttachmentPreviewAsset } from './AttachmentStagingDeck';
import { ChatMessageBubble } from './ChatMessageBubble';
import type { MessageTelemetryProps } from './MessageTelemetry';
import type { ToolSource } from './SourcesList';
import type { ToolCallData } from './ToolCallAccordion';
import type { ChatSearchKind } from './ChatSearchField';
import type { ChatWindowRowHandlers } from './ChatWindowMenus';
import { ModelLoadCard, type ChatInstalledModelFacts, type ChatModelLoad } from './ModelLoadCard';
import { PermissionApprovalCard, type ChatToolApproval } from './PermissionApprovalCard';
import { CompactionCard, type ChatCompaction } from './CompactionCard';
import { ChatJobResultCard, type ChatJobResult } from './ChatJobCards';

/** A file sent with a message. `kind` feeds the search filter (Images, Documents, Code, Audio & video). */
export interface ChatWindowAttachment {
    id: string; name: string; path?: string; kind?: ChatSearchKind;
    /** Drawn on the file card (size line, image or video preview). */
    size?: number; type?: string; previewUrl?: string;
    /** A short recording of this length: its card plays it in a loop, without sound. */
    seconds?: number;
    /** One short line on the card of a recording. */
    note?: string;
    /** The text of a text file, so its card opens to the text. */
    pastedContent?: string;
}

/** Who wrote a message in a chat between people, such as a website visitor and a team. */
export interface ChatSender {
    kind: 'visitor' | 'ai' | 'team';
    /** Shown over the message when the writer changes. */
    name?: string;
    /** Address of a picture; without it the first letter of the name. */
    picture?: string;
}

/** How far a message has come. One that could not be sent is `failed`, with `onRetry`. */
export type ChatDelivery = 'sending' | 'sent' | 'delivered' | 'read';

/** A form that was filled in. */
export interface ChatFormAnswer { title: string; rows: { label: string; value: string }[] }

/** One message of a ChatWindow. Every part is optional; leave one out and it is not drawn. */
export interface ChatWindowMessage {
    id: string;
    /** Set it when this message takes the place of a row with another id, e.g. a live text that is saved now: to the id of that row. The row stays and only its text changes; without it the row is made new and fades in. One key belongs to one message of the list. */
    rowKey?: string;
    /** The side: `user` stands on the right, `assistant` on the left. */
    role: 'user' | 'assistant';
    text: string;
    /** A chat between people: the message is a bubble on its side, with its writer. Without it the row is a question to a model or its answer. */
    from?: ChatSender;
    /** Ticks beside the time; with `from`. */
    delivery?: ChatDelivery;
    /** Only the team sees it; with `from`. */
    privateNote?: boolean;
    /** This row is a filled-in form in place of a message. `text` is what the search finds it by, beside its rows. */
    form?: ChatFormAnswer;
    /** This row is one quiet line in the middle, such as "Asha joined. The AI is paused." */
    system?: boolean;
    /** Time, already formatted. */
    time?: string;
    /** When it was sent, for the search date filter. */
    date?: Date | number;
    attachments?: ChatWindowAttachment[];
    /** What the search's kind filter finds this message by; default the kinds of its attachments, plus Code for a ``` block. */
    kinds?: ChatSearchKind[];
    thinking?: string;
    thinkingDuration?: string | number;
    toolCalls?: ToolCallData[];
    /** Thinking after the tool calls, before the answer text. */
    postToolThinking?: string;
    postToolThinkingDuration?: string | number;
    sources?: ToolSource[];
    telemetry?: MessageTelemetryProps;
    /** The answer is still being written. */
    streaming?: boolean;
    /** Shown while streaming with no text yet, e.g. "Loading model". */
    waitingLabel?: string;
    /** Bookmarked: a bookmark badge on the message; the message menu shows Remove bookmark. */
    bookmarked?: boolean;
    /** Pinned: the message menu shows Unpin. */
    pinned?: boolean;
    reactions?: string[];
    replyTo?: { from: string; text: string };
    /** The answer failed: the text after "Request failed:" shows in the error card. */
    failed?: boolean;
    /** Retry on the error card. */
    onRetry?(): void;
    /** The model load before this answer ("Model loaded in 2.1s · GPU"). */
    modelLoad?: ChatModelLoad;
    /** The installed model the load used, for the card's "Model and context" line. */
    modelInstalled?: ChatInstalledModelFacts;
    /** Tool calls of this answer that asked for approval, with their outcome. */
    approvals?: ChatToolApproval[];
    /** This row is a compaction card in place of a message. */
    compaction?: ChatCompaction;
    /** This row is the result of an agent that worked beside the chat. */
    job?: ChatJobResult;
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
    showModelLoad?: boolean;
    showApprovals?: boolean;
    showCompaction?: boolean;
}

/** How the window draws the text parts of messages; each has a plain default. */
export interface ChatWindowMessageRenderers {
    /** Answer and user text (the App passes its MarkdownRenderer with workspace links); gets the message too. */
    renderMarkdown?: (text: string, message?: ChatWindowMessage) => React.ReactNode;
    /** The thinking text inside the thought card. Default renderMarkdown. Gets the message too, but not for the summary of a compaction. */
    renderThought?: (text: string, className: string, message?: ChatWindowMessage) => React.ReactNode;
    /** "Skip thinking" on the answer that is thinking now. */
    onSkipThinking?: (message: ChatWindowMessage) => void;
}

export interface ChatWindowMessageViewProps extends ChatWindowMessageParts, ChatWindowMessageRenderers {
    message: ChatWindowMessage;
    /** Index in the list, written to data-message-index (the search hides non-matching rows by it). */
    index: number;
    onSpeak?: (message: ChatWindowMessage) => void;
    /** The message being read aloud, to show the speaker as active. */
    speaking?: boolean;
    /** A file card was clicked. */
    onPreviewAttachment?: (asset: AttachmentPreviewAsset) => void;
    /** The row before has the same writer (ChatWindow finds it). */
    follows?: boolean;
    /** Right-click menu, text selection and selection mode, from ChatWindow. */
    row?: ChatWindowRowHandlers;
}

/** One message as the App draws it: ChatMessageBubble, the same component the App's MessageBubble renders. */
function MessageView({ message: m, index, renderMarkdown, renderThought, onSkipThinking, onSpeak, speaking = false, onPreviewAttachment, follows, row,
    showAttachments = true, showThinking = true, showTools = true, showSources = true, showTelemetry = true,
    showTime = true, showReactions = true, showSpeaker = true, showModelLoad = true, showApprovals = true, showCompaction = true }: ChatWindowMessageViewProps) {
    if (m.job) return <ChatJobResultCard job={m.job} renderText={renderMarkdown && (text => renderMarkdown(text, m))} />;
    if (m.compaction) return showCompaction ? <CompactionCard compaction={m.compaction} renderMarkdown={renderThought} /> : null;
    const failed = Boolean(m.failed || !m.from && (m.text.startsWith('Request failed:') || m.text.includes('\n\nRequest failed:')));
    return <ChatMessageBubble id={m.id} index={index} role={m.role} text={m.text} time={showTime ? m.time : undefined}
        selectable={row?.selectable} selected={row?.selected} onToggleSelect={row?.onToggleSelect} onContextMenu={row?.onContextMenu} onMouseUp={row?.onMouseUp}
        bookmarked={m.bookmarked} replyTo={m.replyTo} reactions={showReactions ? m.reactions : undefined}
        attachments={showAttachments ? m.attachments?.map(a => ({ id: a.id, name: a.name, size: a.size ?? 0, type: a.type ?? '', previewUrl: a.previewUrl, pastedContent: a.pastedContent, seconds: a.seconds, note: a.note })) : undefined}
        onPreviewAttachment={onPreviewAttachment}
        renderUserText={t => (renderMarkdown ?? markdown)(t, m)}
        thinking={showThinking ? m.thinking : undefined} thinkingStreaming={Boolean(m.streaming && m.thinking && !m.toolCalls?.length && !m.text.trim() && !m.telemetry)}
        thinkingDuration={m.thinkingDuration ?? m.telemetry?.elapsed}
        onSkipThinking={m.streaming && onSkipThinking ? () => onSkipThinking(m) : undefined}
        renderThought={renderThought ? (t, className) => renderThought(t, className, m) : (renderMarkdown ? (t, className) => <div className={className}>{renderMarkdown(t, m)}</div> : undefined)}
        postToolThinking={showThinking ? m.postToolThinking : undefined}
        postToolThinkingStreaming={Boolean(m.streaming && m.postToolThinking && !m.text.trim() && !m.telemetry)}
        postToolThinkingDuration={m.postToolThinkingDuration ?? m.telemetry?.elapsed}
        before={showModelLoad && m.modelLoad && (m.modelLoad.steps.length > 0 || m.modelLoad.plan) ? <ModelLoadCard modelLoad={m.modelLoad} installed={m.modelInstalled} /> : undefined}
        toolCalls={showTools ? m.toolCalls : undefined}
        afterTools={showApprovals ? m.approvals?.map((a, k) => <PermissionApprovalCard key={k} permissionRequest={a} />) : undefined}
        renderAnswer={t => (renderMarkdown ?? markdown)(t, m)}
        failed={failed} onRetry={m.onRetry}
        from={m.from} delivery={m.delivery} privateNote={m.privateNote} form={m.form} system={m.system} follows={follows}
        sources={showSources && m.text && !m.streaming ? m.sources : undefined}
        waiting={Boolean(m.streaming && !(m.modelLoad?.status === 'loading' && m.modelLoad.steps.length) && !m.text && !m.thinking && !m.postToolThinking && !m.telemetry && !m.toolCalls?.some(c => c.status === 'running'))} waitingLabel={m.waitingLabel}
        telemetry={showTelemetry ? m.telemetry : undefined}
        speaker={showSpeaker && onSpeak && m.role === 'assistant' && m.text && !m.streaming && !failed ? { active: speaking, onToggle: () => onSpeak(m) } : undefined} />;
}

/** The words of a message, with the answers of a form: for the search and the clipboard. */
export const messageWords = (m: ChatWindowMessage) => m.form ? [m.text || m.form.title, ...m.form.rows.map(row => `${row.label}: ${row.value}`)].join('\n') : m.text;

/** `m` is a message of the same writer as the row before it. A note never joins a message that the visitor sees. */
export const followsMessage = (before: ChatWindowMessage | undefined, m: ChatWindowMessage) => Boolean(before?.from && m.from && !before.system && !m.system
    && before.role === m.role && before.from.kind === m.from.kind && before.from.name === m.from.name && !before.privateNote === !m.privateNote);

const markdown = (text: string, _message?: ChatWindowMessage) => <MarkdownRenderer content={text} />;

/** Both draw the same: a new function in the place of an old one changes nothing. */
export const sameMessageView = (a: ChatWindowMessageViewProps, b: ChatWindowMessageViewProps): boolean => {
    const keys = Object.keys({ ...a, ...b }) as (keyof ChatWindowMessageViewProps)[];
    return keys.every(k => k === 'row' ? a.row?.selectable === b.row?.selectable && a.row?.selected === b.row?.selected
        : typeof a[k] === 'function' ? typeof b[k] === 'function' : a[k] === b[k]);
};

/**
 * One message as the App draws it: ChatMessageBubble, the same component the App's MessageBubble rendered.
 * Memoised on the message object, its row state and the flags, so a streaming answer does not redraw the others
 * (keep each message object the same while it does not change).
 */
export const ChatWindowMessageView = React.memo(MessageView, sameMessageView);
