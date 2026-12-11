import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useDialogStack } from '../overlay/Dialog';
import { IconButton } from '../icon-button/IconButton';
import { useReducedMotion } from '../../motion/useReducedMotion';

/**
 * A panel that slides in from the left, right or bottom edge over a dimmed overlay. It uses the same
 * portal, overlay class, layer and close stack as Dialog, so the App's Escape shortcut closes the newest
 * open Dialog or Drawer first. It also closes on its own Escape handler (for hosts without that shortcut)
 * and on an overlay click. Focus moves into the panel on open, Tab stays inside it, and focus goes back to
 * the element that opened it on close. With Reduce motion on, the panel appears without sliding.
 */
export interface DrawerProps {
    open: boolean;
    onClose: () => void;
    /** Edge the panel comes from. Default: right. */
    side?: 'left' | 'right' | 'bottom';
    /** Heading text; also the accessible name of the panel. */
    title?: React.ReactNode;
    /** Accessible name when there is no visible title. */
    'aria-label'?: string;
    /** Label of the close button. Default: "Close". */
    closeLabel?: string;
    /** Extra classes on the panel (for example a different width). */
    className?: string;
    children?: React.ReactNode;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const sideClasses: Record<NonNullable<DrawerProps['side']>, string> = {
    left: 'ui-drawer-left',
    right: 'ui-drawer-right',
    bottom: 'ui-drawer-bottom'
};

export function Drawer({ open, onClose, side = 'right', title, 'aria-label': ariaLabel, closeLabel = 'Close', className = '', children }: DrawerProps) {
    const isTop = useDialogStack(open, onClose);
    const reduceMotion = useReducedMotion();
    const panelRef = useRef<HTMLDivElement>(null);
    const titleId = useId();
    const onCloseRef = useRef(onClose);
    useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

    // Focus in on open, back to the opener on close.
    useEffect(() => {
        if (!open) return;
        const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const panel = panelRef.current;
        const first = panel?.querySelector<HTMLElement>(FOCUSABLE);
        (first ?? panel)?.focus();
        return () => { opener?.focus?.(); };
    }, [open]);

    // Escape closes only the newest overlay; Tab wraps inside the panel.
    useEffect(() => {
        if (!open) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (!isTop()) return;
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                onCloseRef.current();
                return;
            }
            if (e.key !== 'Tab' || !panelRef.current) return;
            const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
            if (items.length === 0) {
                e.preventDefault();
                panelRef.current.focus();
                return;
            }
            const firstItem = items[0];
            const lastItem = items[items.length - 1];
            if (e.shiftKey && (document.activeElement === firstItem || document.activeElement === panelRef.current)) {
                e.preventDefault();
                lastItem.focus();
            } else if (!e.shiftKey && document.activeElement === lastItem) {
                e.preventDefault();
                firstItem.focus();
            }
        };
        document.addEventListener('keydown', onKeyDown, true);
        return () => document.removeEventListener('keydown', onKeyDown, true);
    }, [open, isTop]);

    if (!open) return null;
    // Same portal and click stop as Dialog: a parent stacking context cannot draw over it, and clicks do not
    // bubble (React bubbles through portals) to the component that opened it.
    return createPortal(
        <div className="fixed inset-0 z-50" onClick={(e) => e.stopPropagation()}>
            <div className="ui-modal-overlay" onClick={onClose} />
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={title ? titleId : undefined}
                aria-label={title ? undefined : ariaLabel}
                tabIndex={-1}
                className={`ui-drawer z-50 ${sideClasses[side]} ${reduceMotion ? '' : 'ui-drawer-animate'} ${className}`}
            >
                <div className="flex items-center justify-between gap-[var(--space-3)] px-[var(--space-4)] py-[var(--space-3)] border-b border-[var(--border-color)]">
                    {title ? (
                        <h2 id={titleId} className="text-sm font-semibold text-[var(--text-primary)] truncate">{title}</h2>
                    ) : <span />}
                    <IconButton size="sm" aria-label={closeLabel} onClick={onClose}>
                        <X aria-hidden="true" />
                    </IconButton>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto p-[var(--space-4)]">
                    {children}
                </div>
            </div>
        </div>,
        document.body
    );
}
