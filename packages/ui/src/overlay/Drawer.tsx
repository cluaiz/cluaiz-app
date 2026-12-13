import React, { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useDialogStack, useModalFocus } from './Dialog';
import { IconButton } from '../button/IconButton';
import { useReducedMotion } from '../motion/useReducedMotion';

/**
 * A floating panel that slides in from the left, right, top or bottom edge over a dimmed overlay. It keeps
 * --drawer-gap from every window edge, starts below --overlay-top (the App's title bar) and has the radius of
 * every floating surface (--radius-surface). It uses the same
 * portal, overlay class, layer and close stack as Dialog, so the App's Escape shortcut closes the newest
 * open Dialog or Drawer first. It also closes on its own Escape handler (for hosts without that shortcut)
 * and on an overlay click. Focus moves into the panel on open, Tab stays inside it, and focus goes back to
 * the element that opened it on close. With Reduce motion on, the panel appears without sliding.
 */
export interface DrawerProps {
    open: boolean;
    onClose: () => void;
    /** Edge the panel comes from. Default: right. */
    side?: 'left' | 'right' | 'top' | 'bottom';
    /** Width of a left or right drawer, height of a top or bottom one (--drawer-w-* / --drawer-h-*); full fills
     *  the free area. Default: md (24rem wide or 24rem high). */
    size?: 'sm' | 'md' | 'lg' | 'full';
    /** Heading text; also the accessible name of the panel. */
    title?: React.ReactNode;
    /** Accessible name when there is no visible title. */
    'aria-label'?: string;
    /** Shows the close button in the header. Default: true. */
    showClose?: boolean;
    /** Escape and an overlay click close the drawer. Default: true. With false only your own button closes it. */
    dismissible?: boolean;
    /** Label of the close button. Default: "Close". */
    closeLabel?: string;
    /** Extra classes on the panel (for example a different width). */
    className?: string;
    children?: React.ReactNode;
}

const sideClasses: Record<NonNullable<DrawerProps['side']>, string> = {
    left: 'ui-drawer-left',
    right: 'ui-drawer-right',
    top: 'ui-drawer-top',
    bottom: 'ui-drawer-bottom'
};

export function Drawer({ open, onClose, side = 'right', size = 'md', title, 'aria-label': ariaLabel, showClose = true, dismissible = true, closeLabel = 'Close', className = '', children }: DrawerProps) {
    const close = () => { if (dismissible) onClose(); };
    const isTop = useDialogStack(open, close);
    const reduceMotion = useReducedMotion();
    const panelRef = useRef<HTMLDivElement>(null);
    const titleId = useId();
    // Focus in on open, back to the opener on close; Escape closes only the newest overlay; Tab wraps inside.
    useModalFocus(open, panelRef, isTop, close);

    if (!open) return null;
    // Same portal and click stop as Dialog: a parent stacking context cannot draw over it, and clicks do not
    // bubble (React bubbles through portals) to the component that opened it.
    return createPortal(
        <div className="ui-drawer-layer" onClick={(e) => e.stopPropagation()}>
            <div className="ui-modal-overlay" onClick={close} />
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={title ? titleId : undefined}
                aria-label={title ? undefined : ariaLabel}
                tabIndex={-1}
                data-side={side}
                data-size={size}
                className={`ui-surface ui-drawer ui-drawer-${size} ${sideClasses[side]} ${reduceMotion ? '' : 'ui-drawer-animate'} ${className}`}
            >
                {(title || showClose) && (
                    <div className="ui-drawer-header">
                        {title ? <h2 id={titleId} className="ui-drawer-title">{title}</h2> : <span />}
                        {showClose && (
                            <IconButton size="sm" aria-label={closeLabel} onClick={onClose}>
                                <X aria-hidden="true" />
                            </IconButton>
                        )}
                    </div>
                )}
                <div className="ui-drawer-body">
                    {children}
                </div>
            </div>
        </div>,
        document.body
    );
}
