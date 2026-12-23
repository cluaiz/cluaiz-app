import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Layers, Loader2, AlertCircle } from '../icon/lucide';
import { Button } from '../button';
import { MarkdownRenderer } from '../markdown';
import { THOUGHT_TEXT } from './ThoughtProcessCard';

/** A compaction: the model's summary replaces the messages before it in later requests. */
export interface ChatCompaction {
    summary: string;
    replacedMessages: number;
    auto: boolean;
    status: 'running' | 'done' | 'failed';
    error?: string;
}

export interface CompactionCardProps {
    compaction: ChatCompaction;
    /** Draws the summary, which is Markdown; the App passes its own renderer. */
    renderMarkdown?: (text: string, className: string) => React.ReactNode;
}

/** The chat was compacted here: what happened, and the summary the model now works from. */
export const CompactionCard: React.FC<CompactionCardProps> = ({ compaction, renderMarkdown }) => {
    const [open, setOpen] = useState(false);
    const { status, replacedMessages, auto, summary, error } = compaction;
    const title = status === 'running'
        ? `Compacting ${replacedMessages} messages…`
        : status === 'failed'
            ? 'Compaction failed'
            : `${auto ? 'Context was nearly full: ' : ''}${replacedMessages} messages compacted into a summary`;
    const Icon = status === 'running' ? Loader2 : status === 'failed' ? AlertCircle : Layers;
    return (
        <div className="w-full flex flex-col items-center my-xs select-text">
            <Button variant="bare"
                type="button"
                disabled={status !== 'done'}
                onClick={() => setOpen(value => !value)}
                className="flex items-center gap-sm rounded-full bg-[var(--bg-secondary)] px-md py-xs text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer disabled:cursor-default disabled:opacity-100"
            >
                <Icon className={`w-3.5 h-3.5 ${status === 'running' ? 'animate-spin' : ''} ${status === 'failed' ? 'text-[var(--status-error)]' : ''}`} />
                <span>{title}</span>
                {status === 'done' && (open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />)}
            </Button>
            {status === 'failed' && error && (
                <p className="mt-xs text-2xs text-[var(--text-muted)]">{error}. The full conversation is still sent.</p>
            )}
            {open && status === 'done' && (
                <div className="mt-sm w-full max-w-2xl rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] p-md text-sm text-[var(--text-secondary)]">
                    <p className="mb-xs text-2xs uppercase tracking-wide text-[var(--text-muted)]">
                        The model continues from this summary; the messages above stay visible but are no longer sent
                    </p>
                    {renderMarkdown ? renderMarkdown(summary, THOUGHT_TEXT) : <MarkdownRenderer content={summary} className={THOUGHT_TEXT} />}
                </div>
            )}
        </div>
    );
};
