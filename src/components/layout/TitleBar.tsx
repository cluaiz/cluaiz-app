import { useEffect, useState } from 'react';
import { isTauri } from '../../core/tauri-api';
import { minimizeWindow, toggleMaximizeWindow, closeWindow } from '../../core/tauri-api';
import { Icons as AnimatedIcons } from '../animate-ui/icons';
import { useThemeStore } from '../../store/ui/useThemeStore';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { CluaizLogo } from '../ui/CluaizLogo';
import { isMobileDevice } from '../../core/viewport';
import { usePanelStyle } from '../../core/panelStyle';
const { Minus, Square, X, MoreVertical, PanelLeftOpen, Copy } = AnimatedIcons;

export function TitleBar() {
    const [inTauri, setInTauri] = useState(false);
    const [isMaximized, setIsMaximized] = useState(false);
    const { theme } = useThemeStore();
    const { sidebarOpen, sidebarCollapsed, setSidebarCollapsed } = useLayoutStore();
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
            return () => window.removeEventListener('resize', checkMaximized);
        } else {
            setInTauri(false);
        }
    }, []);

    if (!inTauri) return null;

    const isMac = navigator.userAgent.includes('Mac OS') || navigator.userAgent.includes('Macintosh');

    const WindowControls = () => (
        <div className="flex h-full z-50">
            {isMac && (
                <button 
                    onClick={closeWindow}
                    className="h-full px-3 text-[var(--text-muted)] hover:bg-red-500 hover:text-white flex items-center justify-center transition-colors focus:outline-none cursor-pointer z-50"
                    title="Close"
                >
                    <X size={14} />
                </button>
            )}
            <button 
                onClick={minimizeWindow}
                className="h-full px-3 text-[var(--text-muted)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors focus:outline-none cursor-pointer z-50"
                title="Minimize"
            >
                <Minus size={14} />
            </button>
            <button 
                onClick={async () => {
                    await toggleMaximizeWindow();
                    setIsMaximized(await getCurrentWindow().isMaximized());
                }}
                className="group h-full px-3 text-[var(--text-muted)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors focus:outline-none cursor-pointer z-50"
                title={isMaximized ? "Restore Down" : "Maximize"}
            >
                {/* The animated icon set has no plain Square, so this one grows a little on hover. */}
                {isMaximized
                    ? <Copy size={12} className="rotate-180" />
                    : <span className="flex transition-transform duration-200 ease-out group-hover:scale-125"><Square size={12} /></span>}
            </button>
            {!isMac && (
                <button 
                    onClick={closeWindow}
                    className="h-full px-3 text-[var(--text-muted)] hover:bg-red-500 hover:text-white flex items-center justify-center transition-colors focus:outline-none cursor-pointer z-50"
                    title="Close"
                >
                    <X size={14} />
                </button>
            )}
        </div>
    );

    const LogoSection = () => (
        <div className="flex items-center px-3 h-full">
            <div data-tauri-drag-region className="flex items-center h-full cursor-default pr-3">
                <CluaizLogo size={16} alt="Cluaiz Logo" className="mr-2" />
                {/* Baseline row: "Preview" sits on the bottom line of "Cluaiz", not in the middle. */}
                <span className="flex items-baseline pointer-events-none">
                    <span className="text-xs font-bold text-[var(--text-primary)] tracking-widest">
                        Cluaiz
                    </span>
                    {/* App 0.1.x is a pre-release; "Alpha" comes with 0.2.0 and "Beta" with 0.3.0. */}
                    <span className="ml-1 text-px-7 leading-none font-medium text-[var(--text-muted)] opacity-70">
                        Preview
                    </span>
                </span>
            </div>

            {!sidebarOpen && (
                <div className="flex items-center gap-1 border-l border-[var(--border-color)] pl-2 h-4 z-50">
                    {<button
                        onClick={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            document.dispatchEvent(new CustomEvent('open-launcher', { detail: { x: rect.left, y: rect.bottom + 8, toggle: true } }));
                        }}
                        className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] transition-colors cursor-pointer"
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
                        className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] transition-colors cursor-pointer"
                        title="Expand Sidebar"
                    >
                        <PanelLeftOpen size={14} />
                    </button>
                </div>
            )}
        </div>
    );

    return (
        <div className={`h-8 bg-[var(--frame-bg,var(--bg-secondary))] ${floating ? '' : 'border-b border-[var(--border-color)]'} flex ${isMac ? 'flex-row' : 'justify-between'} items-center select-none w-full flex-shrink-0 z-[9999] transition-colors duration-300`}>
            {isMac && <WindowControls />}
            {isMac && <div className="mx-2" />}
            
            <LogoSection />
            
            <div data-tauri-drag-region className="flex-1 h-full" />

            {!isMac && <WindowControls />}
        </div>
    );
}
