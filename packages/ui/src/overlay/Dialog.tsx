import React, { useCallback, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, X } from 'lucide-react';
import { Button, type ButtonProps } from '../button/Button';
import { IconButton } from '../button/IconButton';
import { Spinner } from '../feedback/Spinner';
import { motionDuration, motionEase } from '../motion/tokens';
import { useReducedMotion } from '../motion/useReducedMotion';

const closeDialogs = new Set<() => void>();

export function closeTopDialog(): boolean {
    const close = [...closeDialogs].pop();
    if (!close) return false;
    close();
    return true;
}

/**
 * Puts an open overlay on the shared close stack, so closeTopDialog (the App's Escape shortcut) closes the
 * newest one first. Returns a function that says whether this overlay is the newest open one. Used by
 * Dialog and Drawer.
 */
export function useDialogStack(open: boolean | undefined, onClose: (() => void) | undefined): () => boolean {
    const onCloseRef = useRef(onClose);
    useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
    const entry = useRef<(() => void) | null>(null);
    useEffect(() => {
        if (!open) return;
        const close = () => onCloseRef.current?.();
        entry.current = close;
        closeDialogs.add(close);
        return () => {
            closeDialogs.delete(close);
            entry.current = null;
        };
    }, [open]);
    return useCallback(() => entry.current !== null && [...closeDialogs].pop() === entry.current, []);
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Focus handling shared by Dialog and Drawer: on open, focus moves to `initial()` (or the panel); Tab and
 * Shift+Tab wrap inside the panel; Escape calls `onEscape` when this overlay is the newest open one; on close,
 * focus goes back to the element that had it before.
 */
export function useModalFocus(
    open: boolean | undefined,
    panelRef: React.RefObject<HTMLElement | null>,
    isTop: () => boolean,
    onEscape: () => void,
    initial?: () => HTMLElement | null | undefined,
): void {
    const onEscapeRef = useRef(onEscape);
    const initialRef = useRef(initial);
    useEffect(() => { onEscapeRef.current = onEscape; initialRef.current = initial; });

    useEffect(() => {
        if (!open) return;
        const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const panel = panelRef.current;
        const target = initialRef.current?.() ?? panel?.querySelector<HTMLElement>(FOCUSABLE) ?? panel;
        target?.focus();
        return () => { opener?.focus?.(); };
    }, [open, panelRef]);

    useEffect(() => {
        if (!open) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (!isTop()) return;
            if (e.key === 'Escape') {
                // An open menu or picker inside (its trigger has aria-haspopup and aria-expanded="true") closes first.
                if (e.defaultPrevented || panelRef.current?.querySelector('[aria-haspopup][aria-expanded="true"]')) return;
                e.preventDefault();
                e.stopPropagation();
                onEscapeRef.current();
                return;
            }
            const panel = panelRef.current;
            if (e.key !== 'Tab' || !panel) return;
            const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
            if (items.length === 0) {
                e.preventDefault();
                panel.focus();
                return;
            }
            const first = items[0];
            const last = items[items.length - 1];
            if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        };
        document.addEventListener('keydown', onKeyDown, true);
        return () => document.removeEventListener('keydown', onKeyDown, true);
    }, [open, isTop, panelRef]);
}

/** One footer button. Buttons are the SDK Button at its default size (--control-h). */
export interface DialogAction {
    label: React.ReactNode;
    onClick?: () => void;
    /** Button look. Default: 'default' for the last action, 'secondary' for the others. */
    variant?: Extract<ButtonProps['variant'], 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive'>;
    /** Shows a spinner and blocks the button. */
    loading?: boolean;
    disabled?: boolean;
    /** The destructive look (red). Same as variant 'destructive'. */
    danger?: boolean;
    /** 'submit' sends the Dialog's form (see onSubmit). Default: 'button'. */
    type?: 'button' | 'submit';
    /** Gets focus when the Dialog opens. */
    autoFocus?: boolean;
    'data-testid'?: string;
}

export interface DialogProps {
    open: boolean;
    /** Called with false on Escape, a click on the backdrop, the close button or closeTopDialog(). */
    onOpenChange?: (open: boolean) => void;
    /** Called at the same moment as onOpenChange(false); use whichever fits the caller's state. */
    onClose?: () => void;
    /** Fixed width from the tokens: --dialog-w-sm, -md, -lg, -xl or -full. Default: md. */
    size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
    /** 'danger' is a confirm for a destructive action: role alertdialog, a warning icon, focus starts on Cancel. */
    tone?: 'default' | 'danger';
    title?: React.ReactNode;
    description?: React.ReactNode;
    /** Icon left of the title. tone 'danger' shows a warning icon when this is not set. */
    icon?: React.ReactNode;
    /** Extra content at the right of the header (tabs, a toggle). */
    headerExtra?: React.ReactNode;
    /** The body. */
    children?: React.ReactNode;
    /** Footer buttons, left to right. */
    actions?: DialogAction[];
    /** Extra footer content at the left (a note, a checkbox). */
    footer?: React.ReactNode;
    /** Escape, a backdrop click and the close button close it. Default: true. */
    dismissible?: boolean;
    /** Shows the close button in the header. Default: true when dismissible and size is not 'sm' (a small confirm has its Cancel button). */
    showClose?: boolean;
    /** Element that gets focus on open. Default: the first field or button of the body, then the footer. */
    initialFocus?: React.RefObject<HTMLElement | null>;
    /** The body scrolls inside the Dialog's max height. Default: true. */
    scrollBody?: boolean;
    /** Makes the Dialog a form: Enter in a field and a 'submit' action call this. */
    onSubmit?: (event: React.FormEvent<HTMLFormElement>) => void;
    /** Accessible name when there is no title. */
    'aria-label'?: string;
    /** Extra classes on the body (for example p-0 for a picker that fills the Dialog). */
    bodyClassName?: string;
    /** Extra classes on the panel (for example a fixed height). Width comes from size. */
    className?: string;
    'data-testid'?: string;
}

/**
 * The one modal window. Every dialog, confirm and modal form is this component with props: size, tone,
 * title, description, icon, body, footer actions. Portalled to <body> over a light scrim; on the shared close
 * stack so the App's Escape shortcut closes the newest overlay first. Look: FOUNDATION.md (radius-lg,
 * bg-secondary, 1px border, shadow-lg, space-lg padding, motion-normal scale and fade).
 */
export function Dialog({
    open,
    onOpenChange,
    onClose,
    size = 'md',
    tone = 'default',
    title,
    description,
    icon,
    headerExtra,
    children,
    actions,
    footer,
    dismissible = true,
    showClose,
    initialFocus,
    scrollBody = true,
    onSubmit,
    'aria-label': ariaLabel,
    bodyClassName = '',
    className = '',
    'data-testid': testId,
}: DialogProps) {
    const close = () => {
        if (!dismissible) return;
        onOpenChange?.(false);
        onClose?.();
    };
    // A Dialog that cannot be dismissed still sits on the stack, so the App's Escape does not close what is under it.
    const isTop = useDialogStack(open, close);
    const reduceMotion = useReducedMotion();
    const panelRef = useRef<HTMLElement | null>(null);
    const footerRef = useRef<HTMLDivElement | null>(null);
    const bodyRef = useRef<HTMLDivElement | null>(null);
    const titleId = useId();
    const descId = useId();
    const danger = tone === 'danger';

    useModalFocus(open, panelRef, isTop, close, () => {
        if (initialFocus?.current) return initialFocus.current;
        const footerButtons = Array.from(footerRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? []);
        const auto = footerRef.current?.querySelector<HTMLElement>('[data-autofocus]');
        if (auto) return auto;
        // A destructive confirm starts on the safe button (the first one, Cancel).
        if (danger && footerButtons.length > 0) return footerButtons[0];
        return bodyRef.current?.querySelector<HTMLElement>(FOCUSABLE) ?? footerButtons[footerButtons.length - 1] ?? null;
    });

    const headerIcon = icon ?? (danger ? <AlertTriangle aria-hidden="true" /> : null);
    const closeButton = dismissible && (showClose ?? size !== 'sm');
    const hasHeader = Boolean(title || description || headerIcon || headerExtra || closeButton);
    const hasFooter = Boolean(footer || actions?.length);
    const duration = reduceMotion ? 0 : motionDuration.normal;
    const transition = { duration, ease: motionEase.standard };

    const panelProps = {
        ref: (el: HTMLElement | null) => { panelRef.current = el; },
        role: danger ? 'alertdialog' : 'dialog',
        'aria-modal': true,
        'aria-labelledby': title ? titleId : undefined,
        'aria-describedby': description ? descId : undefined,
        'aria-label': title ? undefined : ariaLabel,
        tabIndex: -1,
        'data-testid': testId,
        className: `ui-modal ui-dialog ui-dialog-${size} ${className}`,
        initial: { opacity: 0, scale: 0.98 },
        animate: { opacity: 1, scale: 1 },
        exit: { opacity: 0, scale: 0.98 },
        transition,
    } as const;

    const content = <>
        {hasHeader && (
            <div className="ui-dialog-header">
                {headerIcon && <span className={`ui-dialog-icon ${danger ? 'ui-dialog-icon-danger' : ''}`}>{headerIcon}</span>}
                <div className="ui-dialog-heading">
                    {title && <h2 id={titleId} className="ui-dialog-title">{title}</h2>}
                    {description && <div id={descId} className="ui-dialog-description">{description}</div>}
                </div>
                {headerExtra}
                {closeButton && (
                    <IconButton type="button" size="sm" aria-label="Close" onClick={close}>
                        <X aria-hidden="true" />
                    </IconButton>
                )}
            </div>
        )}
        {children !== undefined && children !== null && children !== false && (
            <div ref={bodyRef} className={`ui-dialog-body ${scrollBody ? 'ui-dialog-body-scroll' : ''} ${hasHeader ? '' : 'ui-dialog-body-top'} ${hasFooter ? '' : 'ui-dialog-body-bottom'} ${bodyClassName}`}>
                {children}
            </div>
        )}
        {hasFooter && (
            <div ref={footerRef} className="ui-dialog-footer">
                {footer && <div className="ui-dialog-footer-extra">{footer}</div>}
                {actions?.map((action, index) => {
                    const variant = action.danger ? 'destructive' : action.variant ?? (index === actions.length - 1 ? 'default' : 'secondary');
                    return (
                        <Button
                            key={index}
                            type={action.type ?? 'button'}
                            variant={variant}
                            disabled={action.disabled || action.loading}
                            aria-busy={action.loading || undefined}
                            data-autofocus={action.autoFocus || undefined}
                            data-testid={action['data-testid']}
                            onClick={action.type === 'submit' ? undefined : action.onClick}
                        >
                            {action.loading && <Spinner size="sm" aria-label="Working" />}
                            {action.label}
                        </Button>
                    );
                })}
            </div>
        )}
    </>;

    // Portalled to <body> so a card or panel with its own stacking context cannot draw over it, and clicks stop
    // here so they do not reach the component that opened the dialog (React bubbles through portals).
    if (typeof document === 'undefined') return null;
    return createPortal(
        <AnimatePresence>
            {open && (
                <div key="dialog" className="ui-dialog-layer" onClick={(e) => e.stopPropagation()}>
                    <motion.div
                        className="ui-modal-overlay"
                        aria-hidden="true"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={transition}
                        onClick={close}
                    />
                    {onSubmit
                        ? <motion.form {...panelProps} onSubmit={(e) => { e.preventDefault(); onSubmit(e); }}>{content}</motion.form>
                        : <motion.div {...panelProps}>{content}</motion.div>}
                </div>
            )}
        </AnimatePresence>,
        document.body
    );
}
