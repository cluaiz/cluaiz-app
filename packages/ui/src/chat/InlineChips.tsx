import React from 'react';
import { X } from '../icon/lucide';
import { RichHoverCard } from '../overlay/RichHoverCard';
import { jumpToChatMessage } from './textRange';

/** Default chip: the name in a small pill with a remove button. The App passes its ContextChip instead. */
export function PlainChip({ data, onRemove }: { data: InlineChipData; onRemove: () => void }) {
    return (
        <span className="inline-flex items-center gap-xs px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-tertiary)] text-xs text-[var(--text-primary)]">
            {data.icon}{data.name || data.rawPath}
            <button type="button" onClick={onRemove} aria-label="Remove" className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer">×</button>
        </span>
    );
}

/**
 * Quote from Ask: the picked text as plain "text" in the field, written like the rest of it (no pill, no colour),
 * cut to one short piece with "…". It is a link: underlined on hover, a click scrolls back to the message and marks
 * the quoted text there. On hover the same card as a file chip (RichHoverCard, above it) shows the whole quote with
 * an Open button (in a portal, so the message list never covers it), and a small
 * remove button floats over the quote's right end, so nothing around it moves. Sent as "text" in the message.
 */
export function QuoteChip({ data, onRemove }: { data: InlineChipData; onRemove: () => void }) {
    const quote = data.quote ?? '';
    const open = (e: React.SyntheticEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (data.messageIndex !== undefined) jumpToChatMessage(data.messageIndex, quote);
    };
    return (
        <RichHoverCard title="Quote from the chat" previewText={quote} position="top" usePortal className="align-bottom"
            onOpenInEditor={data.messageIndex !== undefined ? () => jumpToChatMessage(data.messageIndex!, quote) : undefined}>
        <span data-quote-chip role="link" tabIndex={-1} onMouseDown={e => e.preventDefault()} onClick={open}
            className="group/quote relative inline-block max-w-[180px] truncate align-bottom cursor-pointer select-none underline-offset-2 decoration-[var(--text-muted)] hover:underline">
            &ldquo;{quote}&rdquo;
            <button type="button" aria-label="Remove quote" title="Remove quote"
                onMouseDown={e => e.preventDefault()}
                onClick={e => { e.preventDefault(); e.stopPropagation(); onRemove(); }}
                className="absolute right-0 top-1/2 -translate-y-1/2 z-sticky grid place-items-center w-4 h-4 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] shadow-[var(--shadow-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] opacity-0 pointer-events-none group-hover/quote:opacity-100 group-hover/quote:pointer-events-auto transition-opacity duration-fast cursor-pointer">
                <X size={9} strokeWidth={2.5} aria-hidden="true" />
            </button>
        </span>
        </RichHoverCard>
    );
}

export interface InlineChipData {
    id: string;
    type: 'file' | 'folder' | 'skill' | 'quote';
    name?: string;
    rawPath?: string;
    lineRange?: string;
    icon?: React.ReactNode;
    /** type 'quote': the quoted text */
    quote?: string;
    /** type 'quote': index of the message the text was picked in (the chip jumps back to it) */
    messageIndex?: number;
}

/** A file, folder or skill chip: the ones a host draws with renderChip (quote chips are always drawn here). */
export type InlineRefChipData = InlineChipData & { type: 'file' | 'folder' | 'skill' };

/** How a chip is written in the sent text: @[path], @[path:L1-L2], @[skill] or "quote" */
export function chipTag(chip: Omit<InlineChipData, 'id'>): string {
    if (chip.type === 'quote') return `"${chip.quote ?? ''}"`;
    const path = chip.rawPath || chip.name || '';
    return chip.lineRange ? `@[${path}:${chip.lineRange}]` : `@[${path}]`;
}

export interface ActiveMountedChip {
    id: string;
    data: InlineChipData;
    el: HTMLElement;
}
