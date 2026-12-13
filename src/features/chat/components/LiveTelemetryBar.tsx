import React from 'react';
import { ChatContextMeter } from '@cluaiz/ui/chat';
import { ContextWindowPopover, type ContextModelInfo, type CompactState } from '@cluaiz/ui/chat';
import { AUTO_COMPACT_PERCENT } from '../utils/compactChat';
import { ContextBreakdown, LivePerformanceStats, formatTokensK } from '../hooks/useChatTelemetry';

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

/** The App's line under the composer: @cluaiz/ui ChatContextMeter with the App's context details popup. */
export const LiveTelemetryBar: React.FC<LiveTelemetryBarProps> = ({ breakdown, liveStats, onInspectContext, onCompact, model, compact }) => (
    // No assumed size: an unknown limit shows "?" (before, 32k was shown for every unknown model)
    <ChatContextMeter liveStats={liveStats} used={breakdown?.total_active_tokens || 0} total={breakdown?.total_context_limit || 0}
        formatTokens={formatTokensK}
        popover={({ open, pinned, close }) => <ContextWindowPopover autoCompactPercent={AUTO_COMPACT_PERCENT} isOpen={open} onClose={close} breakdown={breakdown} isPinned={pinned}
            onInspectContext={onInspectContext} onCompact={onCompact} model={model} compact={compact} />} />
);
