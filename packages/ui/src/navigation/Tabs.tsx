import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Dropdown } from '../select/Dropdown';

/**
 * The one tab component of the App, the SDK showcase and extensions (owner, 2026-12-13). Every row of tabs,
 * every one-of-many switch (the old SegmentedControl) and every vertical section list uses it; only the
 * `variant` changes the look. The look is the `ui-tabs` rules in packages/ui/src/theme/tokens.css, and the
 * rules behind it are FOUNDATION.md section 11.
 *
 * - `underline`: a line under the row, the selected tab has an accent bar. Page and dialog sections.
 * - `pill`: items with no track, the selected one is a raised --bg-tertiary chip. Filters, example pickers.
 * - `segment`: a --bg-tertiary track with the selected item lifted to the page colour. A short one-of-many choice.
 * - `sidebar`: a vertical list, the selected row has the selected fill. Settings and other section lists.
 * - `attached`: tabs that join the panel under them, like the editor's open files. Items may be closable.
 * - `track`: a bordered track; the selected item is a solid chip in the text colour with page-colour text.
 *   View switches (Preview / Code), Install / Import and example pickers in the showcase.
 *
 * Overflow (every variant but sidebar, on by default): tabs that do not fit the width move into a "More" item
 * at the end. Hover, click, Enter, Space or Arrow Down on More opens the SDK Dropdown panel with the hidden
 * tabs; picking one selects it. The selected tab always stays in the row. `overflow={false}` turns it off
 * (the row then scrolls sideways as before).
 *
 * It is an ARIA tablist: only the selected tab is in the Tab order, Arrow keys move and select (Up and Down
 * in the sidebar variant; with activation="manual" they only move focus), Home and End go to the first and
 * last enabled tab. Disabled tabs are skipped.
 * When items carry a `panel`, the selected one is drawn under the row as its tabpanel.
 */

export type TabsVariant = 'underline' | 'pill' | 'segment' | 'sidebar' | 'attached' | 'track';
export type TabsSize = 'xs' | 'sm' | 'md' | 'lg';

export interface TabItem<T extends string = string> {
    id: T;
    label: React.ReactNode;
    /** An icon component (drawn at --icon-sm) or an element. */
    icon?: React.ComponentType<{ className?: string; size?: number }> | React.ReactElement;
    /** A count or short text after the label. */
    badge?: React.ReactNode;
    disabled?: boolean;
    /** Native tooltip on the tab. */
    title?: string;
    /** Content shown under the row while this tab is selected. */
    panel?: React.ReactNode;
    /** Shows a close button after the label (attached variant: open files). */
    onClose?: () => void;
    /** Accessible name of the close button. Default: "Close <id>". */
    closeLabel?: string;
    onContextMenu?: (event: React.MouseEvent) => void;
}

export interface TabsProps<T extends string = string> {
    /** Tabs as objects, or plain ids used as their own label. */
    items: readonly (TabItem<T> | T)[];
    value: T;
    /** Called with the chosen tab, also on a click on the selected one (a filter row can clear itself). */
    onChange: (value: T) => void;
    variant?: TabsVariant;
    size?: TabsSize;
    /** The row takes the full width and the tabs share it equally (not for the sidebar variant). */
    fullWidth?: boolean;
    /** auto (default): Arrow keys move and select. manual: Arrow keys only move focus; Enter or Space selects
     *  (for tabs whose change does more than switch a panel, such as closing a flyout). */
    activation?: 'auto' | 'manual';
    'aria-label'?: string;
    'aria-labelledby'?: string;
    /** Base for the tab and panel ids; generated when left out. */
    id?: string;
    /** Classes on the tablist. */
    className?: string;
    /** Classes on the tabpanel (only when items carry a panel). */
    panelClassName?: string;
    /** Tabs that do not fit move into a "More" menu at the end. Default true; ignored by the sidebar variant and fullWidth rows (their tabs share the width). */
    overflow?: boolean;
    /** Label of the More item. Default "More". */
    moreLabel?: string;
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function TabIcon({ icon }: { icon: NonNullable<TabItem['icon']> }) {
    if (React.isValidElement(icon)) return <span className="ui-tabs-icon" aria-hidden="true">{icon}</span>;
    const Icon = icon as React.ComponentType<{ className?: string; size?: number }>;
    return <span className="ui-tabs-icon" aria-hidden="true"><Icon /></span>;
}

/**
 * Decides which tabs move into More. Every tab stays mounted: a hidden one is taken out of the flow
 * (`data-overflow`, CSS position absolute and visibility hidden) so its width can still be measured. The room is
 * the width the row may take in its parent: the parent's content width, less the other items of a flex row
 * that does not wrap. Recomputed by a ResizeObserver on the row, its parent and the parent's other children.
 */
function useOverflow(on: boolean, key: string, selected: number) {
    const listRef = useRef<HTMLDivElement>(null);
    const moreRef = useRef<HTMLButtonElement>(null);
    const [hidden, setHidden] = useState<Set<number>>(() => new Set());

    const measure = useCallback(() => {
        const row = listRef.current;
        if (!on || !row) return;
        const tabs = Array.from(row.children).filter(node => node.classList.contains('ui-tabs-item') && !node.hasAttribute('data-more')) as HTMLElement[];
        const parent = row.parentElement;
        const rowStyle = getComputedStyle(row);
        const gap = parseFloat(rowStyle.columnGap) || 0;
        const chrome = (parseFloat(rowStyle.paddingLeft) || 0) + (parseFloat(rowStyle.paddingRight) || 0)
            + (parseFloat(rowStyle.borderLeftWidth) || 0) + (parseFloat(rowStyle.borderRightWidth) || 0);
        let room = row.clientWidth + (parseFloat(rowStyle.borderLeftWidth) || 0) + (parseFloat(rowStyle.borderRightWidth) || 0);
        if (parent) {
            const ps = getComputedStyle(parent);
            room = parent.clientWidth - (parseFloat(ps.paddingLeft) || 0) - (parseFloat(ps.paddingRight) || 0);
            const flexRow = ps.display.includes('flex') && !ps.flexDirection.startsWith('column') && ps.flexWrap === 'nowrap';
            if (flexRow) {
                const others = Array.from(parent.children).filter(node => node !== row && getComputedStyle(node).position !== 'absolute' && getComputedStyle(node).display !== 'none') as HTMLElement[];
                const pgap = parseFloat(ps.columnGap) || 0;
                for (const other of others) room -= other.getBoundingClientRect().width + pgap;
            }
            const max = rowStyle.maxWidth.endsWith('px') ? parseFloat(rowStyle.maxWidth) : Infinity;
            room = Math.min(room, max);
        }
        room -= chrome;
        const widths = tabs.map(tab => tab.getBoundingClientRect().width);
        const total = widths.reduce((sum, w) => sum + w, 0) + gap * Math.max(0, widths.length - 1);
        const next = new Set<number>();
        if (total > room + 0.5) {
            let budget = room - (moreRef.current?.getBoundingClientRect().width ?? 0) - gap;
            const keep = new Set<number>();
            if (selected >= 0 && selected < widths.length) { keep.add(selected); budget -= widths[selected]; }
            for (let i = 0; i < widths.length; i++) {
                if (keep.has(i)) continue;
                const cost = widths[i] + gap;
                if (cost <= budget) { keep.add(i); budget -= cost; } else break;
            }
            widths.forEach((_, i) => { if (!keep.has(i)) next.add(i); });
        }
        setHidden(old => old.size === next.size && [...next].every(i => old.has(i)) ? old : next);
    }, [on, selected]);

    useLayoutEffect(() => { measure(); }, [measure, key]);
    useEffect(() => {
        const row = listRef.current;
        if (!on || !row || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(() => measure());
        observer.observe(row);
        const parent = row.parentElement;
        if (parent) { observer.observe(parent); Array.from(parent.children).forEach(node => node !== row && observer.observe(node)); }
        Array.from(row.children).forEach(node => observer.observe(node));
        window.addEventListener('resize', measure);
        return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
    }, [on, measure, key]);

    return { listRef, moreRef, hidden: on ? hidden : new Set<number>() };
}

export function Tabs<T extends string = string>({
    items,
    value,
    onChange,
    variant = 'underline',
    size = 'md',
    fullWidth = false,
    activation = 'auto',
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    id: explicitId,
    className = '',
    panelClassName = '',
    overflow = true,
    moreLabel = 'More',
}: TabsProps<T>) {
    const autoId = useId();
    const base = explicitId || autoId;
    const refs = useRef<Array<HTMLButtonElement | null>>([]);
    const vertical = variant === 'sidebar';

    const list: TabItem<T>[] = items.map(item => (typeof item === 'string' ? { id: item as T, label: item } : item));
    const enabled = list.map(item => !item.disabled);
    const selectedIndex = list.findIndex(item => same(item.id, value));
    // The Tab stop is the selected tab, or the first enabled one when nothing valid is selected.
    const tabStop = selectedIndex >= 0 && enabled[selectedIndex] ? selectedIndex : enabled.indexOf(true);
    const hasPanels = list.some(item => item.panel !== undefined);
    const managed = overflow && !vertical && !fullWidth;
    const { listRef, moreRef, hidden } = useOverflow(managed, list.map(item => item.id).join('\u0000'), selectedIndex);
    const isHidden = (i: number) => managed && hidden.has(i);
    const [moreOpen, setMoreOpen] = useState(false);
    const leaveTimer = useRef<number | undefined>(undefined);
    const tabId = (i: number) => `${base}-tab-${i}`;
    const panelId = (i: number) => `${base}-panel-${i}`;

    const move = (from: number, step: 1 | -1 | 'first' | 'last') => {
        const n = list.length;
        let i = step === 'first' ? -1 : step === 'last' ? n : from;
        const dir = step === 'last' || step === -1 ? -1 : 1;
        for (let k = 0; k < n; k++) {
            // Arrow Right past the last shown tab reaches More while tabs are hidden.
            if (step === 1 && i + 1 >= n && i >= 0 && managed && hidden.size > 0) { moreRef.current?.focus(); return; }
            i = (i + dir + n) % n;
            if (enabled[i] && !isHidden(i)) {
                refs.current[i]?.focus();
                if (activation === 'auto' && !same(list[i].id, value)) onChange(list[i].id);
                return;
            }
        }
    };

    // More opens on hover too. It closes a moment after the pointer has left both More and its panel.
    const stopLeave = () => { window.clearTimeout(leaveTimer.current); leaveTimer.current = undefined; };
    const startLeave = useCallback(() => {
        if (leaveTimer.current !== undefined) return;
        leaveTimer.current = window.setTimeout(() => { leaveTimer.current = undefined; setMoreOpen(false); }, 250);
    }, []);
    useEffect(() => {
        if (!moreOpen) return;
        const onOver = (event: MouseEvent) => {
            const target = event.target as Element | null;
            if (moreRef.current?.contains(target) || target?.closest?.('.ui-tabs-more-panel')) stopLeave();
            else startLeave();
        };
        document.addEventListener('mouseover', onOver);
        return () => { document.removeEventListener('mouseover', onOver); stopLeave(); };
    }, [moreOpen, startLeave, moreRef]);

    const onKeyDown = (event: React.KeyboardEvent, index: number) => {
        const keys: Record<string, 1 | -1 | 'first' | 'last'> = vertical
            ? { ArrowDown: 1, ArrowUp: -1, Home: 'first', End: 'last' }
            : { ArrowRight: 1, ArrowLeft: -1, Home: 'first', End: 'last' };
        const step = keys[event.key];
        if (step === undefined) return;
        event.preventDefault();
        move(index, step);
    };

    // A wheel over a row that overflows scrolls it sideways; a row that fits leaves the wheel to the page.
    const onWheel = (event: React.WheelEvent<HTMLDivElement>) => {
        const row = event.currentTarget;
        if (vertical || row.scrollWidth <= row.clientWidth) return;
        row.scrollLeft += Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
    };

    const dragRef = useRef<{ startX: number; scrollLeft: number; moved: boolean } | null>(null);
    const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
        if (managed || vertical || event.button !== 0) return;
        const row = event.currentTarget;
        if (row.scrollWidth <= row.clientWidth) return;
        dragRef.current = { startX: event.clientX, scrollLeft: row.scrollLeft, moved: false };
    };
    const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
        const drag = dragRef.current;
        if (!drag) return;
        const delta = event.clientX - drag.startX;
        if (Math.abs(delta) > 4) drag.moved = true;
        if (drag.moved) event.currentTarget.scrollLeft = drag.scrollLeft - delta;
    };
    const clearDrag = () => {
        if (!dragRef.current) return;
        const moved = dragRef.current.moved;
        if (moved) {
            window.setTimeout(() => { dragRef.current = null; }, 0);
        } else {
            dragRef.current = null;
        }
    };
    const onClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
        if (dragRef.current?.moved) {
            event.preventDefault();
            event.stopPropagation();
            dragRef.current = null;
        }
    };

    const tablist = (
        <div
            role="tablist"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-orientation={vertical ? 'vertical' : 'horizontal'}
            onWheel={onWheel}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={clearDrag}
            onPointerCancel={clearDrag}
            onClickCapture={onClickCapture}
            ref={listRef}
            data-overflow-managed={managed ? '' : undefined}
            className={`ui-tabs ui-tabs-${variant} ui-tabs-${size}${fullWidth && !vertical ? ' ui-tabs-full' : ''} ${className}`}
        >
            {list.map((item, i) => {
                const selected = i === selectedIndex;
                const content = (
                    <>
                        {item.icon && <TabIcon icon={item.icon} />}
                        <span className="ui-tabs-label">{item.label}</span>
                        {item.badge !== undefined && item.badge !== null && <span className="ui-tabs-badge">{item.badge}</span>}
                    </>
                );
                const tab = (closable: boolean) => (
                    <button
                        key={closable ? 'tab' : item.id}
                        ref={el => { refs.current[i] = el; }}
                        type="button"
                        role="tab"
                        id={tabId(i)}
                        aria-selected={selected}
                        aria-controls={hasPanels && selected ? panelId(i) : undefined}
                        disabled={item.disabled}
                        tabIndex={i === tabStop ? 0 : -1}
                        title={item.title}
                        onClick={() => onChange(item.id)}
                        onKeyDown={event => onKeyDown(event, i)}
                        onContextMenu={closable ? undefined : item.onContextMenu}
                        data-selected={!closable && selected ? '' : undefined}
                        data-disabled={!closable && item.disabled ? '' : undefined}
                        data-overflow={!closable && isHidden(i) ? '' : undefined}
                        aria-hidden={!closable && isHidden(i) ? true : undefined}
                        className={closable ? 'ui-tabs-trigger' : 'ui-tabs-item'}
                    >
                        {content}
                    </button>
                );
                if (!item.onClose) return tab(false);
                return (
                    <div
                        key={item.id}
                        className="ui-tabs-item"
                        data-closable=""
                        data-selected={selected ? '' : undefined}
                        data-overflow={isHidden(i) ? '' : undefined}
                        aria-hidden={isHidden(i) ? true : undefined}
                        data-disabled={item.disabled ? '' : undefined}
                        onContextMenu={item.onContextMenu}
                    >
                        {tab(true)}
                        <button
                            type="button"
                            tabIndex={-1}
                            className="ui-tabs-close"
                            aria-label={item.closeLabel ?? `Close ${item.id}`}
                            title={item.closeLabel ?? `Close ${item.id}`}
                            onClick={event => { event.stopPropagation(); item.onClose?.(); }}
                        >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                                <path d="M18 6 6 18M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                );
            })}
            {managed && (
                <Dropdown
                    select="none"
                    searchable={false}
                    side="bottom"
                    align="end"
                    open={moreOpen && hidden.size > 0}
                    onOpenChange={setMoreOpen}
                    panelClassName="ui-tabs-more-panel"
                    options={list.flatMap((item, i) => hidden.has(i) ? [{
                        value: String(i),
                        label: typeof item.label === 'string' || typeof item.label === 'number' ? String(item.label) : item.id,
                        disabled: item.disabled,
                        onSelect: () => onChange(item.id),
                    }] : [])}
                    trigger={
                        <button
                            ref={moreRef}
                            type="button"
                            tabIndex={-1}
                            data-more=""
                            data-overflow={hidden.size === 0 ? '' : undefined}
                            aria-hidden={hidden.size === 0 ? true : undefined}
                            className="ui-tabs-item ui-tabs-more"
                            onMouseEnter={() => { stopLeave(); if (hidden.size) setMoreOpen(true); }}
                            onKeyDown={event => {
                                if (event.key === 'ArrowLeft') { event.preventDefault(); move(list.length, -1); }
                                if (event.key === 'ArrowRight') { event.preventDefault(); move(-1, 1); }
                                if (event.key === 'End') { event.preventDefault(); move(0, 'last'); }
                                if (event.key === 'Home') { event.preventDefault(); move(0, 'first'); }
                            }}
                        >
                            <span className="ui-tabs-label">{moreLabel}</span>
                            <svg className="ui-tabs-more-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="m6 9 6 6 6-6" />
                            </svg>
                        </button>
                    }
                />
            )}
        </div>
    );

    if (!hasPanels) return tablist;
    const panel = selectedIndex >= 0 ? list[selectedIndex].panel : undefined;
    return (
        <>
            {tablist}
            {panel !== undefined && (
                <div role="tabpanel" id={panelId(selectedIndex)} aria-labelledby={tabId(selectedIndex)} tabIndex={0} className={`ui-tabs-panel ${panelClassName}`}>
                    {panel}
                </div>
            )}
        </>
    );
}

export default Tabs;
