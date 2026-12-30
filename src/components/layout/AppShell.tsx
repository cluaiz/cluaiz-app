import React, { useEffect } from 'react';
import { useLayoutStore, showPage } from '../../store/ui/useLayoutStore';
import { useShortcutStore, bindingsMatch, parseKeyboardEvent, DICTATION_SHORTCUT, type ActionId } from '../../store/ui/useShortcutStore';
import { ResizableSidebar } from './ResizableSidebar';
import { TitleBar } from './TitleBar';
import { useThemeStore, isAppDark } from '../../store/ui/useThemeStore';
import { usePanelStyle } from '../../core/panelStyle';
import { openStore } from '../../features/store/openStore';
import { useViewport } from '../../core/viewport';
import { MobilePageBar } from './MobilePageBar';
import { backToList, hasNoPanel } from './useSidebarPanel';
import { isWorkPath, parseCurrentRoute, navigateTo, type MainViewId } from '../../core/router';


interface AppShellProps {
    sidebarContent?: React.ReactNode;
    mainContent?: React.ReactNode;
    rightPanelContent?: React.ReactNode;
    onStartChat?: (privateChat: boolean) => void;
    onCloseOverlay?: () => boolean;
}

export function AppShell({ sidebarContent, mainContent, rightPanelContent, onStartChat, onCloseOverlay }: AppShellProps) {
    const {
        sidebarOpen,
        sidebarCollapsed,
        sidebarWidth,
        sidebarPeeked,
        sidebarPosition,
        setSidebarPeeked,
        rightPanelOpen
    } = useLayoutStore();

    // Night light: a warm layer multiplied over the whole window on light backgrounds only (dark ones do not glare)
    const nightLightLevel = useThemeStore(state => (isAppDark(state) ? 0 : state.nightLight));
    const nightLightAuto = useThemeStore(state => state.nightLightAuto);
    const { floating, islands, panelClass, panelStyle, frameStyle } = usePanelStyle();
    // Phone: one pane at a time (the list or the page); tablet: the sidebar panel is a drawer (src/core/viewport.ts)
    const viewport = useViewport();
    const mobilePane = useLayoutStore(state => state.mobilePane);
    const drawerOpen = useLayoutStore(state => state.drawerOpen);
    const inLibrary = useLayoutStore(state => state.activeView === 'library' || state.activeView === 'code'), noPanel = useLayoutStore(state => hasNoPanel(state.activeView));
    const phoneList = viewport === 'phone' && !!sidebarContent && mobilePane === 'list' && !inLibrary;
    // The Agents page draws its own menu in the list, so it stays there, unseen, while the list is open
    const pageBehindList = useLayoutStore(state => state.activeView === 'automation') && phoneList;
    const phonePage = viewport === 'phone' && (!sidebarContent || mobilePane === 'page' || inLibrary);
    // Auto: only from 19:00 to 07:00; the clock is read again every minute
    const [hour, setHour] = React.useState(() => new Date().getHours());
    useEffect(() => {
        if (!nightLightAuto) return;
        const timer = window.setInterval(() => setHour(new Date().getHours()), 60_000);
        return () => window.clearInterval(timer);
    }, [nightLightAuto]);
    const nightLight = !nightLightAuto || hour >= 19 || hour < 7 ? nightLightLevel : 0;

    // The icon rail is always visible: a "hidden sidebar" saved by an older version becomes a closed panel.
    useEffect(() => {
        if (!useLayoutStore.getState().sidebarOpen) {
            useLayoutStore.setState({ sidebarOpen: true, sidebarCollapsed: true, sidebarPeeked: false });
        }
    }, [sidebarOpen]);

    // Work history already points to its destination inside the page.
    // Other views return to the phone list on system Back.
    useEffect(() => {
        if (viewport !== 'phone') return;
        const onPop = () => {
            const layout = useLayoutStore.getState();
            const { view } = parseCurrentRoute();
            if (isWorkPath(window.location.pathname) || view === 'app-store' || view === 'app-studio' || view === 'library') layout.setMobilePane('page');
            else if (layout.mobilePane === 'page') layout.setMobilePane('list');
        };
        window.addEventListener('popstate', onPop);
        return () => window.removeEventListener('popstate', onPop);
    }, [viewport]);

    // Phone: a swipe right that starts at the left edge goes back to the list, like the system Back gesture
    const edgeTouch = React.useRef<{ x: number; y: number } | null>(null);
    const onEdgeTouchStart = (event: React.TouchEvent) => {
        const touch = event.touches[0];
        edgeTouch.current = touch && touch.clientX < 24 ? { x: touch.clientX, y: touch.clientY } : null;
    };
    const onEdgeTouchEnd = (event: React.TouchEvent) => {
        const start = edgeTouch.current;
        edgeTouch.current = null;
        const touch = event.changedTouches[0];
        if (!start || !touch) return;
        const dx = touch.clientX - start.x;
        if (dx > 80 && Math.abs(touch.clientY - start.y) < dx / 2) backToList();
    };

    useEffect(() => {
        const collapseSidebar = (clearPeek: boolean) => {
            const layout = useLayoutStore.getState();
            // Nothing to open or close here, and the choice for the other pages must not change unseen
            if (hasNoPanel(layout.activeView)) return;
            if (!layout.sidebarOpen) useLayoutStore.setState({ sidebarOpen: true });
            layout.toggleSidebarCollapsed();
            if (clearPeek) layout.setSidebarPeeked(false);
        };

        const openView = (view: MainViewId) => {
            if (useLayoutStore.getState().settingsOpen) document.dispatchEvent(new CustomEvent('close-settings'));
            navigateTo({ view });
            showPage();
        };
        const actions: Record<ActionId, (event: KeyboardEvent) => void | boolean> = {
            newChat: () => onStartChat?.(false),
            privateChat: () => onStartChat?.(true),
            toggleSidebar: () => collapseSidebar(false),
            hideSidebar: () => collapseSidebar(true),
            openLauncher: () => { document.dispatchEvent(new CustomEvent('open-launcher')); },
            settingsMenu: () => { document.dispatchEvent(new CustomEvent('open-settings')); },
            openWork: () => openView('notebook'),
            openLibrary: () => openView('library'),
            openStore: () => openStore(),
            pushToTalk: (event) => {
                if (useLayoutStore.getState().settingsOpen || document.querySelector('[aria-modal="true"]')) return false;
                return !document.dispatchEvent(new CustomEvent(DICTATION_SHORTCUT, {
                    detail: { repeat: event.repeat }, cancelable: true,
                }));
            },
            closeOverlay: () => {
                if (onCloseOverlay?.()) return true;
                const layout = useLayoutStore.getState();
                if (layout.drawerOpen) layout.setDrawerOpen(false);
                else if (viewport === 'phone' && phonePage && sidebarContent) backToList();
                else return false;
                return true;
            },
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.defaultPrevented || event.isComposing) return;
            const target = event.composedPath()[0];
            if (target instanceof Element && target.closest('[data-shortcut-recording]')) return;
            const editing = target instanceof HTMLElement &&
                (target.isContentEditable || target.closest('input, textarea, [role="textbox"]'));
            if (editing && (event.key === 'Escape' || !(event.ctrlKey || event.altKey || event.metaKey))) return;

            const binding = parseKeyboardEvent(event);
            const shortcuts = useShortcutStore.getState().shortcuts;
            const dictate = shortcuts.find(shortcut => shortcut.id === 'pushToTalk');
            const composerDictation = dictate && target instanceof Element &&
                target.closest('[data-chat-composer]') && bindingsMatch(binding, dictate.defaultBinding);
            const match = composerDictation ? dictate : shortcuts.find(shortcut => bindingsMatch(binding, shortcut.binding));
            const action = match && actions[match.id];
            if (!action || action(event) === false) return;

            event.preventDefault();
            event.stopPropagation();
        };

        window.addEventListener('keydown', handleKeyDown, { capture: true });
        return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
    }, [onStartChat, onCloseOverlay, viewport, phonePage, sidebarContent]);

    // 2. Mouse Move Edge Detection (<= 5px to peek, > width + 40px to hide)
    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            const currentWidth = sidebarCollapsed ? 52 : sidebarWidth;

            // If sidebar is fully hidden, check if cursor is near the edge to peek
            if (!sidebarOpen) {
                if (sidebarPosition === 'left') {
                    if (e.clientX <= 5 && !sidebarPeeked) {
                        setSidebarPeeked(true);
                    }
                } else {
                    if (e.clientX >= window.innerWidth - 5 && !sidebarPeeked) {
                        setSidebarPeeked(true);
                    }
                }
            }

            // If sidebar is peeked, check if cursor has left the sidebar boundary
            if (sidebarPeeked) {
                if (sidebarPosition === 'left') {
                    if (e.clientX > currentWidth + 40) {
                        setSidebarPeeked(false);
                    }
                } else {
                    if (e.clientX < window.innerWidth - (currentWidth + 40)) {
                        setSidebarPeeked(false);
                    }
                }
            }
        };

        window.addEventListener('mousemove', handleMouseMove);
        return () => window.removeEventListener('mousemove', handleMouseMove);
    }, [sidebarOpen, sidebarPeeked, sidebarCollapsed, sidebarWidth, sidebarPosition, setSidebarPeeked]);

    // Arrange elements depending on left or right position settings
    // No sidebar content (the Engine install screen) means no empty sidebar column.
    const renderSidebar = () => sidebarContent ? (
        <ResizableSidebar hidden={phonePage}>
            {sidebarContent}
        </ResizableSidebar>
    ) : null;

    const renderRightPanel = () => {
        if (!rightPanelOpen || viewport !== 'desktop') return null;
        return (
            <aside
                className="w-80 bg-[var(--bg-secondary)] border-[var(--border-color)] flex-shrink-0 flex flex-col transition-all duration-slow"
                style={{
                    borderLeftWidth: sidebarPosition === 'left' ? '1px' : '0px',
                    borderRightWidth: sidebarPosition === 'right' ? '1px' : '0px',
                    borderStyle: 'var(--border-style)'
                }}
            >
                <header
                    className="h-14 border-b border-[var(--border-color)] flex items-center px-lg justify-between bg-[var(--bg-tertiary)]"
                    style={{ borderStyle: 'var(--border-style)' }}
                >
                    <span className="font-bold text-sm tracking-wider text-[var(--accent-color)] uppercase">System Control</span>
                </header>
                <div className="flex-1 overflow-y-auto p-lg">
                    {rightPanelContent || <p className="text-[var(--text-muted)] text-base">No control data available</p>}
                </div>
            </aside>
        );
    };

    // frameStyle (Sidebar shade) is set on the root, not on the row below, so the title bar takes the same colour
    // as the sidebar and the frame; the main panel puts the theme colour back for its own content
    return (
        // The safe-area padding keeps the App clear of a phone's notch and home bar (index.html sets
        // viewport-fit=cover); it is 0 on desktops
        <div className="flex flex-col h-[calc(100dvh/var(--app-zoom,1))] w-full overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)] transition-all-theme font-[family-name:var(--font-family)] select-none relative pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]" style={frameStyle}
            onTouchStart={phonePage ? onEdgeTouchStart : undefined}
            onTouchEnd={phonePage ? onEdgeTouchEnd : undefined}
        >
            <TitleBar />
            {nightLight > 0 && (
                <div
                    aria-hidden="true"
                    // Above everything, menus and popups included (some use z-index 100000), so the whole window is
                    // tinted; at z 9999 popups stayed untinted and looked like another theme (owner, 2026-11-29)
                    className="fixed inset-0 pointer-events-none z-[2147483647]"
                    // Multiply keeps text and colours readable and only takes blue out of the light areas.
                    style={{ background: `rgba(255, 170, 80, ${(nightLight / 100) * 0.25})`, mixBlendMode: 'multiply' }}
                />
            )}
            
            <div className={`flex flex-1 w-full min-h-0 relative ${floating ? 'bg-[var(--frame-bg)]' : ''}`}>
                {/* Conditional Layout Arrangement */}
                {sidebarPosition === 'left' && renderSidebar()}
                {sidebarPosition === 'right' && renderRightPanel()}

            {/* Tablet: an open sidebar drawer lies over the page; a tap beside it closes it */}
            {viewport === 'tablet' && drawerOpen && !noPanel && sidebarContent && (
                <div aria-hidden="true" className="absolute inset-0 z-30 bg-black/30" onClick={() => useLayoutStore.getState().setDrawerOpen(false)} />
            )}

            {/* Central Workspace Canvas */}
            {/* Floating: the main area is a rounded panel set into the window (Settings > Theme > Panel style) */}
            {(!phoneList || pageBehindList) && <main
                className={`flex-1 ${pageBehindList ? 'hidden' : 'flex'} flex-col min-w-0 bg-[var(--bg-primary)] relative overflow-hidden ${
                    floating ? `my-sm ${panelClass} ${sidebarPosition === 'right' ? 'ml-sm' : 'mr-sm'} ${islands ? (sidebarPosition === 'right' ? 'mr-sm' : 'ml-sm') : ''}` : ''
                }`}
                style={panelStyle}
            >
                {/* Phone: a bar with Back to the list above the page; desktop and tablet render the page as before */}
                {(phonePage || pageBehindList) && sidebarContent ? (
                    <>
                        <MobilePageBar />
                        <div className="flex-1 min-h-0 flex flex-col relative">{mainContent}</div>
                    </>
                ) : mainContent}
            </main>}

                {sidebarPosition === 'left' && renderRightPanel()}
                {sidebarPosition === 'right' && renderSidebar()}

                {/* No centre glow overlay: a faint radial gradient over the whole window showed as
                    concentric rings on dark themes (8-bit colour banding), and a noise layer did not
                    hide them (owner, 2026-11-28). The "background glow" setting still tints the
                    theme's background colours in ThemeProvider. */}
            </div>
        </div>
    );
}

