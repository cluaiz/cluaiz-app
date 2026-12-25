import React from 'react';
import { Button } from '../button';

export interface ChatLiveStats {
    tps: string | number;
    ttft: string;
    elapsed: string;
    tokens: number | string;
    isStreaming: boolean;
}

export interface ChatContextMeterProps {
    /** Live speed while an answer streams (left side); hidden when not streaming. */
    liveStats?: ChatLiveStats;
    /** Tokens in the context now. */
    used: number;
    /** The model's context size; 0 or missing shows "?". */
    total?: number;
    /** Formats a token count (the App uses 431, 15.5k, 1M). */
    formatTokens?: (n: number) => string;
    /** Details popup next to the meter; gets the open state and a close function. */
    popover?: (api: { open: boolean; pinned: boolean; close(): void }) => React.ReactNode;
}

const defaultFormat = (n: number) => n >= 1048576 ? `${+(n / 1048576).toFixed(1)}M` : n >= 1024 ? `${Math.floor(n / 102.4) / 10}k` : String(n);

/**
 * The line under the App's composer: live TPS / time / TTFT / tokens while streaming on the left, and
 * "Context: used / total (pct%)" on the right. Hover opens the details popup, a click keeps it open.
 */
export function ChatContextMeter({ liveStats, used, total = 0, formatTokens = defaultFormat, popover }: ChatContextMeterProps) {
    const [isPinned, setIsPinned] = React.useState(false);
    const [isHovered, setIsHovered] = React.useState(false);
    const containerRef = React.useRef<HTMLDivElement>(null);
    const activePct = total > 0 ? Number(((used * 100) / total).toFixed(1)) : 0;
    const isOpen = isPinned || isHovered;

    React.useEffect(() => {
        if (!isPinned) return;
        const away = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) { setIsPinned(false); setIsHovered(false); }
        };
        document.addEventListener('mousedown', away);
        return () => document.removeEventListener('mousedown', away);
    }, [isPinned]);

    return (
        // 10.5px at the default text size; follows Settings > Theme > Text size
        <div className="relative z-30 flex items-center justify-between px-2.5 py-xs text-px-10.5 text-[var(--text-muted)] select-none font-[family-name:var(--font-family)]"
            style={{ fontFamily: 'var(--font-family)' }} data-chat-context-meter>
            <div className="flex min-w-0 flex-1 items-center gap-md overflow-hidden whitespace-nowrap min-h-[0.9rem]">
                {liveStats?.isStreaming && (
                    // Narrow chat: speed and tokens only; time and first-token time join from 448px of chat width
                    <div className="flex min-w-0 items-center gap-2.5 text-[var(--text-muted)]">
                        <span className="flex shrink-0 items-center gap-xs"><b className="text-[var(--text-primary)] font-semibold">{liveStats.tps}</b> TPS</span>
                        <span className="hidden shrink-0 items-center gap-xs @md/chat:flex"><b className="text-[var(--text-primary)] font-semibold">{liveStats.elapsed}</b>s</span>
                        <span className="hidden shrink-0 items-center gap-xs @lg/chat:flex"><b className="text-[var(--text-primary)] font-semibold">{liveStats.ttft}</b>s TTFT</span>
                        <span className="flex shrink-0 items-center gap-xs"><b className="text-[var(--text-primary)] font-semibold">{liveStats.tokens}</b> tok</span>
                    </div>
                )}
            </div>
            <div className="flex shrink-0 items-center gap-xs">
                <div ref={containerRef} className="relative z-dropdown flex items-center gap-sm"
                    onMouseEnter={() => { if (!isPinned) setIsHovered(true); }}
                    onMouseLeave={() => { if (!isPinned) setIsHovered(false); }}>
                    <Button variant="bare" type="button" onClick={() => setIsPinned(prev => !prev)}
                        className={`flex items-center gap-xs whitespace-nowrap text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer py-0.5 px-1.5 rounded-sm ${isOpen ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]' : 'hover:bg-[var(--bg-tertiary)]'}`}
                        title="How full the model's context is; click to keep the details open">
                        <span className="hidden @md/chat:inline">Context:</span>{' '}
                        <b className="text-[var(--text-primary)] font-semibold">{formatTokens(used)}</b> /{' '}
                        <span className="text-[var(--text-muted)]">{total > 0 ? formatTokens(total) : '?'}</span>{' '}
                        {total > 0 && <span className="hidden text-[var(--text-muted)] opacity-80 @sm/chat:inline">({activePct}%)</span>}
                    </Button>
                    {popover?.({ open: isOpen, pinned: isPinned, close: () => { setIsPinned(false); setIsHovered(false); } })}
                </div>
            </div>
        </div>
    );
}

/** The ring keeps the text colour up to `from` percent, is the warning colour at `warn` and the error colour when the context is full. */
const FILL = { from: 50, warn: 75, full: 100 };
/** The pointer has this long (ms) to go from the ring to its details. */
const WAY_MS = 220;

function ringColour(percent: number): string {
    const share = (from: number, to: number) => Math.round(Math.min(1, Math.max(0, (percent - from) / (to - from))) * 100);
    return percent <= FILL.warn ? `color-mix(in oklab, var(--status-warning) ${share(FILL.from, FILL.warn)}%, currentColor)` : `color-mix(in oklab, var(--status-error) ${share(FILL.warn, FILL.full)}%, var(--status-warning))`;
}

/**
 * How full the context is, as a small ring in the composer's tool row. The pointer or the keyboard on it opens the details
 * (`popover`, over the message box), a click or a tap keeps them open. Without `popover` the numbers stand in its tooltip.
 */
export function ChatContextRing({ used, total = 0, formatTokens = defaultFormat, popover }: Omit<ChatContextMeterProps, 'liveStats'>) {
    const [pinned, setPinned] = React.useState(false), [near, setNear] = React.useState(false), own = React.useRef<HTMLDivElement>(null), leaving = React.useRef<ReturnType<typeof setTimeout>>(undefined);
    const percent = total > 0 ? Math.min(100, used * 100 / total) : 0, open = pinned || near;
    const close = () => { clearTimeout(leaving.current); setPinned(false); setNear(false); };
    const come = () => { clearTimeout(leaving.current); setNear(true); };
    React.useEffect(() => () => clearTimeout(leaving.current), []);
    React.useEffect(() => {
        if (!open) return;
        const away = (event: PointerEvent) => { if (!own.current?.contains(event.target as Node)) close(); };
        document.addEventListener('pointerdown', away);
        return () => document.removeEventListener('pointerdown', away);
    }, [open]);
    const name = total > 0 ? `${formatTokens(used)} of ${formatTokens(total)} context used (${+percent.toFixed(1)}%)` : `${formatTokens(used)} context used, the size is not known yet`;
    return <div ref={own} data-chat-context-meter className="shrink-0" onMouseEnter={come} onMouseLeave={() => { leaving.current = setTimeout(() => setNear(false), WAY_MS); }}
        onKeyDown={event => { if (event.key === 'Escape' && open) { event.preventDefault(); close(); } }}
        onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setNear(false); }}>
        <Button variant="bare" type="button" aria-label={name} title={popover ? undefined : name} aria-expanded={popover ? open : undefined}
            onClick={() => setPinned(value => !value)} onFocus={event => { if (event.currentTarget.matches(':focus-visible')) come(); }}
            className={`ui-chat-chip cursor-pointer transition-colors hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)] ${open ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>
            <svg viewBox="0 0 20 20" aria-hidden="true" className="-rotate-90" fill="none" strokeWidth="3.4">
                <circle cx="10" cy="10" r="7.5" stroke="currentColor" opacity="0.25" />
                {total > 0 && <circle cx="10" cy="10" r="7.5" pathLength="100" strokeLinecap="round" strokeDasharray={`${Math.max(2, percent)} 100`} className="transition-[stroke,stroke-dasharray] duration-slow" style={{ stroke: ringColour(percent) }} />}
            </svg>
        </Button>
        {/* It hangs on the message box, so it fits in a narrow chat too */}
        <div className="absolute inset-x-0 top-0 [&>[role=dialog]]:max-w-full [&>[role=dialog]]:left-0 [&>[role=dialog]]:right-auto">{popover?.({ open, pinned, close })}</div>
    </div>;
}
