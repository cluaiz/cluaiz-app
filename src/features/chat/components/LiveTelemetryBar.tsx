import React, { useState, useRef, useEffect } from 'react';
import { ContextWindowPopover, type ContextModelInfo, type CompactState } from './ContextWindowPopover';
// import { SystemStatusPopover } from './SystemStatusPopover';
import { ContextBreakdown, LivePerformanceStats, formatTokensK } from '../hooks/useChatTelemetry';
import { Button } from '@cluaiz/ui/button';

interface LiveTelemetryBarProps {
    breakdown: ContextBreakdown | null;
    liveStats: LivePerformanceStats;
    onInspectContext?: () => void;
    /** Replaces the chat so far with a summary (absent while answering or for bound chats) */
    onCompact?: () => void;
    /** The model the chat runs on (cloud or local), for the panel's size line */
    model?: ContextModelInfo | null;
    /** Whether a compaction would do anything now */
    compact?: CompactState;
}

export const LiveTelemetryBar: React.FC<LiveTelemetryBarProps> = ({
    breakdown,
    liveStats,
    onInspectContext,
    onCompact,
    model,
    compact
}) => {
    const [isPinned, setIsPinned] = useState(false);
    const [isHovered, setIsHovered] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    // No assumed size: an unknown limit shows "?" (before, 32k was shown for every unknown model)
    const totalLimit = breakdown?.total_context_limit || 0;
    const totalActive = breakdown?.total_active_tokens || 0;
    const activePct = totalLimit > 0 ? Number(((totalActive * 100) / totalLimit).toFixed(1)) : 0;

    const isOpen = isPinned || isHovered;

    // Handle outside click to unpin / close modal
    useEffect(() => {
        if (!isPinned) return;
        const handleOutsideClick = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setIsPinned(false);
                setIsHovered(false);
            }
        };
        document.addEventListener('mousedown', handleOutsideClick);
        return () => document.removeEventListener('mousedown', handleOutsideClick);
    }, [isPinned]);

    return (
        <div 
            // 10.5px at the default text size, and it follows Settings > Theme > Text size. py-xs here plus the
            // button's py-0.5 gives the same space above the text (to the input) as below it (to the panel edge);
            // the wrapper in ChatWorkspace adds no bottom padding.
            className="relative z-30 flex items-center justify-between px-2.5 py-xs text-px-10.5 text-[var(--text-muted)] select-none font-[family-name:var(--font-family)]"
            style={{ fontFamily: 'var(--font-family)' }}
        >
            {/* Left: Real-time generation performance stats (Visible ONLY during active streaming, hidden when idle) */}
            <div className="flex min-w-0 flex-1 items-center gap-md overflow-hidden whitespace-nowrap min-h-[0.9rem]">
                {liveStats.isStreaming && (
                    // Narrow chat: speed and tokens only; time and first-token time join from 448px of chat width
                    <div className="flex min-w-0 items-center gap-2.5 text-[var(--text-muted)]">
                        <span className="flex shrink-0 items-center gap-xs">
                            <b className="text-[var(--text-primary)] font-semibold">{liveStats.tps}</b> TPS
                        </span>
                        <span className="hidden shrink-0 items-center gap-xs @md/chat:flex">
                            <b className="text-[var(--text-primary)] font-semibold">{liveStats.elapsed}</b>s
                        </span>
                        <span className="hidden shrink-0 items-center gap-xs @lg/chat:flex">
                            <b className="text-[var(--text-primary)] font-semibold">{liveStats.ttft}</b>s TTFT
                        </span>
                        <span className="flex shrink-0 items-center gap-xs">
                            <b className="text-[var(--text-primary)] font-semibold">{liveStats.tokens}</b> tok
                        </span>
                    </div>
                )}
            </div>

            {/* Right: the context window. System status is hidden for this release. */}
            <div className="flex shrink-0 items-center gap-xs">
            {/* <SystemStatusPopover /> */}
            <div 
                ref={containerRef}
                className="relative z-dropdown flex items-center gap-sm"
                onMouseEnter={() => { if (!isPinned) setIsHovered(true); }}
                onMouseLeave={() => { if (!isPinned) setIsHovered(false); }}
            >
                <Button variant="bare"
                    type="button"
                    onClick={() => {
                        setIsPinned(prev => !prev);
                    }}
                    className={`flex items-center gap-xs whitespace-nowrap text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer py-0.5 px-1.5 rounded-sm ${
                        isOpen ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]' : 'hover:bg-[var(--bg-tertiary)]'
                    }`}
                    title="How full the model's context is; click to keep the details open"
                >
                    <span className="hidden @md/chat:inline">Context:</span>{' '}
                    <b className="text-[var(--text-primary)] font-semibold">{formatTokensK(totalActive)}</b> /{' '}
                    <span className="text-[var(--text-muted)]">{totalLimit > 0 ? formatTokensK(totalLimit) : '?'}</span>{' '}
                    {totalLimit > 0 && <span className="hidden text-[var(--text-muted)] opacity-80 @sm/chat:inline">({activePct}%)</span>}
                </Button>

                {/* Popover */}
                <ContextWindowPopover
                    isOpen={isOpen}
                    onClose={() => {
                        setIsPinned(false);
                        setIsHovered(false);
                    }}
                    breakdown={breakdown}
                    isPinned={isPinned}
                    onInspectContext={onInspectContext}
                    onCompact={onCompact}
                    model={model}
                    compact={compact}
                />
            </div>
            </div>
        </div>
    );
};
