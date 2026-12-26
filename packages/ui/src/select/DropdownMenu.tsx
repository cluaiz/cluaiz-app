import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { Icons as AnimatedIcons, useIconHover } from '../icon/animated';
import { motionDuration, motionEase } from '../motion';
import { placePanel, type DropdownAlign, type DropdownSide } from './dropdownPlace';
// The check of a selected row is the static Lucide check: the animated one replayed every time the pointer
// crossed the row (owner, 2026-12-14). A check marks a state; it is not an action.
import { Check } from 'lucide-react';
const { ChevronRight } = AnimatedIcons;

/** An icon element (`<Star size={14} />`) or an icon component (`Star`), drawn at --icon-sm. */
export type DropdownIcon = React.ReactNode | React.ComponentType<{ size?: number; className?: string }>;

/** One row of a Dropdown. */
export interface DropdownOption {
    value: string;
    label: string;
    description?: string;
    icon?: DropdownIcon;
    /** Text at the right of the row: a shortcut, a count, the value chosen in a submenu. */
    hint?: React.ReactNode;
    /** Red text, for remove and delete. */
    danger?: boolean;
    /** Shown but not selectable. */
    disabled?: boolean;
    /** Check mark and selected look, set by the caller. Without it the Dropdown's own value decides. */
    selected?: boolean;
    /** Draws the label in this font (font pickers). */
    fontFamily?: string;
    /** The menu stays open after this row is picked. */
    keepOpen?: boolean;
    /** Called when the row is picked, before the Dropdown's own onChange. */
    onSelect?: () => void;
    /** A submenu: hovering the row, a click or the right arrow key opens these rows beside it. */
    items?: DropdownEntry[];
    title?: string;
}

export interface DropdownSection { type: 'section'; label: React.ReactNode; hint?: React.ReactNode }
export interface DropdownSeparator { type: 'separator' }
/** A row, a section heading, a separator line, or a plain string (value and label the same). */
export type DropdownEntry = string | DropdownOption | DropdownSection | DropdownSeparator;

export type DropdownSelect = 'none' | 'single' | 'multiple';

/** Marks every Dropdown panel, so a dialog or popover around it treats a click in the panel as inside itself. */
export const FLOATING_MENU_ATTR = 'data-floating-menu';

interface DropdownContextValue {
    /** Closes the whole Dropdown, submenus too. */
    close: () => void;
    select: DropdownSelect;
    isSelected: (option: DropdownOption) => boolean;
    pick: (option: DropdownOption) => void;
    previewFont: boolean;
    /** Shared by every panel of one Dropdown, so a click in a submenu is not a click outside. */
    rootId: string;
}

export const DropdownContext = createContext<DropdownContextValue | null>(null);

export function isOption(entry: DropdownEntry): entry is DropdownOption | string {
    return typeof entry === 'string' || !('type' in entry);
}

export function toOption(entry: DropdownOption | string): DropdownOption {
    return typeof entry === 'string' ? { value: entry, label: entry } : entry;
}

/** Draws an icon element as it is and an icon component at --icon-sm (14px). */
export function renderIcon(icon: DropdownIcon, className = ''): React.ReactNode {
    if (icon == null || icon === false) return null;
    if (React.isValidElement(icon)) return icon;
    if (typeof icon === 'function' || (typeof icon === 'object' && '$$typeof' in (icon as object))) {
        return React.createElement(icon as React.ComponentType<{ size?: number; className?: string }>, { size: 14, className });
    }
    return icon as React.ReactNode;
}

export interface DropdownItemProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
    children: React.ReactNode;
    icon?: DropdownIcon;
    description?: React.ReactNode;
    hint?: React.ReactNode;
    danger?: boolean;
    /** Check mark and the selected look. */
    selected?: boolean;
    /** The Dropdown stays open after a click (filters that toggle). */
    keepOpen?: boolean;
    /** Right side: a check (default when selected) or a submenu arrow. */
    end?: 'check' | 'submenu';
    labelStyle?: React.CSSProperties;
}

/**
 * One row of a Dropdown: --control-h-sm tall, --radius-md corners, hover --state-hover, selected
 * --state-selected with a check mark. The data rows of
 * `options` use it; custom content (`children`) can use it too, so every menu row looks the same.
 */
export const DropdownItem = React.forwardRef<HTMLButtonElement, DropdownItemProps>(function DropdownItem(
    { children, icon, description, hint, danger, selected, keepOpen, end, labelStyle, className = '', onClick, role, disabled, ...props },
    ref,
) {
    const context = useContext(DropdownContext);
    const { ref: iconRef, triggerProps } = useIconHover();
    // Only an animated icon can play on hover; the hook throws at every hover when it holds anything else, such as an SVG
    const holdIcon = useCallback((held: any) => { iconRef.current = typeof held?.startAnimation === 'function' ? held : null; }, [iconRef]);
    const drawn = renderIcon(icon);
    const iconNode = React.isValidElement(drawn) ? React.cloneElement(drawn as React.ReactElement<any>, { ref: holdIcon }) : drawn;
    const itemRole = role ?? (selected !== undefined ? 'menuitemcheckbox' : 'menuitem');
    const roleProps = itemRole === 'option' ? { 'aria-selected': Boolean(selected) }
        : itemRole === 'menuitemcheckbox' || itemRole === 'menuitemradio' ? { 'aria-checked': Boolean(selected) } : {};
    return (
        <button
            ref={ref}
            type="button"
            role={itemRole}
            data-dd-item=""
            data-selected={selected ? '' : undefined}
            data-danger={danger ? '' : undefined}
            aria-disabled={disabled || undefined}
            tabIndex={-1}
            {...roleProps}
            {...triggerProps}
            {...props}
            onClick={event => {
                if (disabled) return;
                onClick?.(event);
                if (!keepOpen && end !== 'submenu' && !event.defaultPrevented && context && context.select === 'none' && itemRole !== 'option') context.close();
            }}
            className={`ui-dd-item ${className}`}
        >
            {iconNode && <span className="ui-dd-item-icon">{iconNode}</span>}
            <span className="ui-dd-item-text">
                <span className="ui-dd-item-label" style={labelStyle}>{children}</span>
                {description && <span className="ui-dd-item-description">{description}</span>}
            </span>
            {hint != null && hint !== '' && <span className="ui-dd-item-hint">{hint}</span>}
            {end === 'submenu' ? <ChevronRight size={14} className="ui-dd-item-end" />
                : selected ? <Check size={14} className="ui-dd-item-end ui-dd-item-check" /> : null}
        </button>
    );
});

/**
 * The layer a panel needs over its anchor: the highest z-index among the anchor's ancestors plus one, or
 * undefined when that is below --z-dropdown (the panel then uses --z-dropdown). A Dropdown inside a dialog
 * (--z-modal) or a bar menu would otherwise open under that dialog, because the panel is a portal at
 * document.body and no longer inside it. A submenu's anchor is a row of its parent panel, so it lands one above it.
 */
function layerOver(anchor: Element): number | undefined {
    const base = Number.parseInt(getComputedStyle(document.documentElement).getPropertyValue('--z-dropdown'), 10) || 0;
    let top = 0;
    for (let node: Element | null = anchor; node && node !== document.body; node = node.parentElement) {
        const z = Number.parseInt(getComputedStyle(node).zIndex, 10);
        if (!Number.isNaN(z)) top = Math.max(top, z);
    }
    return top >= base ? top + 1 : undefined;
}

/** The focusable rows of one panel, in order, without disabled ones. */
function rowsOf(panel: HTMLElement): HTMLElement[] {
    return Array.from(panel.querySelectorAll<HTMLElement>('[data-dd-item]:not([aria-disabled="true"])'))
        .filter(row => row.closest('[data-dd-panel]') === panel);
}

interface DropdownPanelProps {
    anchor: () => Element | null;
    side: DropdownSide;
    align: DropdownAlign;
    /** At least the anchor's width (selects and fields). */
    matchWidth?: boolean;
    className?: string;
    role?: string;
    id?: string;
    multiselectable?: boolean;
    /** Closes this panel only (a submenu, with the left arrow key). */
    onBack?: () => void;
    /** Where focus goes once the panel is placed: the search box, the chosen row, the first row, or nowhere. */
    autoFocus?: 'search' | 'row' | 'none';
    children: React.ReactNode;
    style?: React.CSSProperties;
}

/**
 * The floating panel every Dropdown opens (and every submenu): a portal at document.body with fixed
 * coordinates, so no clipping parent cuts it and no parent's stacking context (a `scale` from the press
 * rule, a transform) puts it under the next control. z-index --z-dropdown, --bg-secondary, a 1px
 * --border-color border, --radius-lg, --shadow-md, --space-1 padding. It is placed before the first paint
 * (layout effect), flips to the other side when there is no room, and stays hidden until placed. Arrow keys,
 * Home, End and type-ahead move between its rows.
 */
export function DropdownPanel({ anchor, side, align, matchWidth, className = '', role, id, multiselectable, onBack, autoFocus = 'none', children, style }: DropdownPanelProps) {
    const context = useContext(DropdownContext);
    const panelRef = useRef<HTMLDivElement>(null);
    const [place, setPlace] = useState<React.CSSProperties>({ left: 0, top: 0, visibility: 'hidden' });
    const typed = useRef({ text: '', at: 0 });

    const anchorRef = useRef(anchor);
    anchorRef.current = anchor;
    useLayoutEffect(() => {
        const update = () => {
            const target = anchorRef.current();
            const panel = panelRef.current;
            if (!target || !panel) return;
            const rect = target.getBoundingClientRect();
            const { left, top, maxHeight } = placePanel(rect, { width: panel.offsetWidth, height: panel.offsetHeight }, side, align);
            // At least the trigger's width and never under the panel's own 12rem minimum (an inline min-width
            // replaces the CSS one), so a narrow trigger still gets a readable panel and Align can move it.
            const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
            const minWidth = matchWidth ? Math.max(rect.width, 12 * rem) : undefined;
            const layer = layerOver(target);
            setPlace(old => old.left === left && old.top === top && (old as Record<string, unknown>)['--dd-room'] === `${maxHeight}px` && old.minWidth === minWidth
                && (old as Record<string, unknown>)['--dd-z'] === layer
                ? old : { left, top, minWidth, ['--dd-room' as string]: `${maxHeight}px`, ['--dd-z' as string]: layer });
        };
        update();
        // Placed again when the panel changes size (minWidth applied, a search narrowed the list, a submenu
        // grew), so an end-aligned or flipped panel stays on its anchor.
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
        if (panelRef.current) observer?.observe(panelRef.current);
        window.addEventListener('resize', update);
        return () => { observer?.disconnect(); window.removeEventListener('resize', update); };
    }, [side, align, matchWidth]);

    useEffect(() => {
        const panel = panelRef.current;
        if (!panel || autoFocus === 'none') return;
        const search = panel.querySelector<HTMLInputElement>('input[data-dd-search]');
        if (autoFocus === 'search' && search) { search.focus({ preventScroll: true }); return; }
        const rows = rowsOf(panel);
        (rows.find(row => row.hasAttribute('data-selected')) ?? rows[0])?.focus({ preventScroll: true });
    }, [autoFocus]);

    const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
        const panel = panelRef.current;
        if (!panel) return;
        const rows = rowsOf(panel);
        const at = rows.indexOf(document.activeElement as HTMLElement);
        const inField = (event.target as HTMLElement).tagName === 'INPUT';
        const move = (next: number) => { event.preventDefault(); event.stopPropagation(); rows[(next + rows.length) % rows.length]?.focus(); };
        if (!rows.length) return;
        if (event.key === 'ArrowDown') return move(at < 0 ? 0 : at + 1);
        if (event.key === 'ArrowUp' && !inField) return move(at < 0 ? rows.length - 1 : at - 1);
        if ((event.key === 'Home' || event.key === 'End') && !inField) return move(event.key === 'Home' ? 0 : rows.length - 1);
        if (event.key === 'ArrowLeft' && onBack && !inField) { event.preventDefault(); event.stopPropagation(); onBack(); return; }
        if (event.key === 'Tab') { context?.close(); return; }
        if (!inField && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && event.key !== ' ') {
            const now = Date.now();
            typed.current = { text: (now - typed.current.at > 500 ? '' : typed.current.text) + event.key.toLowerCase(), at: now };
            const match = rows.find(row => row.textContent?.trim().toLowerCase().startsWith(typed.current.text));
            if (match) { event.preventDefault(); match.focus(); }
        }
    };

    return createPortal(
        <motion.div
            ref={panelRef}
            id={id}
            role={role}
            aria-multiselectable={multiselectable || undefined}
            data-dd-panel=""
            data-dd-root={context?.rootId}
            {...{ [FLOATING_MENU_ATTR]: '' }}
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: motionDuration.fast, ease: motionEase.standard }}
            onKeyDown={onKeyDown}
            onMouseDown={event => event.stopPropagation()}
            onClick={event => event.stopPropagation()}
            style={{ ...place, ...style }}
            className={`ui-dd-panel ${className}`}
        >
            {children}
        </motion.div>,
        document.body,
    );
}

/** Rows, section headings and separators of one level; a row with `items` opens its submenu beside it. */
export function DropdownList({ entries, level = 0 }: { entries: DropdownEntry[]; level?: number }) {
    const context = useContext(DropdownContext)!;
    const [sub, setSub] = useState<{ value: string; row: HTMLElement; focus: boolean } | null>(null);
    const listRole = context.select === 'none' || level > 0 ? 'menu' : 'listbox';

    const open = (option: DropdownOption, row: HTMLElement, focus: boolean) => setSub({ value: option.value, row, focus });
    const back = () => { const row = sub?.row; setSub(null); row?.focus(); };
    const active = sub ? entries.map(entry => isOption(entry) ? toOption(entry) : null).find(option => option?.value === sub.value) : undefined;

    return (
        <>
            {entries.map((entry, index) => {
                if (!isOption(entry)) {
                    return entry.type === 'separator'
                        ? <div key={`sep-${index}`} role="separator" className="ui-dd-separator" />
                        : <div key={`section-${index}`} role="presentation" className="ui-dd-section">
                            <span>{entry.label}</span>{entry.hint != null && <span>{entry.hint}</span>}
                        </div>;
                }
                const option = toOption(entry);
                const hasSub = Boolean(option.items?.length);
                const selected = context.isSelected(option);
                const role = hasSub ? 'menuitem' : listRole === 'listbox' ? 'option'
                    : option.selected !== undefined || context.select !== 'none' ? 'menuitemcheckbox' : 'menuitem';
                return (
                    <DropdownItem
                        key={option.value}
                        role={role}
                        icon={option.icon}
                        description={option.description}
                        hint={option.hint}
                        danger={option.danger}
                        disabled={option.disabled}
                        selected={hasSub ? undefined : selected}
                        keepOpen
                        title={option.title}
                        end={hasSub ? 'submenu' : undefined}
                        aria-haspopup={hasSub ? 'menu' : undefined}
                        aria-expanded={hasSub ? sub?.value === option.value : undefined}
                        labelStyle={context.previewFont || option.fontFamily ? { fontFamily: option.fontFamily || option.value } : undefined}
                        onMouseEnter={event => {
                            if (hasSub) open(option, event.currentTarget, false);
                            else if (sub) setSub(null);
                        }}
                        onKeyDown={event => {
                            if (hasSub && (event.key === 'ArrowRight' || event.key === 'Enter' || event.key === ' ')) {
                                event.preventDefault();
                                event.stopPropagation();
                                open(option, event.currentTarget, true);
                            }
                        }}
                        onClick={event => {
                            if (hasSub) {
                                if (sub?.value === option.value) setSub(null); else open(option, event.currentTarget, false);
                                return;
                            }
                            context.pick(option);
                        }}
                    >
                        {option.label}
                    </DropdownItem>
                );
            })}
            {sub && active?.items && (
                <DropdownPanel key={sub.value} anchor={() => sub.row} side="right" align="start" role="menu" onBack={back}
                    autoFocus={sub.focus ? 'row' : 'none'} className="ui-dd-submenu">
                    <DropdownList entries={active.items} level={level + 1} />
                </DropdownPanel>
            )}
        </>
    );
}
