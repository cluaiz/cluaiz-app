import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import * as Icons from '@cluaiz/ui/icon';
import { IconButton } from '@cluaiz/ui/button';
import { THEMES, contrastColor } from '@cluaiz/ui/theme';
import { ChatView, FaqView, FormView, HomeView, type PreviewMessage } from './PreviewViews';
import { INITIAL_NOTIF_SIM, NotifBubble, type NotifSimState } from './NotifBubble';
import { LauncherIcon } from './WidgetIcons';
import type { WidgetStudioConfig } from './types';
import './launcherMotion.css';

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

function previewThemeVars(config: WidgetStudioConfig): CSSProperties | undefined {
    const vars: Record<string, string> = {};
    if (config.window.theme === 'light' || config.window.theme === 'dark') {
        Object.assign(vars, THEMES[config.window.theme].properties);
    }
    if (config.window.accentMode === 'custom' && config.window.customAccent) {
        vars['--accent-color'] = config.window.customAccent;
        vars['--accent-contrast'] = contrastColor(config.window.customAccent);
    }
    return Object.keys(vars).length > 0 ? (vars as CSSProperties) : undefined;
}

const WINDOW_HEIGHT: Record<WidgetStudioConfig['window']['size'], number> = {
    compact: 380,
    standard: 460,
    tall: 540,
};

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

export function LiveWidgetPreview({
    config,
    open,
    visible,
    notifSim = INITIAL_NOTIF_SIM,
    notifPaused = false,
    onNotifHoverChange,
    onDismissNotif = () => {},
    onOpenChange,
    onPositionChange,
    onLayoutChange,
}: {
    config: WidgetStudioConfig;
    open: boolean;
    visible: boolean;
    notifSim?: NotifSimState;
    notifPaused?: boolean;
    onNotifHoverChange?: (hovered: boolean) => void;
    onDismissNotif?: () => void;
    onOpenChange: (open: boolean) => void;
    onPositionChange: (patch: PositionPatch) => void;
    onLayoutChange: (layout: WidgetStudioConfig['window']['layout']) => void;
}) {
    const overlayRef = useRef<HTMLDivElement>(null);
    const widgetRef = useRef<HTMLDivElement>(null);
    const [drag, setDrag] = useState<DragState | null>(null);
    const [mag, setMag] = useState({ x: 0, y: 0 });
    const [burst, setBurst] = useState(0);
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

    const themeVars = useMemo(() => previewThemeVars(config), [config]);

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
                    : `Preview reply: On your live site, ${config.identity.name || 'the assistant'} answers from your linked project.`;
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
            : config.launcher.shape === 'square'
                ? 'rounded-sm'
                : 'rounded-full px-md';

    const motionVars = {
        '--cw-spd': String(config.launcher.motionSpeed || 1),
        '--cw-amp': String(config.launcher.motionIntensity || 1),
    } as CSSProperties;

    const idleCls = !drag && config.launcher.idleAnimation !== 'none'
        ? `cw-l-idle-${config.launcher.idleAnimation}`
        : '';
    const hoverCls = !drag && config.launcher.hoverEffect !== 'none' && config.launcher.hoverEffect !== 'magnetic'
        ? `cw-l-hover-${config.launcher.hoverEffect}`
        : '';

    const launcherPx = Math.max(36, Math.min(72, config.launcher.sizePx || (config.launcher.size === 'sm' ? 40 : config.launcher.size === 'lg' ? 56 : 48)));

    const handleLauncherMagnet = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (drag || config.launcher.hoverEffect !== 'magnetic') return;
        const rect = event.currentTarget.getBoundingClientRect();
        const dx = event.clientX - (rect.left + rect.width / 2);
        const dy = event.clientY - (rect.top + rect.height / 2);
        const strength = config.launcher.magneticStrength || 0.25;
        setMag({ x: clamp(dx * strength, -14, 14), y: clamp(dy * strength, -14, 14) });
    };

    const navItems: Array<{ id: WindowTab; label: string; Icon: typeof Icons.Home }> = [
        { id: 'home', label: 'Home', Icon: Icons.Home },
        { id: 'chat', label: 'Chat', Icon: Icons.MessageSquare },
        { id: 'faq', label: 'FAQ', Icon: Icons.HelpCircle },
        { id: 'form', label: 'Form', Icon: Icons.FileText },
    ];

    const cornerGuides = [
        { id: 'top-left', label: 'Top left', cls: 'left-md top-md' },
        { id: 'top-right', label: 'Top right', cls: 'right-md top-md' },
        { id: 'bottom-left', label: 'Bottom left', cls: 'left-md bottom-md' },
        { id: 'bottom-right', label: 'Bottom right', cls: 'right-md bottom-md' },
    ];

    return (
        <div
            ref={overlayRef}
            className="pointer-events-none absolute inset-0 z-overlay overflow-hidden"
            aria-label="Live floating widget preview"
        >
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
                    <div className="absolute left-1/2 top-md -translate-x-1/2 rounded-full border border-[var(--border-color)] bg-[var(--bg-secondary)] px-md py-xs text-xs text-[var(--text-primary)] shadow-[var(--shadow-md)]">
                        Drop in any corner to snap
                    </div>
                </>
            )}

            {!open ? (
                <div
                    ref={widgetRef}
                    style={{ ...themeVars, ...dockedPositionStyle }}
                    onPointerMove={handleLauncherMagnet}
                    onPointerLeave={() => { if (mag.x !== 0 || mag.y !== 0) setMag({ x: 0, y: 0 }); }}
                    className={`pointer-events-auto absolute flex flex-col gap-sm ${
                        config.launcher.horizontal === 'left' ? 'items-start' : 'items-end'
                    } ${drag?.moved ? '' : 'transition-[top,left,right,bottom] duration-normal ease-standard'}`}
                >
                    {!drag && config.launcher.showTeaser && notifSim.phase === 'showing' && (
                        <NotifBubble
                            config={config}
                            sentCount={notifSim.sentCount}
                            paused={notifPaused}
                            align={config.launcher.horizontal === 'left' ? 'left' : 'right'}
                            onHoverChange={onNotifHoverChange}
                            onOpen={() => {
                                onDismissNotif();
                                onOpenChange(true);
                            }}
                            onDismiss={onDismissNotif}
                        />
                    )}
                    <div
                        className="cw-l-mag"
                        style={{
                            ...motionVars,
                            transform: !drag && config.launcher.hoverEffect === 'magnetic'
                                ? `translate3d(${mag.x}px, ${mag.y}px, 0)`
                                : undefined,
                        }}
                    >
                        <button
                            type="button"
                            style={{ ...motionVars, height: launcherPx, minWidth: launcherPx }}
                            onPointerDown={e => {
                                setBurst(k => k + 1);
                                startDrag('launcher', e);
                            }}
                            onPointerMove={moveDrag}
                            onPointerUp={endDrag}
                            onPointerCancel={endDrag}
                            className={`cw-l-btn relative flex touch-none items-center justify-center gap-xs bg-[var(--accent-color)] text-[var(--accent-contrast)] shadow-[var(--shadow-lg)] ${
                                drag ? 'cursor-grabbing' : 'cursor-pointer'
                            } ${shapeClass} ${idleCls} ${hoverCls}`}
                            title="Click to open chat · Hold and drag to move"
                            aria-label="Open or drag widget launcher"
                        >
                            <LauncherIcon
                                id={config.launcher.icon}
                                mode={config.launcher.iconAnimationMode ?? (config.launcher.animatedIcon ? 'loop' : 'off')}
                                activeClick={burst > 0}
                                sizeToken={`calc(${launcherPx <= 42 ? 'var(--icon-md)' : launcherPx >= 60 ? 'calc(var(--icon-lg) + var(--space-xs))' : 'var(--icon-lg)'} * ${Math.max(0.7, Math.min(1.3, config.launcher.iconScale || 1))})`}
                            />
                            {config.launcher.shape === 'pill' && (
                                <span className="whitespace-nowrap text-xs font-semibold">
                                    {config.launcher.label || 'Chat with us'}
                                </span>
                            )}
                            {config.launcher.showTeaser && notifSim.unreadCount > 0 && (
                                <span className="absolute -right-xs -top-xs flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-color)] px-xs text-2xs font-semibold text-[var(--accent-contrast)] ring-2 ring-[var(--bg-primary)]">
                                    {notifSim.unreadCount}
                                </span>
                            )}
                            {burst > 0 && config.launcher.clickEffect === 'ripple' && (
                                <span key={`lb-${burst}`} className="cw-l-burst-ring" aria-hidden="true" />
                            )}
                        </button>
                    </div>
                </div>
            ) : (
                <div
                    ref={widgetRef}
                    style={{
                        ...themeVars,
                        ...dockedPositionStyle,
                        height: isFooterLayout
                            ? Math.min(WINDOW_HEIGHT[config.window.size], 420)
                            : WINDOW_HEIGHT[config.window.size],
                        width: isFooterLayout ? 'min(26rem, calc(100% - 1.5rem))' : 'min(23rem, calc(100% - 1.5rem))',
                        maxHeight: 'calc(100% - 4rem)',
                    }}
                    className={`pointer-events-auto absolute flex flex-col overflow-hidden border border-[var(--border-color)] bg-[var(--bg-primary)] shadow-[var(--shadow-lg)] ${
                        isFooterLayout && !drag ? 'rounded-t-lg rounded-b-none border-b-0' : 'rounded-lg'
                    } ${drag?.moved ? '' : 'transition-[top,left,right,bottom] duration-normal ease-standard'}`}
                    role="region"
                    aria-label="Draggable live chat window preview"
                >
                    {isFooterLayout && (
                        <div
                            onPointerDown={e => startDrag('window', e)}
                            onPointerMove={moveDrag}
                            onPointerUp={endDrag}
                            onPointerCancel={endDrag}
                            className={`flex touch-none justify-center py-xs ${
                                isSolidHeader ? 'bg-[var(--accent-color)]' : 'bg-[var(--bg-secondary)]'
                            } ${drag ? 'cursor-grabbing' : 'cursor-pointer'}`}
                            title="Hold and drag to snap left or right"
                        >
                            <span
                                className={`h-1 w-10 rounded-full opacity-40 ${
                                    isSolidHeader ? 'bg-[var(--accent-contrast)]' : 'bg-[var(--text-muted)]'
                                }`}
                            />
                        </div>
                    )}

                    <div
                        onPointerDown={e => {
                            if ((e.target as HTMLElement).closest('button')) return;
                            startDrag('window', e);
                        }}
                        onPointerMove={moveDrag}
                        onPointerUp={endDrag}
                        onPointerCancel={endDrag}
                        className={`flex touch-none items-center justify-between gap-sm px-md py-sm ${
                            isSolidHeader
                                ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                                : 'border-b border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-primary)]'
                        } ${drag ? 'cursor-grabbing' : 'cursor-pointer'}`}
                        title="Hold and drag header to move chat window"
                    >
                        <div className="flex min-w-0 items-center gap-sm">
                            <div
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                                    isSolidHeader
                                        ? 'bg-[var(--bg-primary)] text-[var(--text-primary)]'
                                        : 'bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                                }`}
                            >
                                <LauncherIcon id={config.launcher.icon} sizeToken="var(--icon-md)" />
                            </div>
                            <div className="min-w-0">
                                <div className="truncate text-sm font-semibold">
                                    {config.identity.name || 'Support Assistant'}
                                </div>
                                <div className="truncate text-xs">
                                    {handoffActive ? 'Waiting for team member' : config.identity.subtitle || 'Online'}
                                </div>
                            </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-xs">
                            <IconButton
                                size="xs"
                                onClick={() => onLayoutChange(isFooterLayout ? 'floating' : 'footer')}
                                aria-label="Toggle chat layout mode"
                                title={isFooterLayout ? 'Switch to classic popup' : 'Switch to footer / mobile layout'}
                            >
                                {isFooterLayout ? <Icons.Maximize2 size={14} aria-hidden="true" /> : <Icons.Smartphone size={14} aria-hidden="true" />}
                            </IconButton>
                            <IconButton
                                size="xs"
                                onClick={resetPreview}
                                aria-label="Reset preview chat"
                                title="Reset preview chat"
                            >
                                <Icons.RotateCcw size={14} aria-hidden="true" />
                            </IconButton>
                            <IconButton
                                size="xs"
                                onClick={() => onOpenChange(false)}
                                aria-label="Minimize chat window"
                                title="Minimize to launcher"
                            >
                                <Icons.Minus size={14} aria-hidden="true" />
                            </IconButton>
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

                    <nav
                        className={`grid grid-cols-4 border-t border-[var(--border-color)] bg-[var(--bg-secondary)] ${isFooterLayout ? 'py-xs' : ''}`}
                        aria-label="Widget views"
                    >
                        {navItems.map(({ id, label, Icon }) => {
                            const active = winTab === id;
                            return (
                                <button
                                    key={id}
                                    type="button"
                                    onClick={() => setWinTab(id)}
                                    className={`state-layer flex flex-col items-center gap-xs text-xs ${
                                        isFooterLayout ? 'py-sm' : 'py-xs'
                                    } ${active ? 'font-semibold text-[var(--accent-color)]' : 'text-[var(--text-secondary)]'}`}
                                >
                                    <Icon size={14} aria-hidden="true" />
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
