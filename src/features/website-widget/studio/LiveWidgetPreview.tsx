import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { Menu } from 'lucide-react';
import * as Icons from '@cluaiz/ui/icon';
import { IconButton } from '@cluaiz/ui/button';
import { ChatWindow, type ChatWindowMessage } from '@cluaiz/ui/chat';
import { THEMES, contrastColor } from '@cluaiz/ui/theme';
import { AboutView, BlocksView, FaqView, FormView, UpdatesView, type PreviewMessage } from './PreviewViews';
import { INITIAL_NOTIF_SIM, NotifBubble, type NotifSimState } from './NotifBubble';
import { LauncherIcon } from './WidgetIcons';
import type { WidgetStudioConfig, WindowDockSide, WindowLayout } from './types';
import { PAGE_ICON_MAP } from './window/PagesBuilderTab';
import { DEFAULT_HOME_BLOCKS, buildWindowDesignVars, resolveGoogleFontUrl } from './window/windowTypes';
import './launcherMotion.css';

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

interface ResizeState {
    mode: 'side' | 'corner';
    startX: number;
    startY: number;
    startW: number;
    startH: number;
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

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));
const DOCK_SNAP_EDGE_PX = 72;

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
    onDockSideChange,
    onResize,
    focusPageId = null,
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
    onLayoutChange: (layout: WindowLayout) => void;
    onDockSideChange: (side: WindowDockSide) => void;
    onResize: (size: { widthPx?: number; heightPx?: number }) => void;
    focusPageId?: string | null;
}) {
    const overlayRef = useRef<HTMLDivElement>(null);
    const widgetRef = useRef<HTMLDivElement>(null);
    const [drag, setDrag] = useState<DragState | null>(null);
    const [resize, setResize] = useState<ResizeState | null>(null);
    const [mag, setMag] = useState({ x: 0, y: 0 });
    const [burst, setBurst] = useState(0);
    const [winTab, setWinTab] = useState<string>(config.window.showHomePage ? config.window.startView : 'chat');
    const [viewHistory, setViewHistory] = useState<string[]>([]);
    const [menuOpen, setMenuOpen] = useState(false);
    const menuWrapRef = useRef<HTMLDivElement>(null);
    const [messages, setMessages] = useState<PreviewMessage[]>(() => [
        { id: 'greet', role: 'assistant', text: config.identity.greeting || 'Hi! How can I help you?' },
    ]);
    const [typing, setTyping] = useState(false);
    const [handoffActive, setHandoffActive] = useState(false);
    const [expandedFaq, setExpandedFaq] = useState<string | null>(config.content.faqs[0]?.id ?? null);
    const [faqSearch, setFaqSearch] = useState('');
    const [formSubmitted, setFormSubmitted] = useState(false);
    const timerRef = useRef<number | null>(null);

    const w = config.window;
    const rich = w.rich;
    const isChatOnly = rich.navMode === 'chat-only';
    const isSidePanel = w.layout === 'sidepanel';
    const dockSide: WindowDockSide = w.dockSide || 'right';
    const widthPx = rich.previewViewport === 'mobile' ? 340 : clamp(w.widthPx || 380, 320, 520);
    const heightPx = clamp(w.heightPx || 540, 400, 720);
    const radiusPx = clamp(rich.radiusPx ?? w.radiusPx ?? 14, 0, 24);
    const elevationCls = w.elevation === 'flat' ? '' : w.elevation === 'subtle' ? 'shadow-[var(--shadow-sm)]' : 'shadow-[var(--shadow-lg)]';

    const navItems = useMemo(() => {
        const pages = rich.pages ?? [];
        if (isChatOnly) {
            const chatPage = pages.find(p => p.kind === 'chat');
            return [{ id: chatPage?.id ?? 'chat', kind: 'chat' as const, label: chatPage?.label ?? 'Chat', Icon: PAGE_ICON_MAP.message }];
        }
        return pages
            .filter(p => p.kind === 'chat' || p.enabled)
            .map(p => ({
                id: p.id,
                kind: p.kind,
                label: p.label || p.kind,
                Icon: PAGE_ICON_MAP[p.icon] ?? PAGE_ICON_MAP.layers,
            }));
    }, [isChatOnly, rich.pages]);

    const activePage = useMemo(
        () => (rich.pages ?? []).find(p => p.id === winTab) ?? (rich.pages ?? []).find(p => p.kind === 'chat'),
        [rich.pages, winTab],
    );
    const homePage = (rich.pages ?? []).find(p => p.kind === 'home' && p.enabled);
    const startPageId = !isChatOnly && homePage && w.startView === 'home'
        ? homePage.id
        : (navItems.find(i => i.kind === 'chat')?.id ?? 'chat');
    const isHomeActive = activePage?.kind === 'home';

    const navigateTo = (pageId: string) => {
        setMenuOpen(false);
        if (!pageId || pageId === winTab) return;
        setViewHistory(prev => [...prev.slice(-10), winTab]);
        setWinTab(pageId);
    };

    const goBack = () => {
        setMenuOpen(false);
        setViewHistory(prev => {
            if (prev.length > 0) {
                const next = prev[prev.length - 1];
                setWinTab(next);
                return prev.slice(0, -1);
            }
            setWinTab(startPageId);
            return prev;
        });
    };

    useEffect(() => {
        if (!menuOpen) return;
        const onDocDown = (e: MouseEvent) => {
            if (menuWrapRef.current && !menuWrapRef.current.contains(e.target as Node)) {
                setMenuOpen(false);
            }
        };
        window.addEventListener('mousedown', onDocDown);
        return () => window.removeEventListener('mousedown', onDocDown);
    }, [menuOpen]);

    useEffect(() => {
        if (focusPageId && navItems.some(item => item.id === focusPageId)) navigateTo(focusPageId);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [focusPageId, navItems]);

    useEffect(() => {
        if (!navItems.some(item => item.id === winTab)) {
            setWinTab(startPageId);
            setViewHistory([]);
        }
    }, [navItems, winTab, startPageId]);

    useEffect(() => {
        const url = resolveGoogleFontUrl(rich.typography);
        if (!url) return;
        const id = 'cw-builder-google-font';
        let link = document.getElementById(id) as HTMLLinkElement | null;
        if (!link) {
            link = document.createElement('link');
            link.id = id;
            link.rel = 'stylesheet';
            document.head.appendChild(link);
        }
        if (link.href !== url) link.href = url;
    }, [rich.typography]);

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

    useEffect(() => {
        if (!resize) return;
        const onMove = (e: PointerEvent) => {
            const dx = e.clientX - resize.startX;
            const dy = e.clientY - resize.startY;
            if (resize.mode === 'side') {
                const nextW = dockSide === 'right' ? resize.startW - dx : resize.startW + dx;
                onResize({ widthPx: Math.round(clamp(nextW, 320, 480)) });
            } else {
                const signX = config.launcher.horizontal === 'right' ? -1 : 1;
                const signY = config.launcher.vertical === 'bottom' ? -1 : 1;
                onResize({
                    widthPx: Math.round(clamp(resize.startW + dx * signX, 320, 480)),
                    heightPx: Math.round(clamp(resize.startH + dy * signY, 400, 680)),
                });
            }
        };
        const onUp = () => setResize(null);
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        return () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
        };
    }, [resize, dockSide, config.launcher.horizontal, config.launcher.vertical, onResize]);

    const themeVars = useMemo(
        () => ({
            ...previewThemeVars(config),
            ...buildWindowDesignVars(
                rich,
                config.window.theme,
                config.window.accentMode === 'custom' && config.window.customAccent ? config.window.customAccent : undefined,
            ),
        }),
        [config, rich],
    );

    if (!visible) return null;

    const sendPreviewText = (raw: string) => {
        const text = raw.trim();
        if (!text) return;
        onOpenChange(true);
        const chatId = navItems.find(i => i.kind === 'chat')?.id ?? 'chat';
        if (winTab !== chatId) navigateTo(chatId);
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

    const resetPreview = () => {
        setHandoffActive(false);
        setFormSubmitted(false);
        setMenuOpen(false);
        setViewHistory([]);
        setMessages([{ id: 'greet', role: 'assistant', text: config.identity.greeting || 'Hi! How can I help you?', time: 'Just now' }]);
        setWinTab(startPageId);
    };

    const startDrag = (kind: 'launcher' | 'window', event: ReactPointerEvent<HTMLElement>) => {
        if (event.button !== 0) return;
        const container = overlayRef.current?.getBoundingClientRect() ?? event.currentTarget.closest('.cw-workspace-split')?.getBoundingClientRect();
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
        const container = overlayRef.current?.getBoundingClientRect() ?? widgetRef.current?.closest('.cw-workspace-split')?.getBoundingClientRect();
        if (!container) return;
        const dx = event.clientX - drag.startX;
        const dy = event.clientY - drag.startY;
        const moved = drag.moved || Math.hypot(dx, dy) > 8;
        // Pull header outward from docked side panel -> immediately undock back to Floating popup!
        if (isSidePanel && drag.kind === 'window' && Math.abs(dx) > 36) {
            onLayoutChange('floating');
            setDrag(null);
            return;
        }
        const curLeft = clamp(drag.originLeft + dx, 0, Math.max(0, container.width - drag.elWidth));
        const curTop = clamp(drag.originTop + dy, 0, Math.max(0, container.height - drag.elHeight));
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
        if (finished.kind === 'window') {
            if (finished.curLeft <= DOCK_SNAP_EDGE_PX) {
                onDockSideChange('left');
                onLayoutChange('sidepanel');
                return;
            }
            if (container.width - (finished.curLeft + finished.elWidth) <= DOCK_SNAP_EDGE_PX) {
                onDockSideChange('right');
                onLayoutChange('sidepanel');
                return;
            }
        }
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

    const dockHover: WindowDockSide | null = (() => {
        if (!drag?.moved || drag.kind !== 'window' || !overlayRef.current) return null;
        const rect = overlayRef.current.getBoundingClientRect();
        if (drag.curLeft <= DOCK_SNAP_EDGE_PX) return 'left';
        if (rect.width - (drag.curLeft + drag.elWidth) <= DOCK_SNAP_EDGE_PX) return 'right';
        return null;
    })();

    const isSolidHeader = w.headerStyle === 'solid';
    const offsetX = clamp(config.launcher.offsetX, 8, 64);
    const offsetY = clamp(config.launcher.offsetY, 8, 64);

    const dockedPositionStyle: CSSProperties = drag
        ? { left: drag.curLeft, top: drag.curTop, right: 'auto', bottom: 'auto' }
        : { [config.launcher.horizontal]: offsetX, [config.launcher.vertical]: offsetY };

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
    const launcherPx = clamp(config.launcher.sizePx || 56, 36, 72);

    const handleLauncherMagnet = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (drag || config.launcher.hoverEffect !== 'magnetic') return;
        const rect = event.currentTarget.getBoundingClientRect();
        const dx = event.clientX - (rect.left + rect.width / 2);
        const dy = event.clientY - (rect.top + rect.height / 2);
        const strength = config.launcher.magneticStrength || 0.25;
        setMag({ x: clamp(dx * strength, -14, 14), y: clamp(dy * strength, -14, 14) });
    };

    const openKind = (kind: string) => {
        const match = (rich.pages ?? []).find(p => p.kind === kind && p.enabled);
        if (match) navigateTo(match.id);
    };

    const isGlassSkin = rich.skin === 'glass';
    const isMinimalSkin = rich.skin === 'minimal';
    const isBoldSkin = rich.skin === 'bold';
    const isSolidSkin = rich.skin === 'classic' || rich.skin === 'bold';
    const mergeHomeHero = isHomeActive && isSolidSkin;
    const showBackBtn = Boolean(rich.showHeaderBack && (viewHistory.length > 0 || activePage?.id !== startPageId));
    const showMenuBtn = Boolean(rich.showHeaderMenu && navItems.length > 1);
    const windowBody = (
        <>
            {rich.advanced?.customCss?.trim() && <style>{rich.advanced.customCss}</style>}
            <div
                onPointerDown={e => {
                    if ((e.target as HTMLElement).closest('button, [data-hdr-menu]')) return;
                    startDrag('window', e);
                }}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                style={{
                    background: isSolidSkin
                        ? 'var(--cw-hdr-bg, var(--accent-color))'
                        : isGlassSkin
                            ? 'color-mix(in srgb, var(--bg-secondary) 58%, transparent)'
                            : 'var(--bg-primary)',
                    color: isSolidSkin ? 'var(--cw-hdr-fg, var(--accent-contrast))' : 'var(--text-primary)',
                    borderBottom: mergeHomeHero
                        ? '0'
                        : isBoldSkin
                            ? '2px solid var(--text-primary)'
                            : 'var(--cw-bw, 1px) solid var(--border-color)',
                    backdropFilter: isGlassSkin ? 'blur(20px)' : undefined,
                }}
                className={`relative z-20 flex shrink-0 touch-none items-center justify-between gap-sm px-md ${
                    isBoldSkin ? 'py-md' : 'py-sm'
                } ${drag ? 'cursor-grabbing' : 'cursor-grab'}`}
                title={isSidePanel ? 'Drag outward to pop out into a floating window' : 'Drag to left/right edge to dock full-height'}
            >
                <div className="flex min-w-0 items-center gap-sm">
                    {showBackBtn && (
                        <IconButton size="xs" style={{ color: 'inherit' }} onClick={goBack} aria-label="Go back" title="Go back">
                            <Icons.ArrowLeft size={14} aria-hidden="true" />
                        </IconButton>
                    )}
                    <div
                        className={`relative flex h-8 w-8 shrink-0 items-center justify-center ${
                            isBoldSkin ? 'rounded-none border-2 border-[var(--text-primary)]' : 'rounded-full'
                        } ${
                            isSolidSkin
                                ? 'bg-[var(--bg-primary)] text-[var(--text-primary)]'
                                : isMinimalSkin
                                    ? 'border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-primary)]'
                                    : 'bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                        }`}
                    >
                        <LauncherIcon id={config.launcher.icon} sizeToken="var(--icon-md)" />
                        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-[var(--bg-primary)]" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                        <div className={`truncate text-sm font-semibold ${isBoldSkin ? 'uppercase tracking-wide' : ''}`}>
                            {config.identity.name || 'Support Assistant'}
                        </div>
                        <div className="truncate text-xs opacity-80">
                            {handoffActive ? 'Waiting for team member' : config.identity.subtitle || 'Online'}
                        </div>
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-xs">
                    {w.allowHumanHandoff && rich.chat.handoffPlacement === 'header' && !handoffActive && (
                        <IconButton size="xs" style={{ color: 'inherit' }} onClick={() => setHandoffActive(true)} aria-label="Talk to a human" title="Talk to a human">
                            <Icons.UserCheck size={14} aria-hidden="true" />
                        </IconButton>
                    )}
                    {w.allowVoiceCall && rich.chat.voicePlacement === 'header' && (
                        <IconButton size="xs" style={{ color: 'inherit' }} onClick={() => sendPreviewText('Voice call preview')} aria-label="Voice call" title="Voice call">
                            <Icons.Phone size={14} aria-hidden="true" />
                        </IconButton>
                    )}
                    <IconButton
                        size="xs"
                        style={{ color: 'inherit' }}
                        onClick={() => onLayoutChange(isSidePanel ? 'floating' : 'sidepanel')}
                        aria-label={isSidePanel ? 'Pop out to floating popup' : 'Dock as side panel'}
                        title={isSidePanel ? 'Pop out to floating popup' : 'Dock as full-height side panel'}
                    >
                        {isSidePanel ? <Icons.Minimize2 size={14} aria-hidden="true" /> : <Icons.PanelRight size={14} aria-hidden="true" />}
                    </IconButton>
                    {showMenuBtn && (
                        <div ref={menuWrapRef} data-hdr-menu="true" className="relative">
                            <IconButton
                                size="xs"
                                style={{ color: 'inherit' }}
                                onClick={() => setMenuOpen(o => !o)}
                                aria-label="Open navigation menu"
                                aria-expanded={menuOpen}
                                title="Pages & menu"
                            >
                                <Menu size={14} aria-hidden="true" />
                            </IconButton>
                            {menuOpen && (
                                <div
                                    role="menu"
                                    aria-label="Widget pages"
                                    className="absolute right-0 top-full z-50 mt-1 flex min-w-44 flex-col gap-0.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-1 text-[var(--text-primary)] shadow-[var(--shadow-lg)]"
                                >
                                    {navItems.map(({ id, label, Icon }) => {
                                        const active = winTab === id;
                                        return (
                                            <button
                                                key={id}
                                                type="button"
                                                role="menuitem"
                                                onClick={() => navigateTo(id)}
                                                className={`flex w-full items-center gap-sm rounded-md px-sm py-1.5 text-left text-xs font-medium ${
                                                    active
                                                        ? 'bg-[var(--bg-tertiary)] text-[var(--accent-color)]'
                                                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]'
                                                }`}
                                            >
                                                <Icon size={14} aria-hidden="true" />
                                                <span className="flex-1 truncate">{label}</span>
                                                {active && <Icons.Check size={13} aria-hidden="true" />}
                                            </button>
                                        );
                                    })}
                                    <div className="my-0.5 border-t border-[var(--border-color)]" />
                                    <button
                                        type="button"
                                        role="menuitem"
                                        onClick={resetPreview}
                                        className="flex w-full items-center gap-sm rounded-md px-sm py-1.5 text-left text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]"
                                    >
                                        <Icons.RotateCcw size={14} aria-hidden="true" />
                                        <span>Reset chat</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                    <IconButton size="xs" style={{ color: 'inherit' }} onClick={() => onOpenChange(false)} aria-label="Minimize chat window" title="Minimize to launcher">
                        <Icons.Minus size={14} aria-hidden="true" />
                    </IconButton>
                </div>
            </div>

            {(activePage?.kind === 'home' || activePage?.kind === 'custom') && (
                <BlocksView
                    config={config}
                    blocks={activePage.blocks ?? DEFAULT_HOME_BLOCKS}
                    onStartChat={() => openKind('chat')}
                    onQuickReply={sendPreviewText}
                    onOpenFaq={id => {
                        setExpandedFaq(id || config.content.faqs[0]?.id || null);
                        openKind('faq');
                    }}
                    onOpenForm={() => openKind('form')}
                    onOpenAbout={() => openKind('about')}
                />
            )}
            {activePage?.kind === 'chat' && (
                <ChatWindow
                    className="min-h-0 flex-1"
                    background="var(--bg-primary)"
                    showHeader={rich.chat.showSearch || rich.chat.showExport}
                    showMinimap={false}
                    showSearch={rich.chat.showSearch}
                    showMenu={rich.chat.showExport}
                    onExport={rich.chat.showExport ? () => {} : undefined}
                    showAudioDeck={rich.chat.showSpeaker}
                    showSpeaker={rich.chat.showSpeaker}
                    showReactions={rich.chat.showReactions}
                    showTime={rich.chat.showTimestamps}
                    showSelectMessages={false}
                    showEmptyState={false}
                    modelPlacement="none"
                    showAttach={w.allowAttachments}
                    showUpload={w.allowAttachments}
                    attachMode="picker"
                    listTop={
                        handoffActive || (w.allowHumanHandoff && rich.chat.handoffPlacement === 'composer') ? (
                            <div className="flex items-center justify-between gap-sm border-b border-[var(--border-color)] bg-[var(--bg-secondary)] px-md py-xs text-2xs text-[var(--text-secondary)]">
                                <span className="truncate">
                                    {handoffActive ? (rich.chat.handoffWaitText || 'Connecting you with a teammate…') : 'Need a person?'}
                                </span>
                                {!handoffActive && (
                                    <button
                                        type="button"
                                        onClick={() => setHandoffActive(true)}
                                        className="shrink-0 font-semibold text-[var(--accent-color)]"
                                    >
                                        Talk to human
                                    </button>
                                )}
                            </div>
                        ) : undefined
                    }
                    messages={messages.map((m): ChatWindowMessage => ({
                        id: m.id,
                        role: m.role === 'user' ? 'user' : 'assistant',
                        text: m.text,
                        time: m.time ?? 'Just now',
                    }))}
                    placeholder={config.identity.placeholder || 'Write a message…'}
                    streaming={typing}
                    onSend={text => sendPreviewText(text)}
                />
            )}
            {activePage?.kind === 'faq' && (
                <FaqView
                    config={config}
                    expandedId={expandedFaq}
                    search={faqSearch}
                    onSearchChange={setFaqSearch}
                    onToggle={id => setExpandedFaq(prev => (prev === id ? null : id))}
                    onStartChat={() => openKind('chat')}
                />
            )}
            {activePage?.kind === 'form' && (
                <FormView
                    config={config}
                    submitted={formSubmitted}
                    onSubmit={() => setFormSubmitted(true)}
                    onReset={() => setFormSubmitted(false)}
                />
            )}
            {activePage?.kind === 'about' && <AboutView config={config} />}
            {activePage?.kind === 'updates' && <UpdatesView config={config} />}

            {rich.showPoweredBy && (
                <div className="shrink-0 border-t border-[var(--border-color)] bg-[var(--bg-secondary)] py-xs text-center text-2xs text-[var(--text-muted)]">
                    Powered by Cluaiz
                </div>
            )}
        </>
    );

    const skinBgStyle: CSSProperties = isGlassSkin
        ? {
            background:
                'radial-gradient(circle at 12% 8%, color-mix(in srgb, var(--accent-color) 24%, transparent), transparent 52%), radial-gradient(circle at 92% 88%, color-mix(in srgb, var(--accent-color) 16%, transparent), transparent 48%), var(--bg-primary)',
        }
        : {};

    // Chrome Ask-Gemini-style full-height docked side panel (pushes Studio page aside as a flex sibling!)
    if (open && isSidePanel) {
        return (
            <aside
                ref={widgetRef}
                data-skin={rich.skin}
                style={{ ...themeVars, ...skinBgStyle, width: widthPx }}
                className={`relative flex h-full shrink-0 flex-col bg-[var(--bg-primary)] text-[var(--text-primary)] ${elevationCls} ${
                    dockSide === 'left'
                        ? isBoldSkin ? 'border-r-2 border-[var(--text-primary)]' : 'border-r border-[var(--border-color)]'
                        : isBoldSkin ? 'border-l-2 border-[var(--text-primary)]' : 'border-l border-[var(--border-color)]'
                }`}
                role="region"
                aria-label="Docked side panel chat window preview"
            >
                <div
                    onPointerDown={e => {
                        e.preventDefault();
                        setResize({ mode: 'side', startX: e.clientX, startY: e.clientY, startW: widthPx, startH: heightPx });
                    }}
                    title="Drag to resize side panel width"
                    className={`absolute inset-y-0 z-10 w-1.5 cursor-ew-resize hover:bg-[var(--accent-color)]/40 ${
                        dockSide === 'right' ? '-left-0.5' : '-right-0.5'
                    }`}
                />
                {windowBody}
            </aside>
        );
    }

    return (
        <div
            ref={overlayRef}
            className="pointer-events-none absolute inset-0 z-overlay overflow-hidden"
            aria-label="Live floating widget preview"
        >
            {drag?.moved && drag.kind === 'window' && (
                <>
                    <div
                        className={`absolute inset-y-sm left-sm flex w-28 items-center justify-center rounded-lg border-2 border-dashed text-xs font-medium transition-colors ${
                            dockHover === 'left'
                                ? 'border-[var(--accent-color)] bg-[var(--bg-secondary)]/90 text-[var(--text-primary)]'
                                : 'border-[var(--border-color)] bg-[var(--bg-primary)]/60 text-[var(--text-muted)]'
                        }`}
                    >
                        Dock left
                    </div>
                    <div
                        className={`absolute inset-y-sm right-sm flex w-28 items-center justify-center rounded-lg border-2 border-dashed text-xs font-medium transition-colors ${
                            dockHover === 'right'
                                ? 'border-[var(--accent-color)] bg-[var(--bg-secondary)]/90 text-[var(--text-primary)]'
                                : 'border-[var(--border-color)] bg-[var(--bg-primary)]/60 text-[var(--text-muted)]'
                        }`}
                    >
                        Dock right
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
                    data-skin={rich.skin}
                    style={{
                        ...themeVars,
                        ...skinBgStyle,
                        ...dockedPositionStyle,
                        width: `min(${widthPx}px, calc(100% - 1.5rem))`,
                        height: `min(${heightPx}px, calc(100% - 3rem))`,
                        borderRadius: radiusPx,
                    }}
                    className={`pointer-events-auto absolute flex flex-col overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)] ${
                        isBoldSkin ? 'border-2 border-[var(--text-primary)]' : 'border border-[var(--border-color)]'
                    } ${elevationCls} ${
                        drag?.moved ? '' : 'transition-[top,left,right,bottom] duration-normal ease-standard'
                    }`}
                    role="region"
                    aria-label="Draggable live chat window preview"
                >
                    <div
                        onPointerDown={e => {
                            e.preventDefault();
                            setResize({ mode: 'corner', startX: e.clientX, startY: e.clientY, startW: widthPx, startH: heightPx });
                        }}
                        title="Drag corner to resize chat window"
                        className={`absolute z-10 h-3 w-3 cursor-nwse-resize ${
                            config.launcher.horizontal === 'right' ? 'left-0' : 'right-0'
                        } ${config.launcher.vertical === 'bottom' ? 'top-0' : 'bottom-0'}`}
                    />
                    {windowBody}
                </div>
            )}
        </div>
    );
}
