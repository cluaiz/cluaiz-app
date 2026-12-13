import React, { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useDialogStack, useModalFocus } from './Dialog';
import { IconButton } from '../button/IconButton';
import { useReducedMotion } from '../motion/useReducedMotion';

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
    // Focus in on open, back to the opener on close; Escape closes only the newest overlay; Tab wraps inside.
    useModalFocus(open, panelRef, isTop, onClose);

    if (!open) return null;
    // Same portal and click stop as Dialog: a parent stacking context cannot draw over it, and clicks do not
    // bubble (React bubbles through portals) to the component that opened it.
    return createPortal(
        <div className="fixed inset-0 z-dropdown" onClick={(e) => e.stopPropagation()}>
            <div className="ui-modal-overlay" onClick={onClose} />
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={title ? titleId : undefined}
                aria-label={title ? undefined : ariaLabel}
                tabIndex={-1}
                className={`ui-drawer z-dropdown ${sideClasses[side]} ${reduceMotion ? '' : 'ui-drawer-animate'} ${className}`}
            >
                <div className="flex items-center justify-between gap-[var(--space-3)] px-[var(--space-4)] py-[var(--space-3)] border-b border-[var(--border-color)]">
                    {title ? (
                        <h2 id={titleId} className="text-base font-semibold text-[var(--text-primary)] truncate">{title}</h2>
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
