import React from 'react';
import { ResizableSidebar as SdkResizableSidebar } from '@cluaiz/ui/layout';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { usePanelStyle } from '../../core/panelStyle';
import { useSidebarPanel } from './useSidebarPanel';

/** The SDK ResizableSidebar with the App's layout store (width, side, peek) and panel style */
export function ResizableSidebar({ children, hidden }: { children: React.ReactNode; hidden?: boolean }) {
    const { sidebarWidth, sidebarPosition, sidebarPeeked, setSidebarWidth } = useLayoutStore();
    // Every rounded style hides the line between sidebar and frame; Islands also makes the sidebar a card
    const { floating, islands } = usePanelStyle();
    // Phone: the list pane fills the screen. Tablet: the rail keeps its place and the panel opens over the page.
    // The icon rail is always shown (owner, 2026-11-28); only the panel next to it closes.
    const { viewport, collapsed } = useSidebarPanel();
    return <SdkResizableSidebar hidden={hidden} viewport={viewport} collapsed={collapsed} width={sidebarWidth}
        onWidthChange={setSidebarWidth} side={sidebarPosition} peeked={sidebarPeeked} floating={floating} islands={islands}>
        {children}
    </SdkResizableSidebar>;
}
