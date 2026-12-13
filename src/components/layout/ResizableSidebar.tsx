import React, { useEffect, useRef, useState } from 'react';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { usePanelStyle } from '../../core/panelStyle';
import { useSidebarPanel } from './useSidebarPanel';

interface ResizableSidebarProps {
    children: React.ReactNode;
    hidden?: boolean;
}

export function ResizableSidebar({ children, hidden }: ResizableSidebarProps) {
    const { 
        sidebarOpen, 
        sidebarWidth, 
        sidebarPosition, 
 
        sidebarPeeked, 
        setSidebarWidth, 
        toggleSidebar 
    } = useLayoutStore();
    const [isResizing, setIsResizing] = useState(false);
    // Every rounded style hides the line between sidebar and frame; Islands also makes the sidebar a card
    const { floating, islands } = usePanelStyle();
    // Phone: the list pane fills the screen. Tablet: the rail keeps its place and the panel opens over the page.
    const { viewport, collapsed: sidebarCollapsed } = useSidebarPanel();
    const sidebarRef = useRef<HTMLDivElement>(null);

    // Drag constraints: Min 260px (52px rail + panel), Max 30% of page width
    const minWidth = 260;

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!isResizing || sidebarCollapsed) return;
            
            let newWidth = 200;
            if (sidebarPosition === 'left') {
                newWidth = e.clientX;
            } else {
                newWidth = window.innerWidth - e.clientX;
            }

            const currentMaxWidth = Math.max(window.innerWidth * 0.3, minWidth);
            if (newWidth < minWidth) newWidth = minWidth;
            if (newWidth > currentMaxWidth) newWidth = currentMaxWidth;
            setSidebarWidth(newWidth);
        };

        const handleMouseUp = () => {
            setIsResizing(false);
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
        };

        if (isResizing && !sidebarCollapsed) {
            document.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('mouseup', handleMouseUp);
            document.body.style.cursor = 'col-resize';
            document.body.style.userSelect = 'none';
        }

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
        };
    }, [isResizing, sidebarPosition, sidebarCollapsed, setSidebarWidth]);

    // The icon rail is always shown (owner, 2026-11-28); only the panel next to it closes.

    // 52px = the always-visible icon rail; open = rail + panel.
    const currentWidth = sidebarCollapsed ? 52 : sidebarWidth;

    const desktopClasses = sidebarPeeked
        ? `absolute inset-y-0 ${
              sidebarPosition === 'left' ? 'left-0 border-r shadow-[5px_0_25px_rgba(0,0,0,0.5)]' : 'right-0 border-l shadow-[-5px_0_25px_rgba(0,0,0,0.5)]'
          } z-dropdown bg-[var(--bg-secondary)] text-[var(--text-primary)] flex flex-col overflow-visible ${isResizing ? '' : 'transition-all duration-slow ease-standard'}`
        : `relative flex-shrink-0 text-[var(--text-primary)] flex flex-col overflow-visible ${isResizing ? '' : 'transition-all duration-slow ease-standard'} ${
            islands ? `my-sm ${sidebarPosition === 'left' ? 'ml-sm' : 'mr-sm'}` : 'h-full bg-[var(--bg-secondary)]'}`;

    if (viewport === 'phone') {
        return (
            <div style={hidden ? { display: 'none' } : undefined} className="relative w-full h-full flex flex-col bg-[var(--bg-secondary)] text-[var(--text-primary)] overflow-hidden">
                {children}
            </div>
        );
    }

    if (viewport === 'tablet') {
        // The outer box keeps only the rail's width in the row (plus the Islands gap); the sidebar itself is
        // absolute, so an open panel lies over the page as a drawer and the page keeps its width.
        const railBox = islands ? 'calc(52px + 0.5rem)' : '52px';
        const left = sidebarPosition === 'left';
        return (
            <div className="relative shrink-0 h-full" style={{ width: railBox }}>
                <div
                    className={`absolute inset-y-0 ${left ? 'left-0' : 'right-0'} z-40 flex flex-col text-[var(--text-primary)] transition-[width] duration-normal ease-standard ${
                        islands ? `py-sm ${left ? 'pl-sm' : 'pr-sm'}` : 'bg-[var(--bg-secondary)]'} ${
                        !sidebarCollapsed && !islands ? (left ? 'shadow-[5px_0_25px_rgba(0,0,0,0.35)]' : 'shadow-[-5px_0_25px_rgba(0,0,0,0.35)]') : ''}`}
                    style={{
                        width: sidebarCollapsed ? railBox : `min(${sidebarWidth}px, calc(100vw - 3rem))`,
                        borderRight: left && !floating ? '1px solid var(--border-color)' : 'none',
                        borderLeft: !left && !floating ? '1px solid var(--border-color)' : 'none',
                    }}
                >
                    <div className={`flex-1 min-h-0 flex flex-col ${islands ? 'overflow-visible' : 'overflow-hidden'}`}>
                        {children}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div
            ref={sidebarRef}
            className={desktopClasses}
            style={{ 
                width: `${currentWidth}px`, 
                // Floating panel style: no line between the sidebar and the frame, the gap separates them
                borderRight: sidebarPosition === 'left' && !floating ? '1px solid var(--border-color)' : 'none',
                borderLeft: sidebarPosition === 'right' && !floating ? '1px solid var(--border-color)' : 'none'
            }}
        >
            <div className={`flex-1 overflow-y-auto flex flex-col ${islands ? 'overflow-visible' : 'overflow-x-hidden'}`}>
                {children}
            </div>

            {/* Centered Border Resizer Overlay - 1 single line, 0 black gap, glowing hover */}
            {!sidebarCollapsed && (
                <div
                    className={`absolute top-0 h-full w-2 cursor-col-resize z-30 group ${
                        sidebarPosition === 'left' ? 'right-0 translate-x-1/2' : 'left-0 -translate-x-1/2'
                    }`}
                    onMouseDown={(e) => {
                        e.preventDefault();
                        setIsResizing(true);
                    }}
                    title="Drag to resize sidebar"
                >
                    {/* Subtle Accent Line Indicator directly on the single 1px border without harsh shadows */}
                    <div className={`absolute inset-y-0 left-1/2 -translate-x-1/2 w-[1.5px] transition-all duration-fast pointer-events-none ${
                        isResizing 
                            ? 'opacity-100 bg-[var(--accent-color)]/80' 
                            : 'opacity-0 group-hover:opacity-100 group-hover:bg-[var(--accent-color)]/70'
                    }`} />
                </div>
            )}
        </div>
    );
}

