import { useEffect, useRef } from 'react';
import launcher from './website-launcher.js?raw';
import type { WidgetConfig } from './design';

// This preview runs the supplied launcher without its old backend or the embed routes.
// Network and child frames are blocked. Its storage lives only during this preview.
const preview = `<!doctype html>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; frame-src 'none'; form-action 'none'">
<meta name="color-scheme" content="light dark">
<body style="margin:0">
<script data-org-id="preview">
{
    const state = new Map();
    const localStorage = {
        getItem: key => state.get(key) ?? null,
        setItem: (key, value) => state.set(key, value),
        removeItem: key => state.delete(key),
    };
    const fetch = async () => new Response('{}');
    addEventListener('message', event => {
        if (event.source === parent && event.data?.kind === 'widget-preview-config') {
            dispatchEvent(new CustomEvent('cluaiz-config-update', { detail: event.data.config }));
        }
    });
    ${launcher.replace(/<\/script/gi, '<\\/script')}
}
</script>`;

export function WidgetLauncherPreview({ config }: { config: WidgetConfig }) {
    const frame = useRef<HTMLIFrameElement>(null);
    const sync = () => frame.current?.contentWindow?.postMessage({ kind: 'widget-preview-config', config }, '*');
    useEffect(sync, [config]);
    return <iframe ref={frame} title="Widget launcher preview" srcDoc={preview} sandbox="allow-scripts"
        onLoad={sync} className="h-52 w-full rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]" />;
}
