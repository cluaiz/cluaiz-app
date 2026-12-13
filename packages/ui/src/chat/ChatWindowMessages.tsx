import React from 'react';
import { MarkdownRenderer } from '../markdown';
import type { AttachmentPreviewAsset } from './AttachmentStagingDeck';
import { ChatMessageBubble } from './ChatMessageBubble';
import type { MessageTelemetryProps } from './MessageTelemetry';
import type { ToolSource } from './SourcesList';
import type { ToolCallData } from './ToolCallAccordion';
import type { ChatSearchKind } from './ChatSearchField';
import type { ChatWindowRowHandlers } from './ChatWindowMenus';
import { ModelLoadCard, type ChatModelLoad } from './ModelLoadCard';
import { PermissionApprovalCard, type ChatToolApproval } from './PermissionApprovalCard';
import { CompactionCard, type ChatCompaction } from './CompactionCard';
import { ChatUserText } from './ChatUserText';

/** A file sent with a message. `kind` feeds the search filter (Images, Documents, Code, Audio & video). */
export interface ChatWindowAttachment {
    id: string; name: string; path?: string; kind?: ChatSearchKind;
    /** Drawn on the file card (size line, image or video preview). */
    size?: number; type?: string; previewUrl?: string;
}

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
    /** Tool calls of this answer that asked for approval, with their outcome. */
    approvals?: ChatToolApproval[];
    /** Saved highlights in a user message (marker strokes; `@[path]` chips inline). */
    highlights?: string[];
    /** This row is a compaction card in place of a message. */
    compaction?: ChatCompaction;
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

export interface ChatWindowMessageViewProps extends ChatWindowMessageParts {
    message: ChatWindowMessage;
    /** Index in the list, written to data-message-index (the search hides non-matching rows by it). */
    index: number;
    renderMarkdown?: (text: string) => React.ReactNode;
    onSpeak?: (message: ChatWindowMessage) => void;
    /** The message being read aloud, to show the speaker as active. */
    speaking?: boolean;
    /** A file card was clicked. */
    onPreviewAttachment?: (asset: AttachmentPreviewAsset) => void;
    /** Right-click menu, text selection and selection mode, from ChatWindow. */
    row?: ChatWindowRowHandlers;
}

/** One message as the App draws it: ChatMessageBubble, the same component the App's MessageBubble renders. */
export function ChatWindowMessageView({ message: m, index, renderMarkdown, onSpeak, speaking = false, onPreviewAttachment, row,
    showAttachments = true, showThinking = true, showTools = true, showSources = true, showTelemetry = true,
    showTime = true, showReactions = true, showSpeaker = true, showModelLoad = true, showApprovals = true, showCompaction = true }: ChatWindowMessageViewProps) {
    if (m.compaction) return showCompaction ? <CompactionCard compaction={m.compaction} /> : null;
    const failed = Boolean(m.failed || m.text.startsWith('Request failed:') || m.text.includes('\n\nRequest failed:'));
    return <ChatMessageBubble id={m.id} index={index} role={m.role} text={m.text} time={showTime ? m.time : undefined}
        selectable={row?.selectable} selected={row?.selected} onToggleSelect={row?.onToggleSelect} onContextMenu={row?.onContextMenu} onMouseUp={row?.onMouseUp}
        starred={m.starred} replyTo={m.replyTo} reactions={showReactions ? m.reactions : undefined}
        attachments={showAttachments ? m.attachments?.map(a => ({ id: a.id, name: a.name, size: a.size ?? 0, type: a.type ?? '', previewUrl: a.previewUrl })) : undefined}
        onPreviewAttachment={onPreviewAttachment}
        highlights={m.highlights}
        renderUserText={(text, highlights) => <ChatUserText text={text} index={index} highlights={highlights} renderMarkdown={renderMarkdown ?? markdown} />}
        thinking={showThinking ? m.thinking : undefined} thinkingStreaming={Boolean(m.streaming && m.thinking && !m.text && !m.toolCalls?.length)}
        thinkingDuration={m.thinkingDuration}
        before={showModelLoad && m.modelLoad && (m.modelLoad.steps.length > 0 || m.modelLoad.plan) ? <ModelLoadCard modelLoad={m.modelLoad} /> : undefined}
        toolCalls={showTools ? m.toolCalls : undefined}
        afterTools={showApprovals ? m.approvals?.map((a, k) => <PermissionApprovalCard key={k} permissionRequest={a} />) : undefined}
        renderAnswer={renderMarkdown ?? markdown}
        failed={failed} onRetry={m.onRetry}
        sources={showSources && m.text && !m.streaming ? m.sources : undefined}
        waiting={Boolean(m.streaming && !m.text && !m.thinking && !m.toolCalls?.some(c => c.status === 'running'))} waitingLabel={m.waitingLabel}
        telemetry={showTelemetry && !m.streaming ? m.telemetry : undefined}
        speaker={showSpeaker && onSpeak && m.role === 'assistant' && m.text && !m.streaming && !failed ? { active: speaking, onToggle: () => onSpeak(m) } : undefined} />;
}

const markdown = (text: string) => <MarkdownRenderer content={text} />;
