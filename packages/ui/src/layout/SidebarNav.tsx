import React, { useRef } from 'react';
import { moveSidebarFocus, SidebarSectionList, type SidebarSection } from './Sidebar';

/**
 * The rows of `Sidebar` without its column: sections, their headings with an optional action, and nested
 * items, for a panel that already has its own frame (such as a view's list inside the App's sidebar).
 * Same look (`ui-sidebar-*` rules) and the same keys: Arrow Up and Down move between items, Home and End
 * go to the ends. Fills its container's width.
 */
export interface SidebarNavProps {
    sections: SidebarSection[];
    activeId?: string | null;
    onSelect: (id: string) => void;
    /** Accessible name of the navigation landmark. */
    'aria-label': string;
    /** Content under the sections, kept at the bottom when the panel is taller than the list. */
    footer?: React.ReactNode;
    className?: string;
}

export function SidebarNav({ sections, activeId = null, onSelect, 'aria-label': ariaLabel, footer, className = '' }: SidebarNavProps) {
    const ref = useRef<HTMLElement>(null);
    return (
        <nav ref={ref} aria-label={ariaLabel} onKeyDown={(event) => moveSidebarFocus(event, ref.current)} className={`ui-sidebar-nav ${className}`}>
            <div className="ui-sidebar-nav-body">
                <SidebarSectionList sections={sections} activeId={activeId} onSelect={onSelect} />
            </div>
            {footer && <div className="ui-sidebar-nav-footer">{footer}</div>}
        </nav>
    );
}
