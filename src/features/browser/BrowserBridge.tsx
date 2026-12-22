import { useEffect } from 'react';
import { isTauri } from '../../core/tauri-api';
import { useBrowserStore } from './useBrowserStore';

declare global {
    interface Window {
        __cluaizOpenBrowserTab?: (url: string) => void;
    }
}

/** Connects native WebView navigation interceptions, Markdown links, and AI plugin URL calls to the inbuilt right-side browser. */
export function BrowserBridge() {
    useEffect(() => {
        window.__cluaizOpenBrowserTab = (url: string) => {
            useBrowserStore.getState().openUrl(url);
        };

        const onDomOpen = (event: Event) => {
            const url = (event as CustomEvent<{ url?: string }>).detail?.url;
            if (!url) return;
            event.preventDefault();
            useBrowserStore.getState().openUrl(url);
        };
        document.addEventListener('cluaiz:open-browser', onDomOpen);

        let cancelled = false;
        const unlisteners: Array<() => void> = [];

        if (isTauri()) {
            void import('@tauri-apps/api/event').then(async ({ listen }) => {
                if (cancelled) return;
                const u1 = await listen<string>('cluaiz:open-browser-url', (ev) => {
                    if (typeof ev.payload === 'string') {
                        useBrowserStore.getState().openUrl(ev.payload);
                    }
                });
                const u2 = await listen<{ label?: string; url?: string }>('cluaiz:browser-url-changed', (ev) => {
                    if (ev.payload?.label && ev.payload?.url) {
                        useBrowserStore.getState().syncUrlFromSurface(ev.payload.label, ev.payload.url);
                    }
                });
                if (cancelled) {
                    u1();
                    u2();
                } else {
                    unlisteners.push(u1, u2);
                }
            });
        }

        return () => {
            cancelled = true;
            document.removeEventListener('cluaiz:open-browser', onDomOpen);
            delete window.__cluaizOpenBrowserTab;
            for (const unlisten of unlisteners) unlisten();
        };
    }, []);

    return null;
}
