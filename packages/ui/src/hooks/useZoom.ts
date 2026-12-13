import { useSyncExternalStore } from 'react';

// The host page applies its zoom as CSS `zoom` on <html> (the App's appZoom does this in the browser build).
function read(): number {
    if (typeof document === 'undefined') return 1;
    return Number((document.documentElement.style as CSSStyleDeclaration & { zoom: string }).zoom) || 1;
}

function subscribe(onChange: () => void): () => void {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return () => {};
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
    return () => observer.disconnect();
}

/** The CSS zoom level on <html> (1 = 100%, also when the host zooms natively). Updates live. */
export function useZoom(): number {
    return useSyncExternalStore(subscribe, read, () => 1);
}
