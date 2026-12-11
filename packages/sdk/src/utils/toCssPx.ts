/**
 * Converts a screen measurement (getBoundingClientRect, clientX, innerWidth) into the CSS pixels a `position: fixed`
 * element uses. Under the browser's CSS zoom on <html> the two differ by the zoom level, so a menu placed with raw
 * screen numbers lands off its button by that factor (at 120%, 20% too far right). When the host zooms natively
 * (the desktop App) <html> carries no CSS zoom and this returns the number unchanged.
 */
export function toCssPx(screenPx: number): number {
    if (typeof document === 'undefined') return screenPx;
    const zoom = Number((document.documentElement.style as CSSStyleDeclaration & { zoom: string }).zoom) || 1;
    return screenPx / zoom;
}
