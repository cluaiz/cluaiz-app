import React, { useMemo, useRef } from 'react';
import { MarkdownRenderer, type MarkdownRendererProps } from '../../../components/connected/MarkdownRenderer';
import { useRowText } from '../../../store/chat/listedChats';
import type { ChatWindowMessage } from '@cluaiz/ui/chat';
import { drawnParts } from '../utils/textParts';

/** The margins that the first and the last element of a text do not have, for a part with another one before or behind it. */
const AFTER = '[&>h1:first-child]:mt-xl [&>h2:first-child]:mt-2xl [&>h3:first-child]:mt-xl', BEFORE = '[&>p:last-child]:mb-lg';

/**
 * Markdown that may still be written. Once it has grown it is drawn in parts, and only the last part is drawn again for
 * more words: a long answer then costs as little as a short one. It keeps its parts at the end, so nothing jumps.
 */
export function GrowingMarkdown({ content, className = '', ...rest }: MarkdownRendererProps) {
    const first = useRef(content), grew = useRef(false);
    if (content !== first.current) grew.current = true;
    const parts = useMemo(() => grew.current ? drawnParts(content) : [content], [content]);
    const before = useMemo(() => { let lines = 0; return parts.map(part => { const at = lines; lines += part.split('\n').length - 1; return at; }); }, [parts]);
    return <>{parts.map((part, at) => <MarkdownRenderer key={at} {...rest} content={part} linesBefore={before[at]}
        className={[className, at > 0 && AFTER, at < parts.length - 1 && BEFORE].filter(Boolean).join(' ') || undefined} />)}</>;
}

/** The thinking of a message, drawn like its text. It stands before or behind the tool calls. */
export function ThoughtText({ chatId, message, text, className }: { chatId: string | null; message?: ChatWindowMessage; text: string; className: string }) {
    const part = text === message?.thinking ? 'thinking' : 'postToolThinking';
    return <GrowingMarkdown content={useRowText(chatId, message?.id, text, part)} allowWorkspaceOpen={false} className={className} />;
}

/** The text of a message. Words that still grow, of a call or of an answer, are drawn here alone, without the page around them. */
export function MessageText({ chatId, message, text, userClass, onPreviewReference }: { chatId: string | null; message?: ChatWindowMessage; text: string; userClass: string; onPreviewReference(path: string, isFolder: boolean): void }) {
    return <GrowingMarkdown content={useRowText(chatId, message?.id, text)} allowWorkspaceOpen={true} onPreviewReference={onPreviewReference}
        messageId={message?.role === 'assistant' ? message.id : undefined}
        className={message?.role === 'user' ? userClass : undefined} />;
}
