import { useCallback, useEffect, useRef } from 'react';
import launcher from './website-launcher.js?raw';
import type { WidgetConfig } from './design';

// This preview runs the supplied launcher without its old backend or the embed routes.
// Network and child frames are blocked. Its storage lives only during this preview.
const preview = `<!doctype html>
<html style="height:100%;margin:0;padding:0;background:transparent">
<head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; frame-src 'none'; form-action 'none'">
</head>
<body style="margin:0;height:100%;background:transparent;color:var(--text-primary,inherit);overflow:hidden">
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
        if (event.source !== parent) return;
        if (event.data?.kind === 'widget-preview-theme' && event.data.vars) {
            const root = document.documentElement;
            for (const [k, v] of Object.entries(event.data.vars)) {
                if (typeof v === 'string' && v.trim()) root.style.setProperty(k, v);
            }
            if (typeof event.data.colorScheme === 'string' && event.data.colorScheme) {
                root.style.colorScheme = event.data.colorScheme;
            }
            return;
        }
        if (event.data?.kind === 'widget-preview-config') {
            dispatchEvent(new CustomEvent('cluaiz-config-update', { detail: event.data.config }));
        }
    });
    ${launcher.replace(/<\/script/gi, '<\\/script')}
}
</script>
</body>
</html>`;

const SYNC_VARS = [
    '--bg-primary',
    '--bg-secondary',
    '--bg-tertiary',
    '--text-primary',
    '--text-secondary',
    '--border-color',
    '--accent-color',
    '--accent-contrast',
] as const;

function readThemeState(): { vars: Record<string, string>; colorScheme: string } {
    const computed = getComputedStyle(document.documentElement);
    const vars: Record<string, string> = {};
    for (const name of SYNC_VARS) {
        const val = computed.getPropertyValue(name).trim();
        if (val) vars[name] = val;
    }
    return { vars, colorScheme: computed.colorScheme || '' };
}

export function WidgetLauncherPreview({ config }: { config: WidgetConfig }) {
    const frame = useRef<HTMLIFrameElement>(null);

    const syncTheme = useCallback(() => {
        frame.current?.contentWindow?.postMessage(
            { kind: 'widget-preview-theme', ...readThemeState() },
            '*',
        );
    }, []);

    const syncConfig = useCallback(() => {
        frame.current?.contentWindow?.postMessage(
            { kind: 'widget-preview-config', config },
            '*',
        );
    }, [config]);

    useEffect(() => {
        syncTheme();
        syncConfig();
    }, [syncTheme, syncConfig]);

    useEffect(() => {
        const observer = new MutationObserver(() => syncTheme());
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['style', 'class', 'data-theme'],
        });
        return () => observer.disconnect();
    }, [syncTheme]);

    return (
        <iframe
            ref={frame}
            title="Widget launcher preview"
            srcDoc={preview}
            sandbox="allow-scripts"
            onLoad={() => {
                syncTheme();
                syncConfig();
            }}
            className="h-56 w-full rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-tertiary)]"
        />
    );
}
