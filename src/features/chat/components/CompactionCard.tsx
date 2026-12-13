import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Layers, Loader2, AlertCircle } from '../../../../packages/sdk/src/icons/animated/named';
import type { ChatMessage } from '../../../store/chat/types';
import { Button } from '@cluaiz/ui/button';

interface CompactionCardProps {
    compaction: NonNullable<ChatMessage['compaction']>;
}

/** The chat was compacted here: what happened, and the summary the model now works from. */
export const CompactionCard: React.FC<CompactionCardProps> = ({ compaction }) => {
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
                className="flex items-center gap-sm rounded-full border border-[var(--border-color)] bg-[var(--bg-secondary)] px-md py-xs text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer disabled:cursor-default disabled:opacity-100"
            >
                <Icon className={`w-3.5 h-3.5 ${status === 'running' ? 'animate-spin' : ''} ${status === 'failed' ? 'text-[var(--status-error)]' : ''}`} />
                <span>{title}</span>
                {status === 'done' && (open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />)}
            </Button>
            {status === 'failed' && error && (
                <p className="mt-xs text-2xs text-[var(--text-muted)]">{error}. The full conversation is still sent.</p>
            )}
            {open && status === 'done' && (
                <div className="mt-sm w-full max-w-2xl rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-md text-sm text-[var(--text-secondary)] whitespace-pre-wrap">
                    <p className="mb-xs text-2xs uppercase tracking-wide text-[var(--text-muted)]">
                        The model continues from this summary; the messages above stay visible but are no longer sent
                    </p>
                    {summary}
                </div>
            )}
        </div>
    );
};
