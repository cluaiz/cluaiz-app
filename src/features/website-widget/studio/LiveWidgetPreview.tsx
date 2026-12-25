import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { Compass, Menu, Search, X } from 'lucide-react';
import * as Icons from '@cluaiz/ui/icon';
import { IconButton } from '@cluaiz/ui/button';
import { ChatWindow, ChatWindowComposer, type ChatSendExtra, type ChatWindowMessage } from '@cluaiz/ui/chat';
import { THEMES, contrastColor } from '@cluaiz/ui/theme';
import { PageBody, PageGlyph, PageNav, toChatAttachments, type PageBlock } from '@cluaiz/page-builder';
import { AboutView, FaqView, FormView, UpdatesView, type PreviewMessage } from './PreviewViews';
import { INITIAL_NOTIF_SIM, NotifBubble, type NotifSimState } from './NotifBubble';
import { LauncherIcon } from './WidgetIcons';
import type { WidgetStudioConfig, WindowDockSide, WindowLayout } from './types';
import { PAGE_ICON_MAP } from './window/PagesBuilderTab';
import { pageContent, pageCover } from './window/pageBuilderHost';
import { SampleInlineCard } from './window/SampleInlineCard';
import { buildWindowDesignVars, resolveAttachmentAccept, resolveGoogleFontUrl, type PreviewHighlight } from './window/windowTypes';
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
    highlight = null,
    selectedBlockId = null,
    onSelectBlock,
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
    highlight?: PreviewHighlight | null;
    selectedBlockId?: string | null;
    onSelectBlock?: (id: string) => void;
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
    const [sheetQuery, setSheetQuery] = useState('');
    const [messages, setMessages] = useState<PreviewMessage[]>(() => [
        { id: 'greet', role: 'assistant', text: config.identity.greeting || 'Hi! How can I help you?' },
    ]);
    const [typing, setTyping] = useState(false);
    const [handoffActive, setHandoffActive] = useState(false);
    const [expandedFaq, setExpandedFaq] = useState<string | null>(config.content.faqs[0]?.id ?? null);
    const [faqSearch, setFaqSearch] = useState('');
    const [formSubmitted, setFormSubmitted] = useState(false);
    const timerRef = useRef<number | null>(null);
    const chatListRef = useRef<HTMLDivElement | null>(null);

    // Auto-scroll the chat thread into view whenever a message/card/composer setting changes.
    useEffect(() => {
        if (!highlight) return;
        if (highlight.zone === 'messages' || highlight.zone === 'cards' || highlight.zone === 'composer') {
            const id = window.requestAnimationFrame(() => {
                chatListRef.current?.scrollTo({ top: chatListRef.current.scrollHeight, behavior: 'smooth' });
            });
            return () => window.cancelAnimationFrame(id);
        }
    }, [highlight]);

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
            return [{ id: chatPage?.id ?? 'chat', kind: 'chat' as const, label: chatPage?.label ?? 'Chat', page: chatPage, Icon: PAGE_ICON_MAP.message }];
        }
        return pages
            .filter(p => p.kind === 'chat' || p.enabled)
            .map(p => ({
                id: p.id,
                kind: p.kind,
                label: p.label || p.kind,
                page: p,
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
        setSheetQuery('');
        if (!pageId || pageId === winTab) return;
        setViewHistory(prev => [...prev.slice(-10), winTab]);
        setWinTab(pageId);
    };

    const goBack = () => {
        setMenuOpen(false);
        setSheetQuery('');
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
        setMenuOpen(false);
        setSheetQuery('');
    }, [rich.skin]);

    useEffect(() => {
        if (focusPageId && navItems.some(item => item.id === focusPageId)) navigateTo(focusPageId);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [focusPageId, navItems]);

    useEffect(() => {
        if (!(rich.pages ?? []).some(item => item.id === winTab)) {
            setWinTab(startPageId);
            setViewHistory([]);
        }
    }, [rich.pages, winTab, startPageId]);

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
                w.elevation || 'elevated',
            ),
        }),
        [config, rich, w.elevation],
    );

    if (!visible) return null;

    const sendPreviewText = (raw: string, extra?: ChatSendExtra) => {
        const text = raw.trim();
        const attachments = toChatAttachments(extra);
        if (!text && attachments.length === 0) return;
        onOpenChange(true);
        const chatId = navItems.find(i => i.kind === 'chat')?.id ?? 'chat';
        if (winTab !== chatId) navigateTo(chatId);
        setMessages(prev => [
            ...prev,
            {
                id: `u-${Date.now()}`,
                role: 'user',
                text,
                attachments: attachments.length > 0 ? attachments : undefined,
                time: 'Just now',
            },
        ]);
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
            const match = lower
                ? config.content.faqs.find(
                    faq =>
                        faq.question.toLowerCase().includes(lower) ||
                        lower.includes(faq.question.toLowerCase().slice(0, 14)),
                )
                : undefined;
            const replyText = lower.includes('human') || lower.includes('person')
                ? 'I can connect you with a teammate. Use "Talk to a human" below in this preview.'
                : match
                    ? match.answer
                    : attachments.length > 0 && !text
                        ? `Preview reply: received ${attachments.length} attachment${attachments.length > 1 ? 's' : ''}.`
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
        const match =
            (rich.pages ?? []).find(p => p.kind === kind && p.enabled) ??
            (rich.pages ?? []).find(p => p.kind === kind);
        if (match) navigateTo(match.id);
    };

    const navLayout = rich.skin;
    const isBottomBar = navLayout === 'bottom-bar' && !isChatOnly && navItems.length > 1;
    const isSideDrawer = navLayout === 'side-drawer' && !isChatOnly && navItems.length > 1;
    const isBackStack = navLayout === 'back-stack';
    const isBottomSheet = navLayout === 'bottom-sheet' && !isChatOnly && navItems.length > 1;
    const isGlassHeader = rich.headerStyle === 'glass';
    const isBrandHdr = (rich.headerStyle || 'brand') === 'brand';
    const showBackBtn = Boolean((isBackStack || rich.showHeaderBack) && (viewHistory.length > 0 || activePage?.id !== startPageId));
    const hideHeaderOnHome = (activePage?.kind === 'home' || activePage?.kind === 'custom') && activePage.showCover !== false;
    const sheetQ = sheetQuery.trim().toLowerCase();
    const filteredSheetPages = navItems.filter(p => !sheetQ || p.label.toLowerCase().includes(sheetQ));
    const filteredSheetFaqs = sheetQ
        ? config.content.faqs.filter(f => f.question.toLowerCase().includes(sheetQ)).slice(0, 3)
        : [];
    const isHeaderLit =
        highlight?.zone === 'header' ||
        (highlight?.zone === 'handover' && rich.chat.handoffPlacement === 'header');
    const isMessagesLit = highlight?.zone === 'messages';
    const isComposerLit =
        highlight?.zone === 'composer' ||
        (highlight?.zone === 'handover' && rich.chat.handoffPlacement === 'composer');
    const isCardsLit = highlight?.zone === 'cards';
    const activePreviewCard =
        highlight?.zone === 'cards' && highlight.cardKey && highlight.cardKey !== 'quickReplies'
            ? highlight.cardKey
            : null;
    const attachmentAccept = resolveAttachmentAccept('custom', rich.chat.attachmentCustomTypes);
    const showWelcome = rich.chat.showWelcomeMessage !== false;
    const welcomeText =
        rich.chat.welcomeMode === 'ai'
            ? `Hi! I'm ${config.identity.name || 'your AI assistant'}. What can I help you with today?`
            : (config.identity.greeting || 'Hi! Ask anything about our product, pricing, or setup.');
    const showCaptureCue =
        activePage?.kind === 'chat' &&
        Boolean(rich.chat.allowScreenCapture) &&
        (rich.chat.captureScreenshot !== false || Boolean(rich.chat.captureRecord));
    const showQuickRepliesBar =
        activePage?.kind === 'chat' &&
        rich.chat.showSamplePreview !== false &&
        rich.chat.cards.quickReplies &&
        config.content.quickReplies.length > 0;
    const litGlowStyle: CSSProperties = {
        boxShadow: '0 0 0 2px var(--accent-color) inset, 0 0 18px color-mix(in srgb, var(--accent-color) 35%, transparent)',
    };
    const badgeCls =
        'pointer-events-none absolute right-2 top-1.5 z-40 rounded-full bg-[var(--accent-color)] px-sm py-xs text-2xs font-semibold text-[var(--accent-contrast)] shadow-[var(--shadow-sm)]';

    const windowBody = (
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
            {rich.advanced?.customCss?.trim() && <style>{rich.advanced.customCss}</style>}
            {hideHeaderOnHome ? (
                <div className="absolute right-2.5 top-2.5 z-30 flex items-center gap-1 rounded-full bg-black/25 p-1 text-white backdrop-blur-md">
                    <IconButton
                        size="xs"
                        style={{ color: '#fff' }}
                        onClick={() => onLayoutChange(isSidePanel ? 'floating' : 'sidepanel')}
                        aria-label={isSidePanel ? 'Pop out to floating popup' : 'Dock as side panel'}
                    >
                        {isSidePanel ? <Icons.Minimize2 size={14} aria-hidden="true" /> : <Icons.PanelRight size={14} aria-hidden="true" />}
                    </IconButton>
                    {isSideDrawer && (
                        <IconButton
                            size="xs"
                            style={{ color: '#fff' }}
                            onClick={() => setMenuOpen(true)}
                            aria-label="Open side menu"
                            aria-expanded={menuOpen}
                        >
                            <Menu size={14} aria-hidden="true" />
                        </IconButton>
                    )}
                    <IconButton size="xs" style={{ color: '#fff' }} onClick={() => onOpenChange(false)} aria-label="Minimize chat window">
                        <Icons.Minus size={14} aria-hidden="true" />
                    </IconButton>
                </div>
            ) : (
            <div
                onPointerDown={e => {
                    if ((e.target as HTMLElement).closest('button')) return;
                    startDrag('window', e);
                }}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                style={{
                    background: isBrandHdr
                        ? 'var(--cw-hdr-bg, var(--accent-color))'
                        : isGlassHeader
                            ? 'color-mix(in srgb, var(--bg-secondary) 62%, transparent)'
                            : 'var(--bg-primary)',
                    color: isBrandHdr ? 'var(--cw-hdr-fg, var(--accent-contrast))' : 'var(--text-primary)',
                    borderBottom: 'var(--cw-bw, 1px) solid var(--border-color)',
                    backdropFilter: isGlassHeader ? 'blur(18px)' : undefined,
                    ...(isHeaderLit ? litGlowStyle : {}),
                }}
                className={`relative z-20 flex shrink-0 touch-none items-center justify-between gap-sm px-md py-sm transition-shadow ${
                    drag ? 'cursor-grabbing' : 'cursor-grab'
                }`}
                title={isSidePanel ? 'Drag outward to pop out into a floating window' : 'Drag to left/right edge to dock full-height'}
            >
                {isHeaderLit && highlight && (
                    <span className={badgeCls}>{highlight.label}</span>
                )}
                <div className="flex min-w-0 items-center gap-sm">
                    {showBackBtn && (
                        <button
                            type="button"
                            onClick={goBack}
                            aria-label="Go back"
                            title="Go back"
                            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold hover:opacity-80"
                            style={{ color: 'inherit', background: 'color-mix(in srgb, currentColor 12%, transparent)' }}
                        >
                            <Icons.ArrowLeft size={14} aria-hidden="true" />
                            {isBackStack && <span>Back</span>}
                        </button>
                    )}
                    <div
                        className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                            isBrandHdr
                                ? 'bg-[var(--bg-primary)] text-[var(--text-primary)]'
                                : 'bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                        }`}
                    >
                        <LauncherIcon id={config.launcher.icon} sizeToken="var(--icon-md)" />
                        <span
                            className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-primary)]"
                            style={{ background: 'var(--status-success)' }}
                            aria-hidden="true"
                        />
                    </div>
                    <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">
                            {config.identity.name || 'Support Assistant'}
                        </div>
                        <div className="truncate text-xs opacity-80">
                            {handoffActive ? 'Waiting for team member' : config.identity.subtitle || 'Online'}
                        </div>
                    </div>
                </div>

                <div className="flex shrink-0 items-center gap-xs">
                    {activePage?.kind === 'chat' && rich.chat.showSearch && (
                        <IconButton size="xs" style={{ color: 'inherit' }} onClick={() => setMenuOpen(false)} aria-label="Search chat" title="Search inside chat">
                            <Search size={14} aria-hidden="true" />
                        </IconButton>
                    )}
                    {w.allowHumanHandoff && rich.chat.handoffPlacement === 'header' && !handoffActive && (
                        <IconButton size="xs" style={{ color: 'inherit' }} onClick={() => setHandoffActive(true)} aria-label="Talk to a human" title="Talk to a human">
                            <Icons.UserCheck size={14} aria-hidden="true" />
                        </IconButton>
                    )}
                    {rich.chat.showDockToggle !== false && (
                        <IconButton
                            size="xs"
                            style={{ color: 'inherit' }}
                            onClick={() => onLayoutChange(isSidePanel ? 'floating' : 'sidepanel')}
                            aria-label={isSidePanel ? 'Pop out to floating popup' : 'Dock as side panel'}
                            title={isSidePanel ? 'Pop out to floating popup' : 'Dock as full-height side panel'}
                        >
                            {isSidePanel ? <Icons.Minimize2 size={14} aria-hidden="true" /> : <Icons.PanelRight size={14} aria-hidden="true" />}
                        </IconButton>
                    )}
                    {isSideDrawer && (
                        <IconButton
                            size="xs"
                            style={{ color: 'inherit' }}
                            onClick={() => setMenuOpen(true)}
                            aria-label="Open side menu"
                            aria-expanded={menuOpen}
                            title="Open sidebar menu"
                        >
                            <Menu size={14} aria-hidden="true" />
                        </IconButton>
                    )}
                    <IconButton size="xs" style={{ color: 'inherit' }} onClick={() => onOpenChange(false)} aria-label="Minimize chat window" title="Minimize to launcher">
                        <Icons.Minus size={14} aria-hidden="true" />
                    </IconButton>
                </div>
            </div>
            )}

            {(activePage?.kind === 'home' || activePage?.kind === 'custom') && activePage && (
                <PageBody
                    content={pageContent(config)}
                    cover={pageCover(config)}
                    hideScrollbar={rich.hideScrollbar !== false}
                    page={activePage}
                    readOnly
                    selectedBlockId={selectedBlockId}
                    onSelectBlock={onSelectBlock}
                    onRunAction={(blk: PageBlock, payload) => {
                        const act = blk.action;
                        if (!act) return;
                        if (act.type === 'page' && act.value) {
                            const target = (rich.pages ?? []).find(p => p.id === act.value || p.kind === act.value);
                            if (target) navigateTo(target.id);
                        } else if (act.type === 'chat') {
                            if (payload && (payload.text?.trim() || payload.extra?.attachments?.length)) {
                                sendPreviewText(payload.text ?? '', payload.extra);
                            } else {
                                openKind('chat');
                            }
                        } else if (act.type === 'url' && act.value) {
                            window.open(act.value, '_blank', 'noopener,noreferrer');
                        }
                    }}
                />
            )}
            {activePage?.kind === 'chat' && (
                <div
                    className="relative flex min-h-0 flex-1 flex-col overflow-hidden transition-shadow"
                    style={isMessagesLit ? litGlowStyle : undefined}
                >
                    {isMessagesLit && highlight && <span className={badgeCls}>{highlight.label}</span>}
                    <ChatWindow
                        listRef={chatListRef}
                        className="min-h-0 flex-1"
                        background="var(--bg-primary)"
                        showHeader={false}
                        showMinimap={false}
                        showScrollToBottom={rich.chat.showScrollToBottom !== false}
                        showSearch={false}
                        showMenu={false}
                        showAudioDeck={rich.chat.showSpeaker}
                        showSpeaker={rich.chat.showSpeaker}
                        showReactions={rich.chat.showReactions}
                        showTime={rich.chat.showTimestamps}
                        showThinking={Boolean(rich.chat.showThinking)}
                        showTools={Boolean(rich.chat.showTools)}
                        showSources={rich.chat.showSources !== false}
                        showSelectMessages={false}
                        showEmptyState={false}
                        showAttachments={w.allowAttachments}
                        showVoice={false}
                        modelPlacement="none"
                        showAttach={w.allowAttachments}
                        showUpload={w.allowAttachments}
                        accept={attachmentAccept}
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
                        messages={
                            (rich.chat.showSamplePreview !== false && messages.length === 1
                                ? [
                                    ...(showWelcome
                                        ? [{
                                            id: messages[0].id,
                                            role: 'assistant' as const,
                                            text: welcomeText,
                                            time: '10:02 AM',
                                        }]
                                        : []),
                                    {
                                        id: 'sample-u1',
                                        role: 'user' as const,
                                        text: 'How do I embed this widget on my website?',
                                        time: '10:03 AM',
                                    },
                                    {
                                        id: 'sample-a1',
                                        role: 'assistant' as const,
                                        text: 'Paste the single script snippet from **Installation** before `</body>` on your site. Your saved `widget.json` settings load automatically.',
                                        time: '10:03 AM',
                                        thinking: 'Checked installation guide and confirmed the widget reads its saved config automatically.',
                                        thinkingDuration: '0.8s',
                                        toolCalls: [
                                            {
                                                id: 'tc-1',
                                                name: 'docs.search',
                                                arguments: '{"query":"embed snippet"}',
                                                result: 'Found: Installation Guide',
                                                status: 'completed' as const,
                                            },
                                        ],
                                        sources: [
                                            { title: 'Installation Guide', url: 'https://example.com/docs/widget', domain: 'example.com' },
                                        ],
                                    },
                                ]
                                : (showWelcome ? messages : messages.filter(m => m.id !== 'greet')).map((m): ChatWindowMessage => ({
                                    id: m.id,
                                    role: m.role === 'user' ? 'user' : 'assistant',
                                    text: m.id === 'greet' ? welcomeText : m.text,
                                    attachments: m.attachments,
                                    time: m.time ?? 'Just now',
                                })))
                        }
                        placeholder={config.identity.placeholder || 'Write a message…'}
                        streaming={typing}
                        onSend={(text, extra) => sendPreviewText(text, extra)}
                        composer={
                            <div className="flex flex-col gap-xs">
                                {activePreviewCard && (
                                    <div
                                        className="relative rounded-md p-xs transition-shadow"
                                        style={litGlowStyle}
                                    >
                                        {highlight && <span className={badgeCls}>{highlight.label}</span>}
                                        <SampleInlineCard cardKey={activePreviewCard} />
                                    </div>
                                )}
                                {showQuickRepliesBar && (
                                    <div
                                        className="relative flex flex-wrap gap-xs rounded-md px-sm py-xs transition-shadow"
                                        style={isCardsLit && !activePreviewCard ? litGlowStyle : undefined}
                                    >
                                        {isCardsLit && !activePreviewCard && highlight && (
                                            <span className={badgeCls}>{highlight.label}</span>
                                        )}
                                        {config.content.quickReplies.slice(0, 3).map(qr => (
                                            <button
                                                key={qr}
                                                type="button"
                                                onClick={() => sendPreviewText(qr)}
                                                className="cursor-pointer rounded-full border border-[var(--border-color)] bg-[var(--bg-secondary)] px-sm py-xs text-2xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-color)]"
                                            >
                                                {qr}
                                            </button>
                                        ))}
                                    </div>
                                )}
                                <div
                                    className="relative rounded-md transition-shadow"
                                    style={isComposerLit ? litGlowStyle : undefined}
                                >
                                    {isComposerLit && highlight && (
                                        <span className={badgeCls}>{highlight.label}</span>
                                    )}
                                    {showCaptureCue && (
                                        <div className="flex items-center gap-xs px-sm pt-xs">
                                            <div className="inline-flex items-center gap-xs rounded-md border border-[var(--border-color)] bg-[var(--bg-secondary)] px-xs py-xs">
                                                {rich.chat.captureScreenshot !== false && (
                                                    <span className="inline-flex items-center gap-xs rounded-sm bg-[var(--bg-tertiary)] px-sm py-xs text-2xs font-medium text-[var(--text-primary)]">
                                                        <Icons.Camera size={12} aria-hidden="true" />
                                                        <span>Screenshot</span>
                                                    </span>
                                                )}
                                                {rich.chat.captureRecord && (
                                                    <span className="inline-flex items-center gap-xs rounded-sm bg-[var(--bg-tertiary)] px-sm py-xs text-2xs font-medium text-[var(--text-primary)]">
                                                        <span className="h-2 w-2 rounded-full" style={{ background: 'var(--status-error)' }} aria-hidden="true" />
                                                        <span>Record{rich.chat.captureAudio ? ' + audio' : ''}</span>
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                    <ChatWindowComposer
                                        placeholder={config.identity.placeholder || 'Write a message…'}
                                        showAttach={w.allowAttachments}
                                        showUpload={w.allowAttachments}
                                        accept={attachmentAccept}
                                        attachMode="picker"
                                        showVoice={false}
                                        streaming={typing}
                                        onSend={(text, extra) => sendPreviewText(text, extra)}
                                    />
                                    {rich.chat.privacyNote?.trim() && (
                                        <p className="px-sm pb-xs pt-0.5 text-center text-2xs text-[var(--text-muted)]">
                                            {rich.chat.privacyNote}
                                        </p>
                                    )}
                                </div>
                            </div>
                        }
                    />
                </div>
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

            {/* 1. Bottom Dock — Shared single renderer, active colour only (zero background pill) */}
            {isBottomBar && (
                <PageNav
                    pages={(rich.pages ?? []).filter(p => p.kind === 'chat' || p.enabled)}
                    activePageId={winTab}
                    onSelectPage={p => navigateTo(p.id)}
                />
            )}

            {isBottomSheet && !menuOpen && (
                <div className="flex shrink-0 justify-center bg-[var(--bg-primary)] px-md py-sm">
                    <button
                        type="button"
                        aria-label="Open command hub"
                        onClick={() => setMenuOpen(true)}
                        className="inline-flex items-center gap-2 rounded-full border border-[var(--border-color)] bg-[var(--bg-secondary)]/95 px-4 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-[var(--shadow-md)] backdrop-blur-lg"
                    >
                        <Compass size={14} className="text-[var(--accent-color)]" aria-hidden="true" />
                        <span>Explore · {activePage?.label || 'Home'}</span>
                    </button>
                </div>
            )}

            {isSideDrawer && menuOpen && (
                <div className="absolute inset-0 z-40 flex justify-end bg-black/45 backdrop-blur-[2px]" onClick={() => setMenuOpen(false)}>
                    <aside
                        role="dialog"
                        aria-label="Navigation sidebar"
                        onClick={e => e.stopPropagation()}
                        className="flex h-full w-64 max-w-[82%] flex-col border-l border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] shadow-[var(--shadow-lg)]"
                    >
                        <div className="flex items-center justify-between border-b border-[var(--border-color)] px-md py-sm">
                            <span className="truncate text-sm font-semibold">{config.identity.name || 'Support'}</span>
                            <IconButton size="xs" aria-label="Close sidebar" onClick={() => setMenuOpen(false)}>
                                <X size={14} aria-hidden="true" />
                            </IconButton>
                        </div>
                        <div className="flex flex-1 flex-col gap-1 overflow-y-auto p-sm">
                            <span className="px-sm pb-1 text-2xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Pages</span>
                            {navItems.map(({ id, label, page: p }) => {
                                const active = winTab === id;
                                return (
                                    <button
                                        key={id}
                                        type="button"
                                        onClick={() => navigateTo(id)}
                                        className={`flex items-center gap-sm rounded-lg px-sm py-2 text-left text-xs font-medium ${
                                            active
                                                ? 'font-semibold text-[var(--accent-color)]'
                                                : 'text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]'
                                        }`}
                                    >
                                        <PageGlyph page={p} size={15} />
                                        <span className="flex-1 truncate">{label}</span>
                                        {active && <Icons.Check size={14} aria-hidden="true" />}
                                    </button>
                                );
                            })}
                        </div>
                        {w.allowHumanHandoff && (
                            <div className="border-t border-[var(--border-color)] p-sm">
                                <button
                                    type="button"
                                    onClick={() => { setHandoffActive(true); openKind('chat'); }}
                                    className="flex w-full items-center justify-center gap-sm rounded-lg bg-[var(--bg-secondary)] py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]"
                                >
                                    <Icons.UserCheck size={14} aria-hidden="true" />
                                    <span>Talk to a human</span>
                                </button>
                            </div>
                        )}
                    </aside>
                </div>
            )}

            {isBottomSheet && menuOpen && (
                <div className="absolute inset-0 z-40 flex items-end bg-black/45 backdrop-blur-[2px]" onClick={() => setMenuOpen(false)}>
                    <div
                        role="dialog"
                        aria-label="Command hub"
                        onClick={e => e.stopPropagation()}
                        className="flex w-full flex-col gap-sm rounded-t-2xl border-t border-[var(--border-color)] bg-[var(--bg-primary)] p-md text-[var(--text-primary)] shadow-[var(--shadow-lg)]"
                    >
                        <div className="flex justify-center"><span className="h-1 w-9 rounded-full bg-[var(--text-muted)]/40" /></div>
                        <div className="flex items-center gap-xs rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] px-sm py-1.5">
                            <Search size={14} className="text-[var(--text-muted)]" aria-hidden="true" />
                            <input
                                type="text"
                                value={sheetQuery}
                                onChange={e => setSheetQuery(e.target.value)}
                                placeholder="Jump to a page or search FAQs…"
                                className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text-primary)] focus:outline-none"
                            />
                            <IconButton size="xs" aria-label="Close command hub" onClick={() => setMenuOpen(false)}>
                                <X size={13} aria-hidden="true" />
                            </IconButton>
                        </div>
                        <div className="grid grid-cols-2 gap-xs">
                            {filteredSheetPages.map(({ id, label, page: p }) => {
                                const active = winTab === id;
                                return (
                                    <button
                                        key={id}
                                        type="button"
                                        onClick={() => navigateTo(id)}
                                        className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-md text-xs font-semibold ${
                                            active
                                                ? 'border-[var(--accent-color)] bg-transparent text-[var(--accent-color)]'
                                                : 'border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]'
                                        }`}
                                    >
                                        <PageGlyph page={p} size={18} />
                                        <span>{label}</span>
                                    </button>
                                );
                            })}
                        </div>
                        {filteredSheetFaqs.length > 0 && (
                            <div className="flex flex-col gap-1">
                                <span className="text-2xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Matching FAQs</span>
                                {filteredSheetFaqs.map(faq => (
                                    <button
                                        key={faq.id}
                                        type="button"
                                        onClick={() => { setExpandedFaq(faq.id); openKind('faq'); }}
                                        className="truncate rounded-lg bg-[var(--bg-secondary)] px-sm py-1.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]"
                                    >
                                        {faq.question}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {rich.showPoweredBy && (
                <div className="shrink-0 border-t border-[var(--border-color)] bg-[var(--bg-secondary)] py-xs text-center text-2xs text-[var(--text-muted)]">
                    Powered by Cluaiz
                </div>
            )}
        </div>
    );

    const skinBgStyle: CSSProperties = {
        background: 'var(--cw-glow-bg, var(--bg-primary))',
    };

    // Chrome Ask-Gemini-style full-height docked side panel (pushes Studio page aside as a flex sibling!)
    if (open && isSidePanel) {
        return (
            <aside
                ref={widgetRef}
                data-skin={rich.skin}
                style={{ ...themeVars, ...skinBgStyle, width: widthPx }}
                className={`relative flex h-full shrink-0 flex-col bg-[var(--bg-primary)] text-[var(--text-primary)] ${elevationCls} ${
                    dockSide === 'left' ? 'border-r border-[var(--border-color)]' : 'border-l border-[var(--border-color)]'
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
                    className={`pointer-events-auto absolute flex flex-col overflow-hidden border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] ${elevationCls} ${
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
