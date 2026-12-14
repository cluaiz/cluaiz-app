import React, { useEffect, useState } from 'react';

export interface ResizableSidebarProps {
    children: React.ReactNode;
    /** Hidden but kept mounted (phone, while another pane is shown). */
    hidden?: boolean;
    /** phone: the pane fills the screen. tablet: the rail keeps its place and the open panel lies over the page. desktop: a resizable column. */
    viewport: 'phone' | 'tablet' | 'desktop';
    /** Only the icon rail shows (railWidth); the panel next to it is closed. */
    collapsed: boolean;
    /** Open width in px (rail + panel). */
    width: number;
    /** Called while the border is dragged, with the new width kept between minWidth and maxWidth. */
    onWidthChange: (width: number) => void;
    /** Edge of the window. Default left. */
    side?: 'left' | 'right';
    /** Desktop: opened over the page for a moment (a peek) instead of taking its own column. */
    peeked?: boolean;
    /** Rounded panel styles: no border line between the sidebar and the frame. */
    floating?: boolean;
    /** The Islands panel style: the sidebar is a card with a gap around it. */
    islands?: boolean;
    /** Width of the always-shown icon rail in px. Default 52. */
    railWidth?: number;
    /** Narrowest open width in px. Default 260 (rail + panel). */
    minWidth?: number;
    /** Widest open width as a fraction of the window. Default 0.3. */
    maxWidth?: number;
}

/**
 * The App's sidebar column, drawn from props only: the icon rail is always shown and the panel next to it opens
 * and closes. On a desktop an 8px drag zone sits centred on the inner border and shows an accent line on hover and
 * while dragging; the width stays between minWidth and maxWidth of the window. The App passes its layout store and
 * panel style (src/components/layout/ResizableSidebar.tsx).
 */
export function ResizableSidebar({
    children, hidden, viewport, collapsed, width, onWidthChange, side = 'left', peeked = false,
    floating = false, islands = false, railWidth = 52, minWidth = 260, maxWidth = 0.3,
}: ResizableSidebarProps) {
    const [isResizing, setIsResizing] = useState(false);

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!isResizing || collapsed) return;
            let newWidth = side === 'left' ? e.clientX : window.innerWidth - e.clientX;
            const currentMaxWidth = Math.max(window.innerWidth * maxWidth, minWidth);
            if (newWidth < minWidth) newWidth = minWidth;
            if (newWidth > currentMaxWidth) newWidth = currentMaxWidth;
            onWidthChange(newWidth);
        };

        const handleMouseUp = () => {
            setIsResizing(false);
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
        };

        if (isResizing && !collapsed) {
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
    }, [isResizing, side, collapsed, onWidthChange, minWidth, maxWidth]);

    // The rail is always shown; open = rail + panel
    const currentWidth = collapsed ? railWidth : width;

    const desktopClasses = peeked
        ? `absolute inset-y-0 ${
              side === 'left' ? 'left-0 border-r shadow-[5px_0_25px_rgba(0,0,0,0.5)]' : 'right-0 border-l shadow-[-5px_0_25px_rgba(0,0,0,0.5)]'
          } z-dropdown bg-[var(--bg-secondary)] text-[var(--text-primary)] flex flex-col overflow-visible ${isResizing ? '' : 'transition-all duration-slow ease-standard'}`
        : `relative flex-shrink-0 text-[var(--text-primary)] flex flex-col overflow-visible ${isResizing ? '' : 'transition-all duration-slow ease-standard'} ${
            islands ? `my-sm ${side === 'left' ? 'ml-sm' : 'mr-sm'}` : 'h-full bg-[var(--bg-secondary)]'}`;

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
        const railBox = islands ? `calc(${railWidth}px + 0.5rem)` : `${railWidth}px`;
        const left = side === 'left';
        return (
            <div className="relative shrink-0 h-full" style={{ width: railBox }}>
                <div
                    className={`absolute inset-y-0 ${left ? 'left-0' : 'right-0'} z-40 flex flex-col text-[var(--text-primary)] transition-[width] duration-normal ease-standard ${
                        islands ? `py-sm ${left ? 'pl-sm' : 'pr-sm'}` : 'bg-[var(--bg-secondary)]'} ${
                        !collapsed && !islands ? (left ? 'shadow-[5px_0_25px_rgba(0,0,0,0.35)]' : 'shadow-[-5px_0_25px_rgba(0,0,0,0.35)]') : ''}`}
                    style={{
                        width: collapsed ? railBox : `min(${width}px, calc(100vw - 3rem))`,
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
            className={desktopClasses}
            style={{
                width: `${currentWidth}px`,
                // Floating panel style: no line between the sidebar and the frame, the gap separates them
                borderRight: side === 'left' && !floating ? '1px solid var(--border-color)' : 'none',
                borderLeft: side === 'right' && !floating ? '1px solid var(--border-color)' : 'none'
            }}
        >
            <div className={`flex-1 overflow-y-auto flex flex-col ${islands ? 'overflow-visible' : 'overflow-x-hidden'}`}>
                {children}
            </div>

            {/* Drag zone centred on the border: one line, shown on hover and while dragging */}
            {!collapsed && (
                <div
                    className={`absolute top-0 h-full w-2 cursor-col-resize z-30 group ${
                        side === 'left' ? 'right-0 translate-x-1/2' : 'left-0 -translate-x-1/2'
                    }`}
                    onMouseDown={(e) => {
                        e.preventDefault();
                        setIsResizing(true);
                    }}
                    title="Drag to resize sidebar"
                >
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
