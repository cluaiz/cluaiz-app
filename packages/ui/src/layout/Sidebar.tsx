import React, { useRef } from 'react';
import { Icon, type IconGlyph } from '../../../sdk/src/icons/Icon';
import { PanelLeftClose, PanelLeftOpen } from '../../../sdk/src/icons/lucide';
import { IconButton } from '../button/IconButton';
import { Tooltip } from '../feedback/Tooltip';

/**
 * A navigation sidebar drawn only from props: the caller passes the sections and items as data, which item
 * is active and whether the sidebar is collapsed, and gets `onSelect` and `onCollapsedChange` back. It reads
 * no store. Expanded, it shows section titles and one row per item (the look of the App's chat list rows);
 * collapsed, it is a narrow rail of square icon buttons with an edge mark on the active one and the label in
 * a tooltip (the look of the App's icon rail). The look lives in the `ui-sidebar` rules of the SDK theme CSS
 * and uses tokens only, including `--sidebar-w` and `--sidebar-w-collapsed` for the two widths.
 *
 * Keyboard: every item is a button, so Tab reaches it and Enter or Space selects it. Arrow Up and Arrow Down
 * move focus to the previous or next item, Home and End to the first and last. The active item has
 * `aria-current="page"`.
 */
export interface SidebarItem {
    /** Unique among all items of the sidebar; passed to `onSelect`. */
    id: string;
    /** Visible text when expanded; tooltip and accessible name when collapsed. */
    label: string;
    /** Icon drawn before the label, for example `Lucide.Star`. Collapsed items without an icon show the first letter. */
    icon?: IconGlyph;
    /** Short count or status shown at the end of the row (a small mark on the icon when collapsed). */
    badge?: React.ReactNode;
    /** Nested items, shown indented under this item when expanded. The collapsed rail shows top-level items only and marks the parent of an active nested item. */
    children?: SidebarItem[];
}

export interface SidebarSection {
    id: string;
    /** Small heading over the section when expanded. Collapsed sections are split by a line instead. */
    title?: string;
    items: SidebarItem[];
}

export interface SidebarProps {
    sections: SidebarSection[];
    /** Id of the item to mark as current. */
    activeId?: string | null;
    onSelect: (id: string) => void;
    collapsed: boolean;
    /** Called by the collapse button. Leave it out to hide that button. */
    onCollapsedChange?: (collapsed: boolean) => void;
    /** Content at the top, such as a logo or title. The caller knows `collapsed` and can pass a smaller header for it. */
    header?: React.ReactNode;
    /** Content at the bottom, such as a settings or profile button. */
    footer?: React.ReactNode;
    /** Edge of the window the sidebar sits on. Sets the border side, the active mark side and the toggle icon direction. Default: left. */
    side?: 'left' | 'right';
    /** Accessible name of the navigation landmark. Default: "Sidebar". */
    'aria-label'?: string;
    /** Label of the collapse button when expanded. Default: "Close Sidebar". */
    collapseLabel?: string;
    /** Label of the collapse button when collapsed. Default: "Open Sidebar". */
    expandLabel?: string;
    className?: string;
}

const NAV_KEYS = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End']);

/** True when the item or one of its nested items has this id (the collapsed rail marks the top-level parent). */
function containsId(item: SidebarItem, id: string | null): boolean {
    if (id === null) return false;
    return item.id === id || (item.children ?? []).some((child) => containsId(child, id));
}

function badgeText(badge: React.ReactNode): string | null {
    return typeof badge === 'string' || typeof badge === 'number' ? String(badge) : null;
}

export function Sidebar({
    sections,
    activeId = null,
    onSelect,
    collapsed,
    onCollapsedChange,
    header,
    footer,
    side = 'left',
    'aria-label': ariaLabel = 'Sidebar',
    collapseLabel = 'Close Sidebar',
    expandLabel = 'Open Sidebar',
    className = ''
}: SidebarProps) {
    const navRef = useRef<HTMLElement>(null);

    const onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
        if (!NAV_KEYS.has(event.key)) return;
        const target = event.target as HTMLElement;
        if (!target.matches('[data-sidebar-item]')) return;
        const items = Array.from(navRef.current?.querySelectorAll<HTMLButtonElement>('[data-sidebar-item]') ?? []);
        const index = items.indexOf(target as HTMLButtonElement);
        if (index < 0 || items.length === 0) return;
        event.preventDefault();
        const next =
            event.key === 'Home' ? 0
            : event.key === 'End' ? items.length - 1
            : event.key === 'ArrowDown' ? Math.min(items.length - 1, index + 1)
            : Math.max(0, index - 1);
        items[next].focus();
    };

    const toggle = onCollapsedChange && (
        <IconButton
            size={collapsed ? 'md' : 'sm'}
            aria-label={collapsed ? expandLabel : collapseLabel}
            aria-expanded={!collapsed}
            onClick={() => onCollapsedChange(!collapsed)}
            className="ui-sidebar-toggle"
        >
            <Icon icon={collapsed ? PanelLeftOpen : PanelLeftClose} size={collapsed ? 'lg' : 'md'} />
        </IconButton>
    );

    const renderRailItem = (item: SidebarItem) => {
        const active = containsId(item, activeId);
        const count = badgeText(item.badge);
        return (
            <li key={item.id} className="ui-sidebar-rail-li">
                {/* Tooltip places a "right" tooltip on the left side by itself when there is no room on the right. */}
                <Tooltip title={item.label} position="right">
                    <button
                        type="button"
                        data-sidebar-item=""
                        aria-label={count ? `${item.label} (${count})` : item.label}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => onSelect(item.id)}
                        className={`ui-sidebar-rail-item ${active ? 'ui-sidebar-active' : ''}`}
                    >
                        {active && <span aria-hidden="true" className="ui-sidebar-mark" />}
                        {item.icon
                            ? <Icon icon={item.icon} size="lg" />
                            : <span aria-hidden="true" className="ui-sidebar-letter">{item.label.charAt(0)}</span>}
                        {item.badge != null && item.badge !== false && (
                            <span aria-hidden="true" className="ui-sidebar-rail-badge">{item.badge}</span>
                        )}
                    </button>
                </Tooltip>
            </li>
        );
    };

    const renderRow = (item: SidebarItem, depth: number): React.ReactNode => {
        const active = item.id === activeId;
        return (
            <li key={item.id}>
                <button
                    type="button"
                    data-sidebar-item=""
                    aria-current={active ? 'page' : undefined}
                    onClick={() => onSelect(item.id)}
                    className={`ui-sidebar-row ${active ? 'ui-sidebar-active' : ''}`}
                >
                    {item.icon && <Icon icon={item.icon} size="md" />}
                    <span className="ui-sidebar-label">{item.label}</span>
                    {item.badge != null && item.badge !== false && <span className="ui-sidebar-badge">{item.badge}</span>}
                </button>
                {item.children && item.children.length > 0 && (
                    <ul className="ui-sidebar-children" data-depth={depth + 1}>
                        {item.children.map((child) => renderRow(child, depth + 1))}
                    </ul>
                )}
            </li>
        );
    };

    return (
        <nav
            ref={navRef}
            aria-label={ariaLabel}
            onKeyDown={onKeyDown}
            data-side={side}
            data-collapsed={collapsed ? 'true' : 'false'}
            className={`ui-sidebar ${collapsed ? 'ui-sidebar-collapsed' : ''} ${className}`}
        >
            {(header || toggle) && (
                <div className="ui-sidebar-header">
                    {header && <div className="ui-sidebar-header-slot">{header}</div>}
                    {toggle}
                </div>
            )}

            <div className="ui-sidebar-body">
                {sections.map((section, index) => (
                    <div key={section.id} className="ui-sidebar-section">
                        {collapsed
                            ? index > 0 && <div aria-hidden="true" className="ui-sidebar-divider" />
                            : section.title && <div className="ui-sidebar-section-title">{section.title}</div>}
                        <ul aria-label={section.title || undefined} className="ui-sidebar-list">
                            {collapsed ? section.items.map(renderRailItem) : section.items.map((item) => renderRow(item, 0))}
                        </ul>
                    </div>
                ))}
            </div>

            {footer && (
                <div className="ui-sidebar-footer">
                    {collapsed && <div aria-hidden="true" className="ui-sidebar-divider" />}
                    {footer}
                </div>
            )}
        </nav>
    );
}
