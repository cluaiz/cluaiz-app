import { useEffect, useState } from 'react';
import { TitleBar as SdkTitleBar } from '@cluaiz/ui/layout';
import { MoreVertical } from '@cluaiz/ui/icon';
import { isTauri, minimizeWindow, toggleMaximizeWindow, closeWindow } from '../../core/tauri-api';
import { useProjectStore } from '../../store/workspace/useProjectStore';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { CluaizLogo } from '../ui/CluaizLogo';
import { isMobileDevice } from '../../core/viewport';
import { usePanelStyle } from '../../core/panelStyle';
import { SidebarToggleIcon } from './SidebarToggleIcon';

/**
 * The desktop App's title bar: the SDK TitleBar (@cluaiz/ui/layout) with the App's data. This file only wires
 * the Tauri window (minimize, maximize, close, maximized state), the logo, and the Menu and Expand Sidebar
 * buttons shown while the sidebar is closed. Browsers and phones get no title bar.
 */
export function TitleBar() {
    const inCode = useLayoutStore(s => s.activeView === 'code');
    const project = useProjectStore(s => inCode ? s.getActiveProject() : null);
    const [inTauri, setInTauri] = useState(false);
    const [isMaximized, setIsMaximized] = useState(false);
    const { sidebarOpen, sidebarPosition, setSidebarCollapsed } = useLayoutStore();
    // Floating panels: no line under the title bar, so the bar and the frame read as one surface around the panel
    const { floating } = usePanelStyle();

    useEffect(() => {
        if (!isTauri() || isMobileDevice()) { setInTauri(false); return; }
        setInTauri(true);
        const checkMaximized = async () => {
            try { setIsMaximized(await getCurrentWindow().isMaximized()); } catch { /* window closed */ }
        };
        void checkMaximized();
        window.addEventListener('resize', checkMaximized);
        // SDK overlays (Dialog, Drawer) start below this bar: --overlay-top is the free space at the top of the window.
        document.documentElement.style.setProperty('--overlay-top', 'var(--titlebar-h)');
        return () => {
            window.removeEventListener('resize', checkMaximized);
            document.documentElement.style.removeProperty('--overlay-top');
        };
    }, []);

    if (!inTauri) return null;

    const isMac = navigator.userAgent.includes('Mac OS') || navigator.userAgent.includes('Macintosh');
    const sidebarButtons = !sidebarOpen && <>
        <button
            type="button"
            onClick={e => {
                const rect = e.currentTarget.getBoundingClientRect();
                document.dispatchEvent(new CustomEvent('open-launcher', { detail: { x: rect.left, y: rect.bottom + 8, toggle: true } }));
            }}
            className="p-xs rounded-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
            title="Menu"
        >
            <MoreVertical size={14} />
        </button>
        <button
            type="button"
            onClick={() => {
                if (!useLayoutStore.getState().sidebarOpen) useLayoutStore.getState().toggleSidebar();
                setSidebarCollapsed(false);
            }}
            className="p-xs rounded-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
            title="Expand Sidebar"
        >
            <SidebarToggleIcon side={sidebarPosition} open={false} size={14} />
        </button>
    </>;

    return (
        <SdkTitleBar
            icon={<CluaizLogo size={16} alt="Cluaiz Logo" />}
            title="Cluaiz"
            center={inCode ? <span data-tauri-drag-region className="block truncate max-w-[45vw] text-xs" title={project?.rootPath}>{project?.name || 'Code'}</span> : undefined}
            left={sidebarButtons || undefined}
            controlsSide={isMac ? 'left' : 'right'}
            bordered={!floating}
            maximized={isMaximized}
            onMinimize={minimizeWindow}
            onMaximize={async () => {
                await toggleMaximizeWindow();
                setIsMaximized(await getCurrentWindow().isMaximized());
            }}
            onClose={closeWindow}
        />
    );
}
