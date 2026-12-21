import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Icon, type IconGlyph } from '../icon/Icon';
import { PanelLeftClose, PanelLeftOpen } from '../icon/lucide';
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
 * Resizable by default, like the App's own sidebar (src/components/layout/ResizableSidebar.tsx): an 8px drag
 * zone sits centred on the sidebar's border and shows a --divider-line-w accent line on hover and while
 * dragging; the width stays between `minWidth` (260px, the App's minimum) and `maxWidth` (30% of the window,
 * the App's maximum). The handle is a keyboard `separator` too: Arrow Left / Right move it by 16px, Home and
 * End go to the minimum and maximum, a double click goes back to `defaultWidth`. The width is controlled
 * (`width` + `onWidthChange`) or kept inside and saved to localStorage under `storageKey`.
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
    /** A control at the end of the heading, such as an add button. Shown only when expanded with a title. */
    action?: React.ReactNode;
    items: SidebarItem[];
}

/** Arrow Up and Down move focus between the `[data-sidebar-item]` buttons inside `root`; Home and End go to the ends. */
export function moveSidebarFocus(event: React.KeyboardEvent<HTMLElement>, root: HTMLElement | null) {
    if (!NAV_KEYS.has(event.key)) return;
    const target = event.target as HTMLElement;
    if (!target.matches('[data-sidebar-item]')) return;
    const items = Array.from(root?.querySelectorAll<HTMLButtonElement>('[data-sidebar-item]') ?? []);
    const index = items.indexOf(target as HTMLButtonElement);
    if (index < 0) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
        : event.key === 'ArrowDown' ? Math.min(items.length - 1, index + 1) : Math.max(0, index - 1);
    items[next].focus();
}

/** The expanded sections: heading (with its action) and one row per item, nested items indented. */
export function SidebarSectionList({ sections, activeId = null, onSelect }: Pick<SidebarProps, 'sections' | 'activeId' | 'onSelect'>) {
    const renderRow = (item: SidebarItem, depth: number): React.ReactNode => (
        <li key={item.id}>
            <button type="button" data-sidebar-item="" aria-current={item.id === activeId ? 'page' : undefined}
                onClick={() => onSelect(item.id)} className={`ui-sidebar-row ${item.id === activeId ? 'ui-sidebar-active' : ''}`}>
                {item.icon && <Icon icon={item.icon} size="md" />}
                <span className="ui-sidebar-label">{item.label}</span>
                {item.badge != null && item.badge !== false && <span className="ui-sidebar-badge">{item.badge}</span>}
            </button>
            {item.children && item.children.length > 0 && (
                <ul className="ui-sidebar-children" data-depth={depth + 1}>{item.children.map((child) => renderRow(child, depth + 1))}</ul>
            )}
        </li>
    );
    return <>{sections.map((section) => (
        <div key={section.id} className="ui-sidebar-section">
            {section.title && <div className="ui-sidebar-section-head">
                <div className="ui-sidebar-section-title">{section.title}</div>
                {section.action && <div className="ui-sidebar-section-action">{section.action}</div>}
            </div>}
            <ul aria-label={section.title || undefined} className="ui-sidebar-list">{section.items.map((item) => renderRow(item, 0))}</ul>
        </div>
    ))}</>;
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
    /** Drag handle on the inner edge. Default: true. */
    resizable?: boolean;
    /** Controlled width in px (expanded). Leave it out to let the sidebar keep its own width. */
    width?: number;
    /** Starting width in px when uncontrolled, and the width a double click on the handle returns to. Default: 352 (--sidebar-w). */
    defaultWidth?: number;
    /** Narrowest width in px. Default: 260. */
    minWidth?: number;
    /** Widest width: px, or a fraction of the window (0.3 = 30%). Default: 0.3, never under minWidth. */
    maxWidth?: number;
    /** Called while dragging and on keyboard moves with the new width. */
    onWidthChange?: (width: number) => void;
    /** localStorage key; when set, an uncontrolled width is saved there and read back on the next mount. */
    storageKey?: string;
    /** Accessible name of the resize handle. Default: "Resize sidebar". */
    resizeLabel?: string;
}

export const SIDEBAR_DEFAULT_WIDTH = 352;
export const SIDEBAR_MIN_WIDTH = 260;
const KEY_STEP = 16;

function readStored(key: string | undefined): number | null {
    if (!key || typeof window === 'undefined') return null;
    try {
        const value = Number(window.localStorage.getItem(key));
        return Number.isFinite(value) && value > 0 ? value : null;
    } catch { return null; }
}

function maxPx(maxWidth: number, minWidth: number): number {
    const raw = maxWidth <= 1 ? (typeof window === 'undefined' ? 1200 : window.innerWidth) * maxWidth : maxWidth;
    return Math.max(raw, minWidth);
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
    className = '',
    resizable = true,
    width: controlledWidth,
    defaultWidth = SIDEBAR_DEFAULT_WIDTH,
    minWidth = SIDEBAR_MIN_WIDTH,
    maxWidth = 0.3,
    onWidthChange,
    storageKey,
    resizeLabel = 'Resize sidebar'
}: SidebarProps) {
    const navRef = useRef<HTMLElement>(null);
    const [ownWidth, setOwnWidth] = useState(() => readStored(storageKey) ?? defaultWidth);
    const [resizing, setResizing] = useState(false);
    const clamp = useCallback((value: number) => Math.round(Math.min(maxPx(maxWidth, minWidth), Math.max(minWidth, value))), [maxWidth, minWidth]);
    const width = clamp(controlledWidth ?? ownWidth);

    const setWidth = useCallback((next: number) => {
        const value = clamp(next);
        if (controlledWidth === undefined) setOwnWidth(value);
        onWidthChange?.(value);
    }, [clamp, controlledWidth, onWidthChange]);

    useEffect(() => {
        if (!storageKey || controlledWidth !== undefined) return;
        try { window.localStorage.setItem(storageKey, String(ownWidth)); } catch { /* storage full or blocked: keep the width in memory */ }
    }, [storageKey, ownWidth, controlledWidth]);

    const startDrag = (event: React.PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) return;
        event.preventDefault();
        const handle = event.currentTarget;
        handle.setPointerCapture(event.pointerId);
        const edge = navRef.current?.getBoundingClientRect();
        if (!edge) return;
        setResizing(true);
        const { cursor, userSelect } = document.body.style;
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
        const move = (e: PointerEvent) => setWidth(side === 'left' ? e.clientX - edge.left : edge.right - e.clientX);
        const stop = () => {
            setResizing(false);
            document.body.style.cursor = cursor;
            document.body.style.userSelect = userSelect;
            handle.removeEventListener('pointermove', move);
            handle.removeEventListener('pointerup', stop);
            handle.removeEventListener('pointercancel', stop);
        };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', stop);
        handle.addEventListener('pointercancel', stop);
    };

    const onHandleKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
        const grow = side === 'left' ? 'ArrowRight' : 'ArrowLeft';
        const shrink = side === 'left' ? 'ArrowLeft' : 'ArrowRight';
        const next = event.key === grow ? width + KEY_STEP : event.key === shrink ? width - KEY_STEP
            : event.key === 'Home' ? minWidth : event.key === 'End' ? maxPx(maxWidth, minWidth) : null;
        if (next === null) return;
        event.preventDefault();
        setWidth(next);
    };

    const onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => moveSidebarFocus(event, navRef.current);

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

    return (
        <nav
            ref={navRef}
            aria-label={ariaLabel}
            onKeyDown={onKeyDown}
            data-side={side}
            data-collapsed={collapsed ? 'true' : 'false'}
            data-resizing={resizing || undefined}
            className={`ui-sidebar ${collapsed ? 'ui-sidebar-collapsed' : ''} ${className}`}
            style={collapsed ? undefined : { width }}
        >
            {(header || toggle) && (
                <div className="ui-sidebar-header">
                    {header && <div className="ui-sidebar-header-slot">{header}</div>}
                    {toggle}
                </div>
            )}

            <div className="ui-sidebar-body">
                {collapsed ? sections.map((section, index) => (
                    <div key={section.id} className="ui-sidebar-section">
                        {index > 0 && <div aria-hidden="true" className="ui-sidebar-divider" />}
                        <ul aria-label={section.title || undefined} className="ui-sidebar-list">{section.items.map(renderRailItem)}</ul>
                    </div>
                )) : <SidebarSectionList sections={sections} activeId={activeId} onSelect={onSelect} />}
            </div>

            {footer && (
                <div className="ui-sidebar-footer">
                    {collapsed && <div aria-hidden="true" className="ui-sidebar-divider" />}
                    {footer}
                </div>
            )}

            {resizable && !collapsed && (
                <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={resizeLabel}
                    aria-valuenow={width}
                    aria-valuemin={minWidth}
                    aria-valuemax={Math.round(maxPx(maxWidth, minWidth))}
                    tabIndex={0}
                    title="Drag to resize sidebar"
                    className="ui-sidebar-resize"
                    onPointerDown={startDrag}
                    onKeyDown={onHandleKey}
                    onDoubleClick={() => setWidth(defaultWidth)}
                >
                    <span aria-hidden="true" className="ui-sidebar-resize-line" />
                </div>
            )}
        </nav>
    );
}
