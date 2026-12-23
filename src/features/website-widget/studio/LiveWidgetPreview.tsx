import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import * as Icons from '@cluaiz/ui/icon';
import { ChatView, FaqView, FormView, HomeView, type PreviewMessage } from './PreviewViews';
import { LauncherIcon } from './WidgetIcons';
import type { WidgetStudioConfig } from './types';

type WindowTab = 'home' | 'chat' | 'faq' | 'form';

interface PositionPatch {
    horizontal: 'left' | 'right';
    vertical: 'top' | 'bottom';
    offsetX: number;
    offsetY: number;
}

interface DragState {
    kind: 'launcher' | 'window';
    startX: number;
    startY: number;
    originLeft: number;
    originTop: number;
    curLeft: number;
    curTop: number;
    elWidth: number;
    elHeight: number;
    moved: boolean;
}

function contrastForHex(hex: string): string {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return '#ffffff';
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '#ffffff';
    return (r * 299 + g * 587 + b * 114) / 1000 >= 150 ? '#111827' : '#ffffff';
}

function buildWidgetVars(config: WidgetStudioConfig): CSSProperties {
    const accent = config.window.accentMode === 'custom' && config.window.customAccent
        ? config.window.customAccent
        : 'var(--accent-color)';
    const accentFg = config.window.accentMode === 'custom' && config.window.customAccent
        ? contrastForHex(config.window.customAccent)
        : 'var(--accent-contrast)';

    if (config.window.theme === 'light') {
        return {
            '--w-bg': '#f8fafc',
            '--w-surface': '#ffffff',
            '--w-well': '#f1f5f9',
            '--w-text': '#0f172a',
            '--w-muted': '#475569',
            '--w-border': '#e2e8f0',
            '--w-accent': accent,
            '--w-accent-fg': accentFg,
        } as CSSProperties;
    }
    if (config.window.theme === 'dark') {
        return {
            '--w-bg': '#0b0d12',
            '--w-surface': '#13161f',
            '--w-well': '#1c202c',
            '--w-text': '#f8fafc',
            '--w-muted': '#94a3b8',
            '--w-border': '#272c3a',
            '--w-accent': accent,
            '--w-accent-fg': accentFg,
        } as CSSProperties;
    }
    return {
        '--w-bg': 'var(--bg-primary)',
        '--w-surface': 'var(--bg-secondary)',
        '--w-well': 'var(--bg-tertiary)',
        '--w-text': 'var(--text-primary)',
        '--w-muted': 'var(--text-secondary)',
        '--w-border': 'var(--border-color)',
        '--w-accent': accent,
        '--w-accent-fg': accentFg,
    } as CSSProperties;
}

const WINDOW_HEIGHT: Record<WidgetStudioConfig['window']['size'], number> = {
    compact: 380,
    standard: 460,
    tall: 540,
};

const LAUNCHER_DIM: Record<WidgetStudioConfig['launcher']['size'], string> = {
    sm: 'h-[44px] min-w-[44px]',
    md: 'h-[52px] min-w-[52px]',
    lg: 'h-[60px] min-w-[60px]',
};

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

export function LiveWidgetPreview({
    config,
    open,
    visible,
    onOpenChange,
    onPositionChange,
    onLayoutChange,
}: {
    config: WidgetStudioConfig;
    open: boolean;
    visible: boolean;
    onOpenChange: (open: boolean) => void;
    onPositionChange: (patch: PositionPatch) => void;
    onLayoutChange: (layout: WidgetStudioConfig['window']['layout']) => void;
}) {
    const overlayRef = useRef<HTMLDivElement>(null);
    const widgetRef = useRef<HTMLDivElement>(null);
    const [drag, setDrag] = useState<DragState | null>(null);
    const [winTab, setWinTab] = useState<WindowTab>(config.window.startView);
    const [messages, setMessages] = useState<PreviewMessage[]>(() => [
        { id: 'greet', role: 'assistant', text: config.identity.greeting || 'Hi! How can I help you?' },
    ]);
    const [draft, setDraft] = useState('');
    const [typing, setTyping] = useState(false);
    const [handoffActive, setHandoffActive] = useState(false);
    const [expandedFaq, setExpandedFaq] = useState<string | null>(config.content.faqs[0]?.id ?? null);
    const [faqSearch, setFaqSearch] = useState('');
    const [formSubmitted, setFormSubmitted] = useState(false);
    const timerRef = useRef<number | null>(null);

    useEffect(() => {
        setWinTab(config.window.startView);
    }, [config.window.startView]);

    useEffect(() => {
        setMessages(prev =>
            prev.length === 1 && prev[0].id === 'greet'
                ? [{ id: 'greet', role: 'assistant', text: config.identity.greeting || 'Hi! How can I help you?' }]
                : prev,
        );
    }, [config.identity.greeting]);

    useEffect(() => () => {
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    }, []);

    const widgetVars = useMemo(() => buildWidgetVars(config), [config]);

    if (!visible) return null;

    const sendPreviewText = (raw: string) => {
        const text = raw.trim();
        if (!text) return;
        onOpenChange(true);
        setWinTab('chat');
        setDraft('');
        setMessages(prev => [...prev, { id: `u-${Date.now()}`, role: 'user', text }]);
        if (handoffActive || config.behavior.mode === 'human-only') {
            setMessages(prev => [
                ...prev,
                { id: `s-${Date.now()}`, role: 'system', text: 'Preview: routed to team Inbox queue.' },
            ]);
            return;
        }
        setTyping(true);
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => {
            const lower = text.toLowerCase();
            const match = config.content.faqs.find(
                faq =>
                    faq.question.toLowerCase().includes(lower) ||
                    lower.includes(faq.question.toLowerCase().slice(0, 14)),
            );
            const replyText = lower.includes('human') || lower.includes('person')
                ? 'I can connect you with a teammate. Use "Talk to a human" below in this preview.'
                : match
                    ? match.answer
                    : `Preview reply: On your live site, ${config.identity.name || 'the assistant'} answers from your linked Work project.`;
            setTyping(false);
            setMessages(prev => [...prev, { id: `a-${Date.now()}`, role: 'assistant', text: replyText }]);
        }, 420);
    };

    const requestHandoff = () => {
        setHandoffActive(true);
        setMessages(prev => [
            ...prev,
            {
                id: `h-${Date.now()}`,
                role: 'system',
                text: `Waiting for team (offline form after ${config.behavior.handoffTimeoutSecs}s).`,
            },
        ]);
    };

    const resetPreview = () => {
        setHandoffActive(false);
        setFormSubmitted(false);
        setMessages([{ id: 'greet', role: 'assistant', text: config.identity.greeting || 'Hi! How can I help you?' }]);
        setWinTab(config.window.startView);
    };

    const startDrag = (kind: 'launcher' | 'window', event: ReactPointerEvent<HTMLElement>) => {
        if (event.button !== 0) return;
        const container = overlayRef.current?.getBoundingClientRect();
        const el = widgetRef.current?.getBoundingClientRect();
        if (!container || !el) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setDrag({
            kind,
            startX: event.clientX,
            startY: event.clientY,
            originLeft: el.left - container.left,
            originTop: el.top - container.top,
            curLeft: el.left - container.left,
            curTop: el.top - container.top,
            elWidth: el.width,
            elHeight: el.height,
            moved: false,
        });
    };

    const moveDrag = (event: ReactPointerEvent<HTMLElement>) => {
        if (!drag) return;
        const container = overlayRef.current?.getBoundingClientRect();
        if (!container) return;
        const dx = event.clientX - drag.startX;
        const dy = event.clientY - drag.startY;
        const moved = drag.moved || Math.hypot(dx, dy) > 5;
        const curLeft = clamp(drag.originLeft + dx, 8, Math.max(8, container.width - drag.elWidth - 8));
        const curTop = clamp(drag.originTop + dy, 8, Math.max(8, container.height - drag.elHeight - 8));
        setDrag(prev => (prev ? { ...prev, curLeft, curTop, moved } : null));
    };

    const endDrag = (event: ReactPointerEvent<HTMLElement>) => {
        if (!drag) return;
        const finished = drag;
        setDrag(null);
        const container = overlayRef.current?.getBoundingClientRect();
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
        if (!finished.moved) {
            if (finished.kind === 'launcher') onOpenChange(true);
            return;
        }
        if (!container) return;
        const centerX = finished.curLeft + finished.elWidth / 2;
        const centerY = finished.curTop + finished.elHeight / 2;
        const horizontal: 'left' | 'right' = centerX < container.width / 2 ? 'left' : 'right';
        const vertical: 'top' | 'bottom' = centerY < container.height / 2 ? 'top' : 'bottom';
        const rawX = horizontal === 'left'
            ? finished.curLeft
            : container.width - (finished.curLeft + finished.elWidth);
        const rawY = vertical === 'top'
            ? finished.curTop
            : container.height - (finished.curTop + finished.elHeight);
        onPositionChange({
            horizontal,
            vertical,
            offsetX: Math.round(clamp(rawX, 8, 64)),
            offsetY: Math.round(clamp(rawY, 8, 64)),
        });
    };

    const snapQuadrant = (() => {
        if (!drag || !overlayRef.current) return null;
        const rect = overlayRef.current.getBoundingClientRect();
        const cx = drag.curLeft + drag.elWidth / 2;
        const cy = drag.curTop + drag.elHeight / 2;
        return `${cy < rect.height / 2 ? 'top' : 'bottom'}-${cx < rect.width / 2 ? 'left' : 'right'}`;
    })();

    const isFooterLayout = config.window.layout === 'footer';
    const isSolidHeader = config.window.headerStyle === 'solid';
    const offsetX = clamp(config.launcher.offsetX, 8, 64);
    const offsetY = clamp(config.launcher.offsetY, 8, 64);

    const dockedPositionStyle: CSSProperties = drag
        ? { left: drag.curLeft, top: drag.curTop, right: 'auto', bottom: 'auto' }
        : isFooterLayout && open
            ? {
                bottom: 0,
                left: config.launcher.horizontal === 'left' ? offsetX : 'auto',
                right: config.launcher.horizontal === 'right' ? offsetX : 'auto',
            }
            : {
                [config.launcher.horizontal]: offsetX,
                [config.launcher.vertical]: offsetY,
            };

    const shapeClass = config.launcher.shape === 'circle'
        ? 'rounded-full'
        : config.launcher.shape === 'rounded'
            ? 'rounded-lg'
            : 'rounded-full px-md';

    const navItems: Array<{ id: WindowTab; label: string; Icon: typeof Icons.Home }> = [
        { id: 'home', label: 'Home', Icon: Icons.Home },
        { id: 'chat', label: 'Chat', Icon: Icons.MessageSquare },
        { id: 'faq', label: 'FAQ', Icon: Icons.HelpCircle },
        { id: 'form', label: 'Form', Icon: Icons.FileText },
    ];

    const cornerGuides = [
        { id: 'top-left', label: 'Top left', cls: 'left-3 top-3' },
        { id: 'top-right', label: 'Top right', cls: 'right-3 top-3' },
        { id: 'bottom-left', label: 'Bottom left', cls: 'left-3 bottom-3' },
        { id: 'bottom-right', label: 'Bottom right', cls: 'right-3 bottom-3' },
    ];

    return (
        <div
            ref={overlayRef}
            className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
            aria-label="Live floating widget preview"
        >
            {/* Corner drop guides shown only while dragging */}
            {drag?.moved && (
                <>
                    {cornerGuides.map(guide => {
                        const active = snapQuadrant === guide.id;
                        return (
                            <div
                                key={guide.id}
                                className={`absolute flex h-16 w-32 items-center justify-center rounded-lg border-2 border-dashed text-xs font-medium transition-colors ${guide.cls} ${
                                    active
                                        ? 'border-[var(--accent-color)] bg-[var(--bg-secondary)] text-[var(--text-primary)]'
                                        : 'border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-muted)] opacity-85'
                                }`}
                            >
                                {guide.label}
                            </div>
                        );
                    })}
                    <div className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full border border-[var(--border-color)] bg-[var(--bg-secondary)] px-md py-xs text-xs text-[var(--text-primary)] shadow-[var(--shadow-md)]">
                        Drop in any corner to snap
                    </div>
                </>
            )}

            {!open ? (
                <div
                    ref={widgetRef}
                    style={dockedPositionStyle}
                    className={`pointer-events-auto absolute flex flex-col gap-xs ${
                        config.launcher.horizontal === 'left' ? 'items-start' : 'items-end'
                    } ${drag?.moved ? '' : 'transition-[top,left,right,bottom] duration-200'}`}
                >
                    {config.launcher.showTeaser && config.launcher.vertical === 'bottom' && !drag?.moved && (
                        <div
                            style={{
                                ...widgetVars,
                                backgroundColor: 'var(--w-surface)',
                                borderColor: 'var(--w-border)',
                                color: 'var(--w-text)',
                            }}
                            className="max-w-56 rounded-lg border px-md py-sm text-xs shadow-[var(--shadow-md)]"
                        >
                            {config.identity.greeting || 'Hi! How can we help?'}
                        </div>
                    )}
                    <button
                        type="button"
                        onPointerDown={e => startDrag('launcher', e)}
                        onPointerMove={moveDrag}
                        onPointerUp={endDrag}
                        onPointerCancel={endDrag}
                        style={{
                            ...widgetVars,
                            backgroundColor: 'var(--w-accent)',
                            color: 'var(--w-accent-fg)',
                        }}
                        className={`relative flex cursor-grab touch-none items-center justify-center gap-xs shadow-[var(--shadow-lg)] active:cursor-grabbing ${LAUNCHER_DIM[config.launcher.size]} ${shapeClass}`}
                        title="Click to open chat · Drag to move corner"
                        aria-label="Open or drag widget launcher"
                    >
                        <LauncherIcon
                            id={config.launcher.icon}
                            size={config.launcher.size === 'lg' ? 22 : config.launcher.size === 'sm' ? 16 : 20}
                        />
                        {config.launcher.shape === 'pill' && (
                            <span className="whitespace-nowrap text-xs font-semibold">
                                {config.launcher.label || 'Chat with us'}
                            </span>
                        )}
                        {config.launcher.showUnreadBadge && (
                            <span
                                className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--status-error)] px-1 text-2xs font-semibold"
                                style={{ color: '#ffffff' }}
                            >
                                1
                            </span>
                        )}
                    </button>
                    {config.launcher.showTeaser && config.launcher.vertical === 'top' && !drag?.moved && (
                        <div
                            style={{
                                ...widgetVars,
                                backgroundColor: 'var(--w-surface)',
                                borderColor: 'var(--w-border)',
                                color: 'var(--w-text)',
                            }}
                            className="max-w-56 rounded-lg border px-md py-sm text-xs shadow-[var(--shadow-md)]"
                        >
                            {config.identity.greeting || 'Hi! How can we help?'}
                        </div>
                    )}
                </div>
            ) : (
                <div
                    ref={widgetRef}
                    style={{
                        ...widgetVars,
                        ...dockedPositionStyle,
                        height: isFooterLayout
                            ? Math.min(WINDOW_HEIGHT[config.window.size], 420)
                            : WINDOW_HEIGHT[config.window.size],
                        width: isFooterLayout ? 'min(26rem, calc(100% - 1.5rem))' : 'min(23rem, calc(100% - 1.5rem))',
                        maxHeight: 'calc(100% - 4rem)',
                        backgroundColor: 'var(--w-bg)',
                        borderColor: 'var(--w-border)',
                    }}
                    className={`pointer-events-auto absolute flex flex-col overflow-hidden border shadow-[var(--shadow-lg)] ${
                        isFooterLayout && !drag ? 'rounded-t-lg rounded-b-none border-b-0' : 'rounded-lg'
                    } ${drag?.moved ? '' : 'transition-[top,left,right,bottom] duration-200'}`}
                    role="region"
                    aria-label="Draggable live chat window preview"
                >
                    {/* Footer / Mobile-app style drag grip */}
                    {isFooterLayout && (
                        <div
                            onPointerDown={e => startDrag('window', e)}
                            onPointerMove={moveDrag}
                            onPointerUp={endDrag}
                            onPointerCancel={endDrag}
                            className="flex cursor-grab touch-none justify-center py-xs active:cursor-grabbing"
                            style={{ backgroundColor: isSolidHeader ? 'var(--w-accent)' : 'var(--w-surface)' }}
                            title="Drag to snap left or right"
                        >
                            <span
                                className="h-1 w-10 rounded-full opacity-40"
                                style={{ backgroundColor: isSolidHeader ? 'var(--w-accent-fg)' : 'var(--w-muted)' }}
                            />
                        </div>
                    )}

                    {/* Header (draggable to snap to any corner) */}
                    <div
                        onPointerDown={e => {
                            if ((e.target as HTMLElement).closest('button')) return;
                            startDrag('window', e);
                        }}
                        onPointerMove={moveDrag}
                        onPointerUp={endDrag}
                        onPointerCancel={endDrag}
                        className="flex cursor-grab touch-none items-center justify-between gap-sm px-md py-sm active:cursor-grabbing"
                        style={
                            isSolidHeader
                                ? { backgroundColor: 'var(--w-accent)', color: 'var(--w-accent-fg)' }
                                : {
                                    backgroundColor: 'var(--w-surface)',
                                    color: 'var(--w-text)',
                                    borderBottom: '1px solid var(--w-border)',
                                }
                        }
                        title="Drag header to move chat window to any corner"
                    >
                        <div className="flex min-w-0 items-center gap-sm">
                            <div
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                                style={
                                    isSolidHeader
                                        ? { backgroundColor: 'rgba(255,255,255,0.18)', color: 'var(--w-accent-fg)' }
                                        : { backgroundColor: 'var(--w-accent)', color: 'var(--w-accent-fg)' }
                                }
                            >
                                <LauncherIcon id={config.launcher.icon} size={16} />
                            </div>
                            <div className="min-w-0">
                                <div className="truncate text-sm font-semibold">
                                    {config.identity.name || 'Support Assistant'}
                                </div>
                                <div className="truncate text-2xs opacity-85">
                                    {handoffActive ? 'Waiting for team member' : config.identity.subtitle || 'Online'}
                                </div>
                            </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-0.5">
                            <button
                                type="button"
                                onClick={() => onLayoutChange(isFooterLayout ? 'floating' : 'footer')}
                                className="rounded-md p-xs opacity-85 hover:opacity-100"
                                title={isFooterLayout ? 'Switch to classic floating popup' : 'Switch to bottom footer / mobile layout'}
                                aria-label="Toggle chat layout mode"
                            >
                                {isFooterLayout ? <Icons.Maximize2 size={14} aria-hidden="true" /> : <Icons.Smartphone size={14} aria-hidden="true" />}
                            </button>
                            <button
                                type="button"
                                onClick={resetPreview}
                                className="rounded-md p-xs opacity-85 hover:opacity-100"
                                title="Reset preview chat"
                                aria-label="Reset preview chat"
                            >
                                <Icons.RotateCcw size={14} aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                onClick={() => onOpenChange(false)}
                                className="rounded-md p-xs opacity-85 hover:opacity-100"
                                title="Minimize to launcher"
                                aria-label="Minimize chat window"
                            >
                                <Icons.Minus size={15} aria-hidden="true" />
                            </button>
                        </div>
                    </div>

                    {winTab === 'home' && (
                        <HomeView
                            config={config}
                            onStartChat={() => setWinTab('chat')}
                            onQuickReply={sendPreviewText}
                            onOpenFaq={id => {
                                setExpandedFaq(id);
                                setWinTab('faq');
                            }}
                        />
                    )}
                    {winTab === 'chat' && (
                        <ChatView
                            config={config}
                            messages={messages}
                            draft={draft}
                            typing={typing}
                            handoffActive={handoffActive}
                            onDraftChange={setDraft}
                            onSend={() => sendPreviewText(draft)}
                            onQuickReply={sendPreviewText}
                            onRequestHandoff={requestHandoff}
                        />
                    )}
                    {winTab === 'faq' && (
                        <FaqView
                            config={config}
                            expandedId={expandedFaq}
                            search={faqSearch}
                            onSearchChange={setFaqSearch}
                            onToggle={id => setExpandedFaq(prev => (prev === id ? null : id))}
                        />
                    )}
                    {winTab === 'form' && (
                        <FormView
                            config={config}
                            submitted={formSubmitted}
                            onSubmit={() => setFormSubmitted(true)}
                            onReset={() => setFormSubmitted(false)}
                        />
                    )}

                    {/* Bottom navigation bar (classic subtle bar, or full mobile-app footer bar) */}
                    <nav
                        className={`grid grid-cols-4 border-t ${isFooterLayout ? 'py-xs' : ''}`}
                        style={{ backgroundColor: 'var(--w-surface)', borderColor: 'var(--w-border)' }}
                        aria-label="Widget views"
                    >
                        {navItems.map(({ id, label, Icon }) => {
                            const active = winTab === id;
                            return (
                                <button
                                    key={id}
                                    type="button"
                                    onClick={() => setWinTab(id)}
                                    className={`flex flex-col items-center gap-0.5 text-2xs transition-colors ${
                                        isFooterLayout ? 'py-sm' : 'py-xs'
                                    }`}
                                    style={{
                                        color: active ? 'var(--w-accent)' : 'var(--w-muted)',
                                        fontWeight: active ? 600 : 400,
                                    }}
                                >
                                    <Icon size={isFooterLayout ? 16 : 14} aria-hidden="true" />
                                    <span>{label}</span>
                                </button>
                            );
                        })}
                    </nav>
                </div>
            )}
        </div>
    );
}
