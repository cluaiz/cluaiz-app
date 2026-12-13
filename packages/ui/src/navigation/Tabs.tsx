import React, { useId, useRef } from 'react';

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
 *
 * It is an ARIA tablist: only the selected tab is in the Tab order, Arrow keys move and select (Up and Down
 * in the sidebar variant; with activation="manual" they only move focus), Home and End go to the first and
 * last enabled tab. Disabled tabs are skipped.
 * When items carry a `panel`, the selected one is drawn under the row as its tabpanel.
 */

export type TabsVariant = 'underline' | 'pill' | 'segment' | 'sidebar' | 'attached';
export type TabsSize = 'sm' | 'md' | 'lg';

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
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function TabIcon({ icon }: { icon: NonNullable<TabItem['icon']> }) {
    if (React.isValidElement(icon)) return <span className="ui-tabs-icon" aria-hidden="true">{icon}</span>;
    const Icon = icon as React.ComponentType<{ className?: string; size?: number }>;
    return <span className="ui-tabs-icon" aria-hidden="true"><Icon /></span>;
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
    const tabId = (i: number) => `${base}-tab-${i}`;
    const panelId = (i: number) => `${base}-panel-${i}`;

    const move = (from: number, step: 1 | -1 | 'first' | 'last') => {
        const n = list.length;
        let i = step === 'first' ? -1 : step === 'last' ? n : from;
        const dir = step === 'last' || step === -1 ? -1 : 1;
        for (let k = 0; k < n; k++) {
            i = (i + dir + n) % n;
            if (enabled[i]) {
                refs.current[i]?.focus();
                if (activation === 'auto' && !same(list[i].id, value)) onChange(list[i].id);
                return;
            }
        }
    };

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

    const tablist = (
        <div
            role="tablist"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-orientation={vertical ? 'vertical' : 'horizontal'}
            onWheel={onWheel}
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
