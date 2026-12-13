import React, { useState } from 'react';
import { ChevronRight, Cloud, Cpu } from '../icon';
import { formatTokensK, formatDuration } from './formatters';
import { Button } from '../button';

/** One skill, plugin or MCP tool in the context panel (the Engine's context breakdown item). */
export interface ComponentTelemetryItem {
    id: string;
    name: string;
    status: string;
    category?: string;
    tokens?: number;
    icon_svg?: string;
    security_mode?: string;
    memory_cap_mb?: number;
    execution_latency_ms?: number;
    logs?: string[];
}

export interface CategoryTelemetryGroup {
    name?: string;
    count?: number;
    active_count?: number;
    tokens?: number;
    total_tokens?: number;
    percent?: number;
    items: ComponentTelemetryItem[];
}

/** What fills the model's context, as the Engine reports it. */
export interface ContextBreakdown {
    total_context_limit: number;
    model_native_context: number;
    total_active_tokens: number;
    active_percentage: number;
    messages_tokens: number;
    messages_percentage: number;
    system_prompt_tokens: number;
    system_prompt_percentage: number;
    skills_tokens: number;
    skills_percentage: number;
    plugins_tokens: number;
    plugins_percentage: number;
    mcp_tools_tokens: number;
    mcp_tools_percentage: number;
    free_space_tokens: number;
    free_space_percentage: number;
    active_tools?: string[];
    active_tools_count?: number;
    active_tools_tokens?: number;
    skills?: CategoryTelemetryGroup;
    plugins?: CategoryTelemetryGroup;
    mcp_tools?: CategoryTelemetryGroup;
}

/** The model the chat runs on, as the popover explains its context size */
export interface ContextModelInfo {
    /** Short name shown in the header */
    label: string;
    /** A provider (cloud) model: its context is the provider's, not a locally loaded one */
    cloud: boolean;
    /** Cloud only: providers.json gives this model's context size (else the Engine's default size is used) */
    listedContext?: boolean;
}

/** What compaction would do now, from the chat's messages (ChatWorkspace) */
export interface CompactState {
    /** Enough messages since the last compaction for a manual compaction (compactSession needs 2) */
    canCompact: boolean;
    /** Enough messages for the automatic compaction (ChatWorkspace waits for 4) */
    autoEligible: boolean;
}

export interface ContextWindowPopoverProps {
    /** The chat is compacted on its own at this share of the context (the App uses 80). */
    autoCompactPercent?: number;
    isOpen: boolean;
    onClose: () => void;
    breakdown: ContextBreakdown | null;
    model?: ContextModelInfo | null;
    compact?: CompactState;
    isPinned?: boolean;
    onInspectContext?: () => void;
    onCompact?: () => void;
}

type Category = 'skills' | 'plugins' | 'mcp';

/**
 * Segment colours are shades of the theme's accent, so the panel follows every theme and accent instead of
 * fixed blue / yellow / pink / orange / green (owner, 2026-11-29: "theme se colour manage nahi ho raha").
 */
const shade = (percent: number) => `color-mix(in srgb, var(--accent-color) ${percent}%, var(--bg-tertiary))`;
const SEGMENTS = { messages: shade(100), system: shade(70), skills: shade(50), plugins: shade(36), mcp: shade(24) };

const isItemActive = (i: ComponentTelemetryItem) =>
    i.status === 'active' || i.status === 'running' || i.status === 'completed' || Boolean(i.execution_latency_ms && i.execution_latency_ms > 0);

/**
 * The context panel above the chat input: how full the model's context is, what fills it, where its size
 * comes from (a local model's loaded context or a cloud provider's), and when the chat is compacted.
 *
 * Compaction follows the same idea as Claude Code and Codex: a chat is summarised on its own once it nears
 * the context size (here AUTO_COMPACT_PERCENT after an answer, with at least 4 new messages), and can be
 * compacted by hand earlier. When the context size is not known, nothing is compacted on its own and the
 * panel says so, instead of counting against an assumed size.
 */
export const ContextWindowPopover: React.FC<ContextWindowPopoverProps> = ({
    autoCompactPercent: AUTO_COMPACT_PERCENT = 80,
    isOpen,
    onClose,
    breakdown,
    model,
    compact,
    isPinned = false,
    onInspectContext,
    onCompact
}) => {
    const [openCategory, setOpenCategory] = useState<Category | null>(null);

    if (!isOpen) return null;

    // No assumed sizes: 0 means the Engine has not reported one yet
    const limit = breakdown?.total_context_limit || 0;
    const native = breakdown?.model_native_context || 0;
    const used = breakdown?.total_active_tokens || 0;
    const known = limit > 0;
    const usedPct = known ? Math.min(100, (used * 100) / limit) : 0;
    const autoAt = Math.round((limit * AUTO_COMPACT_PERCENT) / 100);
    const toAuto = Math.max(0, autoAt - used);
    const pct = (tokens: number) => (known ? Number(((tokens * 100) / limit).toFixed(1)) : 0);

    const groups: Record<Category, { label: string; items: ComponentTelemetryItem[]; tokens: number; color: string; note: string }> = {
        skills: { label: 'Skills', items: (breakdown?.skills?.items || []).filter(isItemActive), tokens: breakdown?.skills_tokens || 0, color: SEGMENTS.skills, note: 'Instructions of the skills used in this chat.' },
        plugins: { label: 'Plugins', items: (breakdown?.plugins?.items || []).filter(isItemActive), tokens: breakdown?.plugins_tokens || 0, color: SEGMENTS.plugins, note: 'Tool descriptions of the plugins used in this chat.' },
        mcp: { label: 'Connectors (MCP)', items: (breakdown?.mcp_tools?.items || []).filter(isItemActive), tokens: breakdown?.mcp_tools_tokens || 0, color: SEGMENTS.mcp, note: 'Tool descriptions of the MCP connectors used in this chat.' },
    };
    const messagesTokens = breakdown?.messages_tokens || 0;
    const systemTokens = breakdown?.system_prompt_tokens || 0;

    // Where the size comes from, in one line
    const sizeLine = !known
        ? 'The context size is not known yet. It is reported once the model is loaded or a message is sent.'
        : model?.cloud
            ? model.listedContext
                ? `${formatTokensK(limit)} tokens, the size this provider model is saved with.`
                : `${formatTokensK(limit)} tokens: the provider gave no size for this model, so the Engine uses its default. Set the real size in Toolkit > AI Models.`
            : native > limit
                ? `${formatTokensK(limit)} tokens loaded of the model's ${formatTokensK(native)}. The loaded size depends on free memory (Settings > LLM Inference).`
                : `${formatTokensK(limit)} tokens loaded, the model's full context.`;

    const compactLine = !known
        ? 'Automatic compaction is off until the context size is known.'
        : usedPct >= AUTO_COMPACT_PERCENT
            ? compact?.autoEligible
                ? 'Over the limit: the chat is compacted after this answer.'
                : 'Over the limit, but there are too few new messages to compact yet.'
            : `Compacted on its own at ${AUTO_COMPACT_PERCENT}% (${formatTokensK(autoAt)}). ${formatTokensK(toAuto)} tokens to go.`;

    const Row = ({ color, label, tokens, category }: { color: string; label: string; tokens: number; category?: Category }) => {
        const count = category ? groups[category].items.length : 0;
        const expandable = Boolean(category);
        const open = category !== undefined && openCategory === category;
        const content = (
            <>
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: color }} />
                <span className="flex-1 min-w-0 truncate text-left text-[var(--text-secondary)]">
                    {label}{category ? <span className="text-[var(--text-muted)]"> · {count}</span> : null}
                </span>
                <span className="tabular-nums text-[var(--text-primary)] font-semibold">{formatTokensK(tokens)}</span>
                <span className="w-10 text-right tabular-nums text-[var(--text-muted)]">{pct(tokens)}%</span>
                {expandable && <ChevronRight size={13} className={`shrink-0 text-[var(--text-muted)] transition-transform ${open ? 'rotate-90' : ''}`} />}
            </>
        );
        if (!expandable) return <div className="flex items-center gap-sm px-sm py-1.5 pr-[27px]">{content}</div>;
        return (
            <Button variant="bare"
                type="button"
                aria-expanded={open}
                onClick={() => setOpenCategory(prev => (prev === category ? null : category!))}
                className="w-full flex items-center gap-sm px-sm py-1.5 rounded-[var(--radius-md)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
            >
                {content}
            </Button>
        );
    };

    const Items = ({ category }: { category: Category }) => {
        const group = groups[category];
        return (
            <div className="ml-lg mr-xs mb-xs pl-md border-l border-[var(--border-color)] flex flex-col gap-xs py-xs">
                <span className="text-2xs text-[var(--text-muted)]">{group.note}</span>
                {group.items.length === 0 ? (
                    <span className="text-px-10.5 text-[var(--text-muted)] italic">None used in this chat yet.</span>
                ) : group.items.map(item => (
                    <div key={item.id || item.name} className="flex items-center gap-sm text-xs">
                        <span className="flex-1 min-w-0 truncate font-medium text-[var(--text-primary)]">{item.name || item.id}</span>
                        {item.execution_latency_ms ? <span className="text-2xs text-[var(--text-muted)] tabular-nums">{formatDuration(item.execution_latency_ms)}</span> : null}
                        {item.tokens ? <span className="text-2xs text-[var(--text-muted)] tabular-nums">{formatTokensK(item.tokens)} tok</span> : null}
                        <span className="text-px-9.5 font-semibold px-1.5 py-px rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                            {item.status === 'running' ? 'Running' : item.status === 'failed' ? 'Failed' : 'Used'}
                        </span>
                    </div>
                ))}
            </div>
        );
    };

    return (
        <>
            {isPinned && <div className="fixed inset-0 z-[80]" onClick={onClose} />}

            <div
                className="absolute bottom-full right-0 mb-1.5 w-[330px] max-w-[calc(100vw-1rem)] max-h-[min(520px,70vh)] overflow-y-auto z-[90] rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] shadow-[var(--shadow-overlay)] p-md custom-scrollbar text-xs text-[var(--text-primary)] select-none font-[family-name:var(--font-family)]"
                role="dialog"
                aria-label="Context window"
            >
                {/* Header: the model and where it runs */}
                <div className="flex items-center gap-sm mb-sm">
                    <span className="text-sm font-bold">Context</span>
                    {model && (
                        <span className="ml-auto flex min-w-0 items-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] px-1.5 py-0.5 text-2xs text-[var(--text-secondary)]">
                            {model.cloud ? <Cloud size={11} className="shrink-0" /> : <Cpu size={11} className="shrink-0" />}
                            <span className="font-semibold shrink-0">{model.cloud ? 'Cloud' : 'Local'}</span>
                            <span className="truncate max-w-[150px] text-[var(--text-muted)]">{model.label}</span>
                        </span>
                    )}
                </div>

                {/* Usage and the bar, with a mark where automatic compaction starts */}
                <div className="flex items-baseline gap-1.5 mb-1.5">
                    <span className="text-px-15 font-bold tabular-nums">{formatTokensK(used)}</span>
                    <span className="text-[var(--text-muted)] tabular-nums">/ {known ? formatTokensK(limit) : '?'}</span>
                    {known && <span className="ml-auto text-[var(--text-muted)] tabular-nums">{usedPct.toFixed(1)}% used</span>}
                </div>
                <div className="relative h-2 rounded-full bg-[var(--bg-tertiary)] mb-1.5">
                    <div className="absolute inset-0 flex rounded-full overflow-hidden">
                        <div style={{ width: `${pct(messagesTokens)}%`, background: SEGMENTS.messages }} />
                        <div style={{ width: `${pct(systemTokens)}%`, background: SEGMENTS.system }} />
                        <div style={{ width: `${pct(groups.skills.tokens)}%`, background: SEGMENTS.skills }} />
                        <div style={{ width: `${pct(groups.plugins.tokens)}%`, background: SEGMENTS.plugins }} />
                        <div style={{ width: `${pct(groups.mcp.tokens)}%`, background: SEGMENTS.mcp }} />
                    </div>
                    {known && (
                        <div
                            className="absolute -top-0.5 -bottom-0.5 w-0.5 rounded-full bg-[var(--text-secondary)]"
                            style={{ left: `${AUTO_COMPACT_PERCENT}%` }}
                            title={`Automatic compaction at ${AUTO_COMPACT_PERCENT}%`}
                        />
                    )}
                </div>
                <p className="text-px-10.5 leading-snug text-[var(--text-muted)] mb-sm">{sizeLine}</p>

                {/* What fills it; Skills, Plugins and Connectors open to the tools used */}
                <div className="flex flex-col border-t border-[var(--border-color)] pt-1.5 -mx-xs">
                    <Row color={SEGMENTS.messages} label="Messages" tokens={messagesTokens} />
                    <Row color={SEGMENTS.system} label="System prompt" tokens={systemTokens} />
                    {(['skills', 'plugins', 'mcp'] as Category[]).map(category => (
                        <React.Fragment key={category}>
                            <Row color={groups[category].color} label={groups[category].label} tokens={groups[category].tokens} category={category} />
                            {openCategory === category && <Items category={category} />}
                        </React.Fragment>
                    ))}
                    {known && <Row color="var(--bg-tertiary)" label="Free" tokens={Math.max(0, limit - used)} />}
                </div>

                {/* Compaction */}
                <div className="mt-1.5 border-t border-[var(--border-color)] pt-sm flex items-start gap-sm">
                    <p className="flex-1 text-px-10.5 leading-snug text-[var(--text-muted)]">{compactLine}</p>
                    {onCompact && compact?.canCompact && (
                        <Button variant="bare"
                            type="button"
                            onClick={() => { onClose(); onCompact(); }}
                            title="Replace the chat so far with a short summary; the messages stay visible"
                            className="shrink-0 rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-primary)] px-2.5 py-xs text-px-10.5 font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] transition-colors cursor-pointer"
                        >
                            Compact now
                        </Button>
                    )}
                </div>

                {onInspectContext && (
                    <Button variant="bare"
                        type="button"
                        onClick={() => { onClose(); onInspectContext(); }}
                        className="mt-sm w-full flex items-center justify-center gap-xs rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-primary)] px-sm py-1.5 text-px-10.5 font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] transition-colors cursor-pointer"
                    >
                        Inspect reports, preview and jobs
                        <ChevronRight size={12} className="text-[var(--text-muted)]" />
                    </Button>
                )}
            </div>
        </>
    );
};
