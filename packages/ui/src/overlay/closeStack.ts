import { useCallback, useEffect, useRef } from 'react';

/**
 * Everything that is open over the page, oldest first: dialogs, drawers, menus and pickers. The set belongs to the window and
 * not to this file, because an app can hold two copies of the SDK (its source and its build) and Escape must know both.
 */
const KEY = Symbol.for('ui.close-stack');
const shared = globalThis as { [KEY]?: Set<() => void> };
const closers: Set<() => void> = shared[KEY] ??= new Set();
const newest = () => [...closers].pop();

/** Closes the newest open layer. False when nothing is open. */
export function closeTopDialog(): boolean {
    const close = newest();
    if (!close) return false;
    close();
    return true;
}

/**
 * Puts an open layer on the shared close stack, so Escape (also closeTopDialog, the App's shortcut) closes the newest one
 * only. Returns a function that says whether this layer is the newest open one. Every layer that Escape closes uses it.
 */
export function useDialogStack(open: boolean | undefined, onClose: (() => void) | undefined): () => boolean {
    const onCloseRef = useRef(onClose);
    useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
    const entry = useRef<(() => void) | null>(null);
    useEffect(() => {
        if (!open) return;
        const close = () => onCloseRef.current?.();
        entry.current = close;
        closers.add(close);
        return () => {
            closers.delete(close);
            entry.current = null;
        };
    }, [open]);
    return useCallback(() => entry.current !== null && newest() === entry.current, []);
}

/** Escape for a layer without a focus trap: it closes this layer when it is the newest one, and nobody else hears the key. */
export function useEscape(open: boolean, onClose: () => void): void {
    const isTop = useDialogStack(open, onClose), close = useRef(onClose);
    useEffect(() => { close.current = onClose; }, [onClose]);
    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            // Taken already: the same key must not close the layer under the one that it closed
            if (event.key !== 'Escape' || event.defaultPrevented || !isTop()) return;
            event.preventDefault();
            event.stopPropagation();
            close.current();
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [open, isTop]);
}
