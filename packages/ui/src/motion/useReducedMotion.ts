import { useSyncExternalStore } from 'react';

// The host page marks Reduce motion with this class on <html> (the App's ThemeProvider toggles it).
const REDUCE_MOTION_CLASS = 'reduce-motion';

function read(): boolean {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains(REDUCE_MOTION_CLASS);
}

function subscribe(onChange: () => void): () => void {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return () => {};
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
}

/** True while the host page has Reduce motion on (the `reduce-motion` class on <html>). Updates live. */
export function useReducedMotion(): boolean {
    return useSyncExternalStore(subscribe, read, () => false);
}
