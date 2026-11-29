import React, { useState, useRef, useEffect } from 'react';
import { ContextWindowPopover } from './ContextWindowPopover';
// import { SystemStatusPopover } from './SystemStatusPopover';
import { ContextBreakdown, LivePerformanceStats, formatTokensK } from '../hooks/useChatTelemetry';

interface LiveTelemetryBarProps {
    breakdown: ContextBreakdown | null;
    liveStats: LivePerformanceStats;
    onInspectContext?: () => void;
    /** Replaces the chat so far with a summary (absent while answering or for bound chats) */
    onCompact?: () => void;
}

export const LiveTelemetryBar: React.FC<LiveTelemetryBarProps> = ({
    breakdown,
    liveStats,
    onInspectContext,
    onCompact
}) => {
    const [isPinned, setIsPinned] = useState(false);
    const [isHovered, setIsHovered] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    const totalLimit = breakdown?.total_context_limit || 32768;
    const totalActive = breakdown?.total_active_tokens || 0;
    const activePct = breakdown?.active_percentage || (totalLimit > 0 ? Math.round((totalActive / totalLimit) * 100) : 0);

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
            // 10.5px at the default text size, and it follows Settings > Theme > Text size. py-1 here plus the
            // button's py-0.5 gives the same space above the text (to the input) as below it (to the panel edge);
            // the wrapper in ChatWorkspace adds no bottom padding.
            className="relative z-30 flex items-center justify-between px-2.5 py-1 text-px-10.5 text-[var(--text-muted)] select-none font-[family-name:var(--font-family)]"
            style={{ fontFamily: 'var(--font-family)' }}
        >
            {/* Left: Real-time generation performance stats (Visible ONLY during active streaming, hidden when idle) */}
            <div className="flex min-w-0 flex-1 items-center gap-3 overflow-hidden whitespace-nowrap min-h-[0.9rem]">
                {liveStats.isStreaming && (
                    // Narrow chat: speed and tokens only; time and first-token time join from 448px of chat width
                    <div className="flex min-w-0 items-center gap-2.5 text-[var(--text-muted)]">
                        <span className="flex shrink-0 items-center gap-1">
                            <b className="text-[var(--text-primary)] font-semibold">{liveStats.tps}</b> TPS
                        </span>
                        <span className="hidden shrink-0 items-center gap-1 @md/chat:flex">
                            <b className="text-[var(--text-primary)] font-semibold">{liveStats.elapsed}</b>s
                        </span>
                        <span className="hidden shrink-0 items-center gap-1 @lg/chat:flex">
                            <b className="text-[var(--text-primary)] font-semibold">{liveStats.ttft}</b>s TTFT
                        </span>
                        <span className="flex shrink-0 items-center gap-1">
                            <b className="text-[var(--text-primary)] font-semibold">{liveStats.tokens}</b> tok
                        </span>
                    </div>
                )}
            </div>

            {/* Right: the context window. System status is hidden for this release. */}
            <div className="flex shrink-0 items-center gap-1">
            {/* <SystemStatusPopover /> */}
            <div 
                ref={containerRef}
                className="relative z-50 flex items-center gap-2"
                onMouseEnter={() => { if (!isPinned) setIsHovered(true); }}
                onMouseLeave={() => { if (!isPinned) setIsHovered(false); }}
            >
                <button
                    type="button"
                    onClick={() => {
                        setIsPinned(prev => !prev);
                    }}
                    className={`flex items-center gap-1 whitespace-nowrap text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer py-0.5 px-1.5 rounded ${
                        isOpen ? 'bg-white/[0.08] text-[var(--text-primary)]' : 'hover:bg-white/[0.04]'
                    }`}
                    title="Active safe context allocation (hardware-clamped to prevent OOM crash)"
                >
                    <span className="hidden @md/chat:inline">Context:</span>{' '}
                    <b className="text-[var(--text-primary)] font-semibold">{formatTokensK(totalActive)}</b> /{' '}
                    <span className="text-[var(--text-muted)]">{formatTokensK(totalLimit)}</span>{' '}
                    <span className="hidden text-[var(--text-muted)] opacity-80 @sm/chat:inline">({activePct}%)</span>
                </button>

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
                />
            </div>
            </div>
        </div>
    );
};
