import React, { useEffect } from 'react';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { useShortcutStore, bindingsMatch, parseKeyboardEvent } from '../../store/ui/useShortcutStore';
import { ResizableSidebar } from './ResizableSidebar';
import { TitleBar } from './TitleBar';
import { useThemeStore, isThemeDark } from '../../store/ui/useThemeStore';
import { usePanelStyle } from '../../core/panelStyle';

interface AppShellProps {
    sidebarContent?: React.ReactNode;
    mainContent?: React.ReactNode;
    rightPanelContent?: React.ReactNode;
}

export function AppShell({ sidebarContent, mainContent, rightPanelContent }: AppShellProps) {
    const {
        sidebarOpen,
        sidebarCollapsed,
        sidebarWidth,
        sidebarPeeked,
        sidebarPosition,
        toggleSidebar,
        toggleSidebarCollapsed,
        setSidebarPeeked,
        rightPanelOpen
    } = useLayoutStore();

    // Night light: a warm layer multiplied over the whole window on light themes only (dark themes do not glare)
    const nightLightLevel = useThemeStore(state => (isThemeDark(state.theme) ? 0 : state.nightLight));
    const nightLightAuto = useThemeStore(state => state.nightLightAuto);
    const { floating, islands, panelClass, panelStyle, frameStyle } = usePanelStyle();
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

    // 1. Dynamic Keyboard Shortcut Listener
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Ignore if typing in input
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
                return;
            }

            const currentBinding = parseKeyboardEvent(e);
            const getBinding = useShortcutStore.getState().getBindingForAction;

            if (bindingsMatch(currentBinding, getBinding('hideSidebar'))) {
                // The icon rail always stays; this opens or closes the panel next to it.
                e.preventDefault();
                toggleSidebarCollapsed();
                setSidebarPeeked(false);
                return;
            }

            if (bindingsMatch(currentBinding, getBinding('toggleSidebar'))) {
                e.preventDefault();
                if (!useLayoutStore.getState().sidebarOpen) {
                    // If it was hidden via Ctrl+B, opening it via Ctrl+Shift+B should show it and toggle collapse
                    useLayoutStore.setState({ sidebarOpen: true });
                }
                toggleSidebarCollapsed();
                return;
            }

            if (bindingsMatch(currentBinding, getBinding('newChat'))) {
                e.preventDefault();
                document.dispatchEvent(new CustomEvent('start-new-chat'));
                return;
            }

            if (bindingsMatch(currentBinding, getBinding('privateChat'))) {
                e.preventDefault();
                document.dispatchEvent(new CustomEvent('start-new-private-chat'));
                return;
            }

            if (bindingsMatch(currentBinding, getBinding('openLauncher'))) {
                e.preventDefault();
                document.dispatchEvent(new CustomEvent('open-launcher'));
                return;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [toggleSidebar, toggleSidebarCollapsed, setSidebarPeeked]);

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
        <ResizableSidebar>
            {sidebarContent}
        </ResizableSidebar>
    ) : null;

    const renderRightPanel = () => {
        if (!rightPanelOpen) return null;
        return (
            <aside
                className="w-80 bg-[var(--bg-secondary)] border-[var(--border-color)] flex-shrink-0 flex flex-col transition-all duration-300"
                style={{
                    borderLeftWidth: sidebarPosition === 'left' ? '1px' : '0px',
                    borderRightWidth: sidebarPosition === 'right' ? '1px' : '0px',
                    borderStyle: 'var(--border-style)'
                }}
            >
                <header
                    className="h-14 border-b border-[var(--border-color)] flex items-center px-4 justify-between bg-[var(--bg-tertiary)]"
                    style={{ borderStyle: 'var(--border-style)' }}
                >
                    <span className="font-bold text-xs tracking-wider text-[var(--accent-color)] uppercase">System Control</span>
                </header>
                <div className="flex-1 overflow-y-auto p-4">
                    {rightPanelContent || <p className="text-[var(--text-muted)] text-sm">No control data available</p>}
                </div>
            </aside>
        );
    };

    // frameStyle (Sidebar shade) is set on the root, not on the row below, so the title bar takes the same colour
    // as the sidebar and the frame; the main panel puts the theme colour back for its own content
    return (
        <div className="flex flex-col h-[100dvh] w-full overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)] transition-all-theme font-[family-name:var(--font-family)] select-none relative" style={frameStyle}>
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

            {/* Central Workspace Canvas */}
            {/* Floating: the main area is a rounded panel set into the window (Settings > Theme > Panel style) */}
            <main
                className={`flex-1 flex flex-col min-w-0 bg-[var(--bg-primary)] relative overflow-hidden ${
                    floating ? `my-2 ${panelClass} ${sidebarPosition === 'right' ? 'ml-2' : 'mr-2'} ${islands ? (sidebarPosition === 'right' ? 'mr-2' : 'ml-2') : ''}` : ''
                }`}
                style={panelStyle}
            >
                {mainContent}
            </main>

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

