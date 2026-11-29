import { useSyncExternalStore } from 'react';

/**
 * Screen classes for the responsive layout (owner, 2026-11-29: phone and tablet layouts, down to 300px wide,
 * without changing the laptop/desktop design).
 *
 * - phone: under 640px (Tailwind `sm`). One pane at a time: the list (rail + sidebar panel) or the page.
 * - tablet: 640px to 1023px (Tailwind `sm` to `lg`). The icon rail stays; the sidebar panel opens over the page
 *   as a drawer instead of pushing it.
 * - desktop: 1024px and wider (Tailwind `lg`). The layout is unchanged.
 *
 * The edges match Tailwind's `sm` (40rem) and `lg` (64rem) breakpoints, so CSS classes such as `max-sm:` and
 * `max-lg:` switch at the same width as this hook. They are rem, so the queries are rem too.
 */
export type Viewport = 'phone' | 'tablet' | 'desktop';

const PHONE = '(max-width: 39.99rem)';
const TABLET = '(max-width: 63.99rem)';

function read(): Viewport {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'desktop';
    if (window.matchMedia(PHONE).matches) return 'phone';
    if (window.matchMedia(TABLET).matches) return 'tablet';
    return 'desktop';
}

function subscribe(onChange: () => void) {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
    const queries = [window.matchMedia(PHONE), window.matchMedia(TABLET)];
    queries.forEach(query => query.addEventListener('change', onChange));
    return () => queries.forEach(query => query.removeEventListener('change', onChange));
}

/** The current screen class; re-renders when the window crosses 640px or 1024px */
export function useViewport(): Viewport {
    return useSyncExternalStore(subscribe, read, () => 'desktop');
}

/** The screen class right now, outside React */
export function currentViewport(): Viewport {
    return read();
}

/**
 * A phone or tablet operating system (Android, iOS, iPadOS), by user agent. The App's own title bar (window
 * buttons) is only drawn on desktop systems, so mobile Tauri builds show none and nothing makes room for it.
 */
export function isMobileDevice(): boolean {
    return typeof navigator !== 'undefined' && /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}
