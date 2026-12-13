import { useEffect, useState } from 'react';
import { isTauri } from '../../core/tauri-api';
import { minimizeWindow, toggleMaximizeWindow, closeWindow } from '../../core/tauri-api';
import { Copy, Minus, MoreVertical, Square, X } from '@cluaiz/ui/icon';
import { useThemeStore } from '../../store/ui/useThemeStore';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { CluaizLogo } from '../ui/CluaizLogo';
import { isMobileDevice } from '../../core/viewport';
import { usePanelStyle } from '../../core/panelStyle';
import { SidebarToggleIcon } from './SidebarToggleIcon';

export function TitleBar() {
    const [inTauri, setInTauri] = useState(false);
    const [isMaximized, setIsMaximized] = useState(false);
    const { theme } = useThemeStore();
    const { sidebarOpen, sidebarCollapsed, sidebarPosition, setSidebarCollapsed } = useLayoutStore();
    // Floating panels: no line under the title bar, so the bar and the frame read as one surface around the panel
    const { floating } = usePanelStyle();

    useEffect(() => {
        const checkTauri = isTauri();
        
        // Hide TitleBar completely on Mobile devices
        if (checkTauri && !isMobileDevice()) {
            setInTauri(true);
            const checkMaximized = async () => {
                try {
                    const max = await getCurrentWindow().isMaximized();
                    setIsMaximized(max);
                } catch (e) {}
            };
            
            checkMaximized();
            window.addEventListener('resize', checkMaximized);
            // SDK overlays (Drawer) start below this bar: --overlay-top is the free space at the top of the window.
            document.documentElement.style.setProperty('--overlay-top', 'var(--titlebar-h)');
            return () => {
                window.removeEventListener('resize', checkMaximized);
                document.documentElement.style.removeProperty('--overlay-top');
            };
        } else {
            setInTauri(false);
        }
    }, []);

    if (!inTauri) return null;

    const isMac = navigator.userAgent.includes('Mac OS') || navigator.userAgent.includes('Macintosh');

    const WindowControls = () => (
        <div className="flex h-full z-dropdown">
            {isMac && (
                <button 
                    onClick={closeWindow}
                    className="h-full px-md text-[var(--text-muted)] hover:bg-[var(--status-error)] hover:text-white flex items-center justify-center transition-colors focus:outline-none cursor-pointer z-dropdown"
                    title="Close"
                >
                    <X size={14} />
                </button>
            )}
            <button 
                onClick={minimizeWindow}
                className="h-full px-md text-[var(--text-muted)] hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors focus:outline-none cursor-pointer z-dropdown"
                title="Minimize"
            >
                <Minus size={14} />
            </button>
            <button 
                onClick={async () => {
                    await toggleMaximizeWindow();
                    setIsMaximized(await getCurrentWindow().isMaximized());
                }}
                className="group h-full px-md text-[var(--text-muted)] hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors focus:outline-none cursor-pointer z-dropdown"
                title={isMaximized ? "Restore Down" : "Maximize"}
            >
                {/* The animated icon set has no plain Square, so this one grows a little on hover. */}
                {isMaximized
                    ? <Copy size={12} className="rotate-180" />
                    : <span className="flex transition-transform duration-normal ease-standard group-hover:scale-125"><Square size={12} /></span>}
            </button>
            {!isMac && (
                <button 
                    onClick={closeWindow}
                    className="h-full px-md text-[var(--text-muted)] hover:bg-[var(--status-error)] hover:text-white flex items-center justify-center transition-colors focus:outline-none cursor-pointer z-dropdown"
                    title="Close"
                >
                    <X size={14} />
                </button>
            )}
        </div>
    );

    const LogoSection = () => (
        <div className="flex items-center px-md h-full">
            <div data-tauri-drag-region className="flex items-center h-full cursor-default pr-md">
                <CluaizLogo size={16} alt="Cluaiz Logo" className="mr-sm" />
                {/* Baseline row: "Preview" sits on the bottom line of "Cluaiz", not in the middle. */}
                <span className="flex items-baseline pointer-events-none">
                    <span className="text-sm font-bold text-[var(--text-primary)] tracking-widest">
                        Cluaiz
                    </span>
                </span>
            </div>

            {!sidebarOpen && (
                <div className="flex items-center gap-xs border-l border-[var(--border-color)] pl-sm h-4 z-dropdown">
                    {<button
                        onClick={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            document.dispatchEvent(new CustomEvent('open-launcher', { detail: { x: rect.left, y: rect.bottom + 8, toggle: true } }));
                        }}
                        className="p-xs rounded-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
                        title="Menu"
                    >
                        <MoreVertical size={14} />
                    </button>}
                    <button 
                        onClick={() => {
                            if (!sidebarOpen) {
                                useLayoutStore.getState().toggleSidebar();
                            }
                            setSidebarCollapsed(false);
                        }}
                        className="p-xs rounded-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
                        title="Expand Sidebar"
                    >
                        <SidebarToggleIcon side={sidebarPosition} open={false} size={14} />
                    </button>
                </div>
            )}
        </div>
    );

    return (
        <div className={`h-8 bg-[var(--frame-bg,var(--bg-secondary))] ${floating ? '' : 'border-b border-[var(--border-color)]'} flex ${isMac ? 'flex-row' : 'justify-between'} items-center select-none w-full flex-shrink-0 z-toast transition-colors duration-slow`}>
            {isMac && <WindowControls />}
            {isMac && <div className="mx-sm" />}
            
            <LogoSection />
            
            <div data-tauri-drag-region className="flex-1 h-full" />

            {!isMac && <WindowControls />}
        </div>
    );
}
