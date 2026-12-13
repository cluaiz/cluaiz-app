import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Icons as AnimatedIcons } from '../../../sdk/src/icons/animated';
import { Input } from '../input/Input';
import { useCloseOnOutsideScroll } from '../hooks/useCloseOnOutsideScroll';
import type { DropdownAlign, DropdownSide } from './dropdownPlace';
import {
    DropdownContext, DropdownList, DropdownPanel, isOption, renderIcon, toOption,
    type DropdownEntry, type DropdownIcon, type DropdownOption, type DropdownSelect,
} from './DropdownMenu';
const { ChevronDown, Loader2, Search, X } = AnimatedIcons;

export type DropdownTrigger = 'button' | 'field' | 'chip' | 'icon';

export interface DropdownApi {
    close: () => void;
}

export interface DropdownProps {
    /**
     * What opens the panel. `button`: the select look, the value and a chevron. `field`: a label at the left
     * and the value at the right. `chip`: a small filter button with an icon, a label and a count. `icon`: a
     * square icon button. An element: your own button, which gets the click, ref and aria attributes. Leave it
     * out and pass `anchorRef` with `open` to open the panel at an element of your own.
     */
    trigger?: DropdownTrigger | React.ReactElement;
    /** Control height: sm --control-h-sm, md --control-h, lg --control-h-lg. Default md. */
    size?: 'sm' | 'md' | 'lg';
    /** The field label, or the chip text. */
    label?: React.ReactNode;
    /** Icon in the trigger (chip, icon, button). */
    icon?: DropdownIcon;
    /** A count on a chip or icon trigger; above 0 the trigger gets the selected look. */
    badge?: number;
    placeholder?: string;

    /** The rows: options, `{ type: 'section', label }`, `{ type: 'separator' }`; a row with `items` is a submenu. */
    options?: DropdownEntry[];
    /** none: a menu of actions; single: one value; multiple: a list of values (the panel stays open). */
    select?: DropdownSelect;
    value?: string;
    /** Starting value while `value` is not set (the Dropdown keeps its own state). */
    defaultValue?: string;
    onChange?: (value: string) => void;
    values?: string[];
    onValuesChange?: (values: string[]) => void;
    /** A search box above the rows. Default: on from 10 options. */
    searchable?: boolean;
    /** A row at the bottom to type a value that is not in the list. */
    allowCustomInput?: boolean;
    customInputPlaceholder?: string;
    /** Draws each option in its own font (font pickers). */
    previewFont?: boolean;

    /** Any content for the panel (a calendar, a model list, custom rows); a function gets `close`. */
    children?: React.ReactNode | ((api: DropdownApi) => React.ReactNode);
    /** Content above and below the rows. */
    header?: React.ReactNode;
    footer?: React.ReactNode;
    /** ARIA role of the panel. Default: listbox for single and multiple, menu otherwise. Use dialog for a calendar. */
    popupRole?: 'menu' | 'listbox' | 'dialog';

    align?: DropdownAlign;
    side?: 'bottom' | 'top';
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    /** Opens the panel at this element instead of a trigger (with `open` and `onOpenChange`). */
    anchorRef?: React.RefObject<Element | null>;

    disabled?: boolean;
    loading?: boolean;
    /** Error text, or true for the look only: red border and aria-invalid; the text shows under the trigger. */
    error?: string | boolean;
    /** Form field name: the value is posted under it through a hidden input. */
    name?: string;
    /** The form cannot submit while the value is empty. */
    required?: boolean;

    /** Classes on the wrapper of a built-in trigger (width, margin). */
    className?: string;
    triggerClassName?: string;
    /** Classes on the panel (width). */
    panelClassName?: string;
    triggerProps?: Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'disabled' | 'onClick' | 'className'>;
    id?: string;
    title?: string;
    'aria-label'?: string;
    'aria-labelledby'?: string;
    'aria-describedby'?: string;
    'aria-invalid'?: boolean | 'true' | 'false';
    'aria-required'?: boolean | 'true' | 'false';
}

const AUTO_SEARCH_FROM = 10;

function useControllable<T>(value: T | undefined, initial: T, onChange?: (next: T) => void): [T, (next: T) => void] {
    const [own, setOwn] = useState<T>(initial);
    const controlled = value !== undefined;
    const set = useCallback((next: T) => { if (!controlled) setOwn(next); onChange?.(next); }, [controlled, onChange]);
    return [controlled ? value : own, set];
}

/**
 * The one dropdown of the SDK: a select, a filter, an action menu, a multi-level menu and a popover for any
 * content are this component with different props. Every panel has the same look (--radius-lg, --space-1
 * padding, --bg-secondary, --border-color, --shadow-md, rows --control-h-sm with --radius-md), the trigger takes the
 * control height of its size, and keyboard (arrows, Home, End, Enter, Escape, type-ahead) and ARIA (menu or
 * listbox) are built in.
 */
export function Dropdown(props: DropdownProps) {
    const {
        trigger = 'button', size = 'md', label, icon, badge = 0, placeholder,
        options, value, defaultValue, onChange, values, onValuesChange, searchable, allowCustomInput,
        customInputPlaceholder = 'Type custom...', previewFont = false,
        children, header, footer, popupRole, align = 'start', side = 'bottom',
        open: openProp, defaultOpen = false, onOpenChange, anchorRef,
        disabled = false, loading = false, error, name, required = false,
        className = '', triggerClassName = '', panelClassName = '', triggerProps, id, title,
    } = props;
    const select: DropdownSelect = props.select ?? (values ? 'multiple' : value !== undefined || defaultValue !== undefined || onChange ? 'single' : 'none');
    const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange);
    const [current, setCurrent] = useControllable<string>(value, defaultValue ?? '', onChange);
    const chosen = values ?? [];
    const [query, setQuery] = useState('');
    const [custom, setCustom] = useState('');
    const triggerRef = useRef<HTMLElement | null>(null);
    const rootId = useId();
    const panelId = `${rootId}-panel`;

    const close = useCallback(() => { setOpen(false); setQuery(''); }, [setOpen]);
    const closeAndFocus = useCallback(() => {
        close();
        ((anchorRef?.current ?? triggerRef.current) as HTMLElement | null)?.focus?.({ preventScroll: true });
    }, [close, anchorRef]);

    const flat = useMemo(() => (options ?? []).filter(isOption).map(toOption), [options]);
    const selectedOption = flat.find(option => option.value === String(current));
    const showSearch = Boolean(options) && (searchable ?? flat.length >= AUTO_SEARCH_FROM);
    const shown = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!options || !q) return options ?? [];
        return flat.filter(option => `${option.label} ${option.description ?? ''} ${option.value}`.toLowerCase().includes(q));
    }, [options, flat, query]);

    const isInside = useCallback((node: Node) => {
        const element = node instanceof Element ? node : node.parentElement;
        return Boolean(element?.closest(`[data-dd-root="${CSS.escape(rootId)}"]`));
    }, [rootId]);

    // Outside click and Escape. Escape is caught first (capture) and stopped, so only this menu closes and
    // not a dialog or the Settings window around it.
    useEffect(() => {
        if (!open) return;
        const onDown = (event: MouseEvent) => {
            const target = event.target as Node;
            if (isInside(target) || triggerRef.current?.contains(target) || anchorRef?.current?.contains(target)) return;
            close();
        };
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            event.stopPropagation();
            closeAndFocus();
        };
        document.addEventListener('mousedown', onDown);
        window.addEventListener('keydown', onKey, true);
        return () => { document.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey, true); };
    }, [open, isInside, close, closeAndFocus, anchorRef]);
    useCloseOnOutsideScroll(open, close, isInside);

    const pick = useCallback((option: DropdownOption) => {
        if (option.disabled) return;
        option.onSelect?.();
        if (select === 'multiple') {
            if (!option.onSelect) onValuesChange?.(chosen.includes(option.value) ? chosen.filter(item => item !== option.value) : [...chosen, option.value]);
            return;
        }
        if (select === 'single' && !option.onSelect) setCurrent(option.value);
        if (!option.keepOpen) closeAndFocus();
    }, [select, chosen, onValuesChange, setCurrent, closeAndFocus]);

    const isSelected = useCallback((option: DropdownOption) => option.selected ?? (
        select === 'single' ? option.value === String(current) : select === 'multiple' ? chosen.includes(option.value) : false
    ), [select, current, chosen]);

    const context = useMemo(() => ({ close: closeAndFocus, select, isSelected, pick, previewFont, rootId }),
        [closeAndFocus, select, isSelected, pick, previewFont, rootId]);

    const role = popupRole ?? (options && select !== 'none' ? 'listbox' : 'menu');
    const blocked = disabled || loading;
    const toggle = () => { if (!blocked) { if (open) close(); else setOpen(true); } };
    const onTriggerKey = (event: React.KeyboardEvent) => {
        if (!open && !blocked && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) { event.preventDefault(); setOpen(true); }
    };
    const hasError = Boolean(error);
    const aria = {
        id: id ?? triggerProps?.id,
        title,
        'aria-label': props['aria-label'],
        'aria-labelledby': props['aria-labelledby'],
        'aria-describedby': props['aria-describedby'],
        'aria-invalid': hasError ? true : props['aria-invalid'],
        'aria-required': required || props['aria-required'] || undefined,
        'aria-haspopup': role === 'dialog' ? 'dialog' as const : role === 'listbox' ? 'listbox' as const : 'menu' as const,
        'aria-expanded': open,
        'aria-controls': open ? panelId : undefined,
    };

    const display = select === 'multiple'
        ? (chosen.length ? `${chosen.length} selected` : placeholder ?? 'Select...')
        : select === 'single'
            ? selectedOption?.label ?? (current ? String(current) : placeholder ?? 'Select...')
            : placeholder ?? '';
    const valueFont = (previewFont || selectedOption?.fontFamily) && selectedOption ? { fontFamily: selectedOption.fontFamily || selectedOption.value } : undefined;
    const end = loading ? <Loader2 size={14} className="ui-dd-chevron animate-spin" /> : <ChevronDown size={14} className="ui-dd-chevron" />;

    let triggerNode: React.ReactNode = null;
    if (React.isValidElement(trigger)) {
        const element = trigger as React.ReactElement<any>;
        const ownRef = element.props.ref;
        // Only the attributes the Dropdown sets: an undefined one would wipe the element's own (its id, title).
        const set = Object.fromEntries(Object.entries(aria).filter(([key, item]) => item !== undefined && element.props[key] === undefined || key.startsWith('aria-expanded') || key === 'aria-controls'));
        triggerNode = React.cloneElement(element, {
            ...set,
            ref: (node: HTMLElement | null) => {
                triggerRef.current = node;
                if (typeof ownRef === 'function') ownRef(node); else if (ownRef) ownRef.current = node;
            },
            onClick: (event: React.MouseEvent) => { element.props.onClick?.(event); if (!event.defaultPrevented) toggle(); },
            onKeyDown: (event: React.KeyboardEvent) => { element.props.onKeyDown?.(event); onTriggerKey(event); },
        });
    } else if (!anchorRef || props.trigger) {
        const kind = trigger as DropdownTrigger;
        const active = badge > 0 ? '' : undefined;
        const iconNode = renderIcon(icon);
        triggerNode = (
            <button
                {...triggerProps}
                {...aria}
                ref={node => { triggerRef.current = node; }}
                type="button"
                disabled={blocked}
                data-active={active}
                onClick={toggle}
                onKeyDown={onTriggerKey}
                className={`ui-dd-trigger ui-dd-${size} ui-dd-${kind} ${hasError ? 'ui-dd-error' : ''} ${triggerClassName}`}
            >
                {kind === 'field' ? <>
                    <span className="ui-dd-trigger-label">{label}</span>
                    <span className="ui-dd-trigger-value" style={valueFont}>{display}</span>
                    {end}
                </> : kind === 'icon' ? <>
                    {iconNode}
                    {badge > 0 && <span className="ui-dd-badge ui-dd-badge-corner">{badge}</span>}
                </> : <>
                    {iconNode && <span className="ui-dd-trigger-icon">{iconNode}</span>}
                    <span className="ui-dd-trigger-text" style={valueFont}>{kind === 'chip' ? label ?? display : (select === 'none' ? label ?? display : display)}</span>
                    {kind === 'chip' && badge > 0 && <span className="ui-dd-badge">{badge}</span>}
                    {end}
                </>}
            </button>
        );
    }

    const content = typeof children === 'function' ? children({ close: closeAndFocus }) : children;
    const customRow = allowCustomInput && (
        <div className="ui-dd-custom">
            <Input sizeVariant="sm" value={custom} placeholder={customInputPlaceholder} onChange={event => setCustom(event.target.value)}
                onKeyDown={event => {
                    if (event.key !== 'Enter' || !custom.trim()) return;
                    event.preventDefault();
                    pick({ value: custom.trim(), label: custom.trim() });
                    setCustom('');
                }} />
        </div>
    );

    const panel = (
        <AnimatePresence>
            {open && (
                <DropdownPanel
                    anchor={() => anchorRef?.current ?? triggerRef.current}
                    side={side}
                    align={align}
                    matchWidth={trigger === 'button' || trigger === 'field'}
                    className={panelClassName}
                    role={role}
                    id={panelId}
                    multiselectable={select === 'multiple'}
                    autoFocus={showSearch ? 'search' : options ? 'row' : 'none'}
                >
                    {header}
                    {showSearch && (
                        <div className="ui-dd-search">
                            <Input
                                data-dd-search=""
                                sizeVariant="sm"
                                value={query}
                                onChange={event => setQuery(event.target.value)}
                                placeholder={`Search ${flat.length} options...`}
                                aria-label="Search options"
                                leftIcon={<Search size={12} />}
                                rightElement={query ? (
                                    <button type="button" className="ui-dd-search-clear" aria-label="Clear search" onClick={() => setQuery('')}>
                                        <X size={11} />
                                    </button>
                                ) : undefined}
                            />
                        </div>
                    )}
                    {options && (shown.length
                        ? <DropdownList entries={shown} />
                        : <p className="ui-dd-empty">{query ? `No matching options for "${query}"` : 'No options'}</p>)}
                    {content}
                    {customRow}
                    {footer}
                </DropdownPanel>
            )}
        </AnimatePresence>
    );

    const body = <DropdownContext.Provider value={context}>{triggerNode}{panel}</DropdownContext.Provider>;
    if (!triggerNode || React.isValidElement(trigger)) return body;
    return (
        <div className={`ui-dd ${className}`}>
            {body}
            {(name !== undefined || required) && select !== 'multiple' && (
                <input name={name} value={current ?? ''} required={required} disabled={disabled} onChange={() => undefined}
                    onFocus={() => triggerRef.current?.focus()} tabIndex={-1} aria-hidden="true" className="ui-dd-form-value" />
            )}
            {typeof error === 'string' && error && <span className="ui-dd-error-text">{error}</span>}
        </div>
    );
}
