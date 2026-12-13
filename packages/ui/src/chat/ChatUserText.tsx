import React from 'react';
import { ContextChip } from '../display';

export interface ChatUserTextProps {
    text: string;
    /** Message index, sent back with a highlight click. */
    index: number;
    /** Saved highlights in this message: drawn as marker strokes, with `@[path]` chips inline. */
    highlights?: string[];
    /** A marker stroke was clicked (the App opens "remove highlight" there). */
    onHighlightClick?(data: { x: number; y: number; text: string; messageIndex: number }): void;
    /** A `@[path]` or `@[path:L3-L9]` chip; default the @cluaiz/ui ContextChip. */
    renderChip?(chip: { rawPath: string; name: string; isFolder: boolean; lineRange?: string; key: string }): React.ReactNode;
    /** Text without highlights; default plain text with line breaks. The App passes its Markdown renderer. */
    renderMarkdown?(text: string): React.ReactNode;
}

const baseName = (path: string) => { const parts = path.replace(/\\/g, '/').replace(/\/+$/, '').split('/').filter(Boolean); return parts.length ? parts[parts.length - 1] : path; };

function marked(text: string, highlights: string[] | undefined, index: number, onHighlightClick?: ChatUserTextProps['onHighlightClick']) {
    if (!highlights || highlights.length === 0) return text;

    const escapeRegExp = (string: string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(${highlights.map(escapeRegExp).join('|')})`, 'g');

    const parts = text.split(pattern);

    return parts.map((part, i) => {
        if (highlights.includes(part)) {
            return (
                <mark
                    key={i}
                    className="relative inline-block text-inherit bg-transparent group/mark cursor-pointer z-base"
                    onMouseDown={(e) => {
                        e.stopPropagation();
                        const rect = (e.target as HTMLElement).getBoundingClientRect();
                        onHighlightClick?.({
                            x: rect.left + rect.width / 2,
                            y: rect.top - 5,
                            text: part,
                            messageIndex: index
                        });
                    }}
                >
                    <span
                        className="absolute inset-0 bg-[var(--accent-color)] opacity-40 rounded-sm transition-all duration-slow group-hover/mark:opacity-60"
                        style={{
                            borderRadius: '4px 10px 3px 8px / 8px 3px 12px 5px',
                            transform: 'rotate(-1.5deg) scale(1.04) skew(-3deg, 1deg)',
                            zIndex: -1
                        }}
                    />
                    <span className="relative z-sticky px-xs font-bold text-[var(--text-primary)] drop-shadow-md mix-blend-plus-lighter">{part}</span>
                </mark>
            );
        }
        return part;
    });
}

/** A user message's text as the App draws it: Markdown, or with saved highlights the marker strokes and `@[path]` chips. */
export function ChatUserText({ text, index, highlights, onHighlightClick, renderChip, renderMarkdown }: ChatUserTextProps) {
    if (!text) return null;
    if (!highlights?.length) return <>{renderMarkdown ? renderMarkdown(text) : <span className="whitespace-pre-wrap">{text}</span>}</>;
    return <>{text.split(/(@\[[^\]]+\])/g).map((part, idx) => {
        if (part.startsWith('@[') && part.endsWith(']')) {
            const inner = part.slice(2, -1).trim();
            if (!inner) return null;
            const lineMatch = inner.match(/:(L\d+(?:-L\d+)?)$/i);
            const rawPath = lineMatch ? inner.slice(0, -lineMatch[0].length) : inner;
            const chip = { rawPath, name: baseName(rawPath), isFolder: /[\\/]$/.test(rawPath), lineRange: lineMatch?.[1], key: `msg-chip-${idx}` };
            return renderChip ? <React.Fragment key={chip.key}>{renderChip(chip)}</React.Fragment>
                : <ContextChip key={chip.key} id={rawPath} rawPath={rawPath} name={chip.name} type={chip.isFolder ? 'folder' : 'file'} lineRange={chip.lineRange}
                    className="inline-flex align-middle mx-0.5 my-0.5 shadow-xs" />;
        }
        return <React.Fragment key={`text-${idx}`}>{marked(part, highlights, index, onHighlightClick)}</React.Fragment>;
    })}</>;
}
