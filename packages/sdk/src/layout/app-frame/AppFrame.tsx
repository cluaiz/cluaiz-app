import React from 'react';

/**
 * The App's overall window layout drawn only from slots: a title bar on top, then one row with the sidebar,
 * the main content and an optional right panel. It reads no store and keeps no state; the caller fills the
 * slots (for example with the SDK `TitleBar`, `Sidebar` and `SplitView`) and leaves out the ones it does
 * not need. The look copies the App's shell (`src/components/layout/AppShell.tsx`) and lives in the
 * `ui-frame` rules of the SDK theme CSS.
 *
 * `sidebarSide="right"` mirrors the row as the App does: the sidebar moves to the right edge and the right
 * panel to the left edge, so the main content always sits between them.
 */
export interface AppFrameProps {
    /** Top bar, such as the SDK `TitleBar`. */
    titleBar?: React.ReactNode;
    /** Navigation column, such as the SDK `Sidebar`. It keeps its own width. */
    sidebar?: React.ReactNode;
    /** The page. Drawn in a `<main>` element that takes the free width. */
    main: React.ReactNode;
    /** Extra column on the side away from the sidebar, `--right-panel-w` wide. Leave it out to hide it. */
    rightPanel?: React.ReactNode;
    /** Accessible name of the right panel. Default: "Side panel". */
    rightPanelLabel?: string;
    /** Edge of the sidebar. Default: left. */
    sidebarSide?: 'left' | 'right';
    /** Content placed over the whole frame, such as a window-wide tint or a modal host. */
    overlay?: React.ReactNode;
    className?: string;
}

export function AppFrame({
    titleBar,
    sidebar,
    main,
    rightPanel,
    rightPanelLabel = 'Side panel',
    sidebarSide = 'left',
    overlay,
    className = ''
}: AppFrameProps) {
    const sidebarSlot = sidebar != null && <div className="ui-frame-sidebar">{sidebar}</div>;
    const panelSlot = rightPanel != null && (
        <aside aria-label={rightPanelLabel} className="ui-frame-panel">{rightPanel}</aside>
    );

    return (
        <div data-sidebar-side={sidebarSide} className={`ui-frame ${className}`}>
            {titleBar}
            <div className="ui-frame-row">
                {sidebarSide === 'left' ? sidebarSlot : panelSlot}
                <main className="ui-frame-main">{main}</main>
                {sidebarSide === 'left' ? panelSlot : sidebarSlot}
            </div>
            {overlay}
        </div>
    );
}
