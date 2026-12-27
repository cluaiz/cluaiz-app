import { STORE_URL_EVENT } from '../store/storePlace';

/** One query parameter of the Store, or '' (the address holds what the Store shows) */
export function toolkitParam(name: string): string {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get(name) ?? '';
}

/** Changes query parameters of the Store as one history entry; an empty value removes the parameter. */
export function setToolkitParams(params: Record<string, string | null | undefined>) {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    for (const [name, value] of Object.entries(params)) {
        if (value) url.searchParams.set(name, value); else url.searchParams.delete(name);
    }
    if (url.href === window.location.href) return;
    window.history.pushState(window.history.state, '', url);
    window.dispatchEvent(new Event(STORE_URL_EVENT));
}

/** Runs `sync` whenever the Store's address changes: back, forward, or a change made by `setToolkitParams`. Returns the unsubscribe. */
export function onToolkitHistory(sync: () => void): () => void {
    if (typeof window === 'undefined') return () => {};
    window.addEventListener('popstate', sync);
    window.addEventListener(STORE_URL_EVENT, sync);
    return () => { window.removeEventListener('popstate', sync); window.removeEventListener(STORE_URL_EVENT, sync); };
}
