import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface PickerPopoverProps {
    /** The trigger content (the current icon or emoji). Left out when `anchor` is given. */
    trigger?: React.ReactNode;
    /** Classes for the trigger button. */
    triggerClassName?: string;
    /** Accessible name for the trigger and the dialog. */
    label: string;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    /** A screen point to open at (for example where a context menu was opened); no trigger is drawn. */
    anchor?: { x: number; y: number };
    width?: number;
    height?: number;
    /** Screen pixels to CSS pixels, for a host page with CSS zoom. Default: unchanged. */
    toCssPx?: (px: number) => number;
    /** The picker; gets a close function. */
    children: (close: () => void) => React.ReactNode;
}

/**
 * A trigger button and a popover portalled to document.body with fixed coordinates (modals and cards clip
 * their overflow). It opens below the trigger, or above when there is no room, and closes on Escape or a click
 * outside. Escape is stopped here so a surrounding dialog stays open. Moved from the App's project icon picker.
 */
export function PickerPopover({ trigger, triggerClassName = '', label, open: openProp, onOpenChange, anchor, width = 320, height = 400, toCssPx = px => px, children }: PickerPopoverProps) {
    const [openState, setOpenState] = useState(false);
    const open = openProp ?? openState;
    const setOpen = (next: boolean) => { if (openProp === undefined) setOpenState(next); onOpenChange?.(next); };
    const [coords, setCoords] = useState<{ left: number; top: number } | null>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);
    const setOpenRef = useRef(setOpen);
    setOpenRef.current = setOpen;

    useLayoutEffect(() => {
        if (!open) return;
        const place = () => {
            const raw = anchor ? { left: anchor.x, top: anchor.y, bottom: anchor.y } : triggerRef.current?.getBoundingClientRect();
            if (!raw) return;
            const rect = { left: toCssPx(raw.left), top: toCssPx(raw.top), bottom: toCssPx(raw.bottom) };
            const viewW = toCssPx(window.innerWidth);
            const viewH = toCssPx(window.innerHeight);
            const left = Math.max(8, Math.min(rect.left, viewW - width - 8));
            const below = viewH - rect.bottom;
            const top = below >= height + 16 || rect.top < height + 16
                ? Math.min(rect.bottom + 8, Math.max(8, viewH - height - 8))
                : rect.top - height - 8;
            setCoords({ left, top });
        };
        place();
        window.addEventListener('resize', place);
        window.addEventListener('scroll', place, true);
        return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
    }, [open, anchor, width, height]);

    useEffect(() => {
        if (!open) return;
        const onDown = (event: MouseEvent) => {
            const target = event.target as Node;
            if (popoverRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
            setOpenRef.current(false);
        };
        document.addEventListener('mousedown', onDown);
        return () => document.removeEventListener('mousedown', onDown);
    }, [open]);

    return (
        <>
            {!anchor && <button ref={triggerRef} type="button" onClick={() => setOpen(!open)} title={label} aria-label={label}
                aria-haspopup="dialog" aria-expanded={open} className={triggerClassName}>{trigger}</button>}
            {open && coords && createPortal(
                <div ref={popoverRef} role="dialog" aria-label={label}
                    style={{ position: 'fixed', left: coords.left, top: coords.top, width, height, zIndex: 9999 }}
                    onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); } }}
                    className="ui-dropdown flex flex-col overflow-hidden">
                    {children(() => setOpen(false))}
                </div>,
                document.body,
            )}
        </>
    );
}
