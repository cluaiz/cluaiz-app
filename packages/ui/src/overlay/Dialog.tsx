import React, { useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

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

export const Dialog = ({ open, onOpenChange, className = 'max-w-lg', children }: { open?: boolean; onOpenChange?: (open: boolean) => void; className?: string; children: React.ReactNode }) => {
    useDialogStack(open, () => onOpenChange?.(false));
    if (!open) return null;
    // Portalled to <body> so a card or panel with its own stacking context cannot draw over the overlay, and clicks
    // stop here so they do not reach the component that opened the dialog (React bubbles through portals)
    return createPortal(
        <div className="fixed inset-0 z-dropdown flex items-center justify-center p-lg" onClick={(e) => e.stopPropagation()}>
            <div className="ui-modal-overlay" onClick={() => onOpenChange?.(false)} />
            <div className={`z-dropdown relative w-full p-0 animate-in fade-in zoom-in-95 ${className}`}>
                {children}
            </div>
        </div>,
        document.body
    );
};

export const DialogContent = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => {
    return (
        <div className={`ui-modal ${className}`}>
            {children}
        </div>
    );
};

export const DialogHeader = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => {
    return <div className={`ui-modal-header text-center sm:text-left ${className}`}>{children}</div>;
};

export const DialogTitle = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => {
    return <h2 className={`text-xl font-semibold leading-none tracking-tight text-[var(--text-primary)] ${className}`}>{children}</h2>;
};

export const DialogFooter = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => {
    return <div className={`ui-modal-footer ${className}`}>{children}</div>;
};
