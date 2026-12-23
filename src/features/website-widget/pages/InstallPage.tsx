import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { AccordionGroup, Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Tag } from '@cluaiz/ui/display';
import * as Icons from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { normalizeOrigin, normalizeScriptUrl, type WidgetStudioConfig } from '../studio/types';

type PlatformId = 'html' | 'react' | 'nextjs' | 'wordpress' | 'shopify' | 'gtm';

const PLATFORMS: Array<{ id: PlatformId; label: string }> = [
    { id: 'html', label: 'HTML' },
    { id: 'react', label: 'React' },
    { id: 'nextjs', label: 'Next.js' },
    { id: 'wordpress', label: 'WordPress' },
    { id: 'shopify', label: 'Shopify' },
    { id: 'gtm', label: 'GTM' },
];

const PLATFORM_HINT: Record<PlatformId, string> = {
    html: 'Paste this snippet right before the closing </body> tag on your website.',
    react: 'Paste this snippet into your app index.html before the closing </body> tag.',
    nextjs: 'Add this Script component inside app/layout.tsx so it loads without blocking initial paint.',
    wordpress: 'Paste into a Header & Footer plugin or your active theme footer.php before </body>.',
    shopify: 'In Shopify Admin → Online Store → Themes → Edit code, paste in theme.liquid before </body>.',
    gtm: 'Create a Custom HTML tag in Google Tag Manager, paste this snippet, trigger on All Pages, then Publish.',
};

const escapeAttr = (value: string) =>
    value.replace(/[&"<>]/g, mark => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' })[mark]!);

function buildPlatformSnippet(platform: PlatformId, scriptHref: string, orgId: string): string {
    const safeUrl = escapeAttr(scriptHref);
    const safeOrg = escapeAttr(orgId);
    if (platform === 'nextjs') {
        return `import Script from 'next/script';\n\n<Script\n  src="${safeUrl}"\n  data-org-id="${safeOrg}"\n  strategy="lazyOnload"\n/>`;
    }
    return `<script\n  src="${safeUrl}"\n  data-org-id="${safeOrg}"\n  defer>\n</script>`;
}

export function InstallPage({
    orgId,
    scriptUrl,
    engineBaseUrl,
    studioConfig,
    readOnly,
    onSaveScriptUrl,
    onPatchConfig,
}: {
    orgId: string;
    scriptUrl: string;
    engineBaseUrl: string;
    studioConfig: WidgetStudioConfig;
    readOnly: boolean;
    onSaveScriptUrl: (url: string) => void | Promise<void>;
    onPatchConfig: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const defaultEndpoint = `${(engineBaseUrl || 'https://your-engine-host').replace(/\/+$/, '')}/v1/widget/${encodeURIComponent(orgId)}/embed.js`;
    const [platform, setPlatform] = useState<PlatformId>('html');
    const [draftUrl, setDraftUrl] = useState(scriptUrl);
    const [newOrigin, setNewOrigin] = useState('');
    const [originError, setOriginError] = useState('');
    const [savingUrl, setSavingUrl] = useState(false);
    const [notice, setNotice] = useState('');
    const [checkStatus, setCheckStatus] = useState<'idle' | 'ok' | 'warn'>('idle');
    const [checkNote, setCheckNote] = useState('');
    const [jsonOpen, setJsonOpen] = useState(false);

    const savedUrl = normalizeScriptUrl(scriptUrl);
    const parsedDraft = normalizeScriptUrl(draftUrl);
    const effectiveScriptUrl = savedUrl?.href ?? defaultEndpoint;
    const isUsingDefault = !savedUrl;
    const canSaveUrl = !readOnly && !savingUrl && Boolean(parsedDraft) && parsedDraft?.href !== scriptUrl;
    const snippet = buildPlatformSnippet(platform, effectiveScriptUrl, orgId);
    const jsonExport = JSON.stringify(studioConfig, null, 2);

    const copy = async (text: string, msg: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setNotice(msg);
        } catch {
            setNotice('Could not access clipboard.');
        }
    };

    const handleSaveUrl = async () => {
        if (!canSaveUrl || !parsedDraft) return;
        setSavingUrl(true);
        try {
            await onSaveScriptUrl(parsedDraft.href);
            setCheckStatus('idle');
            setCheckNote('');
            setNotice('Hosted script URL saved.');
        } catch {
            /* Workspace surfaces save error */
        } finally {
            setSavingUrl(false);
        }
    };

    const addOrigin = () => {
        const normalized = normalizeOrigin(newOrigin);
        if (!normalized) {
            setOriginError('Enter a valid URL like https://example.com');
            return;
        }
        setOriginError('');
        onPatchConfig(curr => {
            if (!curr.behavior.allowedOrigins.includes(normalized)) {
                curr.behavior.allowedOrigins = [...curr.behavior.allowedOrigins, normalized];
            }
            return curr;
        });
        setNewOrigin('');
    };

    const runQuickCheck = () => {
        if (!savedUrl) {
            setCheckStatus('warn');
            setCheckNote('Using the default script URL preview. Save your real hosted HTTPS script URL when deployed, then open your site in Incognito to confirm it loads.');
            return;
        }
        if (studioConfig.behavior.allowedOrigins.length === 0) {
            setCheckStatus('warn');
            setCheckNote('Script URL is saved, but no trusted domain is listed yet. Add your website origin below so the widget can load.');
            return;
        }
        setCheckStatus('ok');
        setCheckNote('Script URL and trusted domain are configured locally. Live heartbeat verification runs once the widget Engine extension is active.');
    };

    return (
        <div className="flex flex-col gap-lg">
            {/* Step 1: Always-visible embed snippet & platform guides */}
            <Card padding="md">
                <CardHeader
                    actions={
                        <div className="flex items-center gap-xs">
                            <Badge tone={isUsingDefault ? 'neutral' : 'success'} size="sm">
                                {isUsingDefault ? 'Default URL' : 'Custom URL saved'}
                            </Badge>
                            <Button variant="outline" size="sm" onClick={() => void copy(snippet, `${PLATFORMS.find(p => p.id === platform)?.label ?? ''} snippet copied.`)}>
                                <Icons.Copy size={14} aria-hidden="true" /> Copy code
                            </Button>
                        </div>
                    }
                >
                    <CardTitle>Install script</CardTitle>
                    <CardDescription>
                        Copy the snippet for your website platform. It is always shown here so you can install right away.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-md">
                    <Tabs
                        variant="segment"
                        size="sm"
                        value={platform}
                        onChange={val => setPlatform(val as PlatformId)}
                        aria-label="Website platform"
                        items={PLATFORMS}
                    />
                    <p className="text-xs text-[var(--text-secondary)]">{PLATFORM_HINT[platform]}</p>
                    <pre className="overflow-x-auto rounded-lg bg-[var(--bg-primary)] p-md text-xs leading-relaxed text-[var(--text-primary)]">
                        <code>{snippet}</code>
                    </pre>
                    <div className="flex flex-wrap items-center gap-sm text-xs text-[var(--text-secondary)]">
                        <span>Organization ID:</span>
                        <code className="rounded-sm bg-[var(--bg-primary)] px-xs py-xs text-[var(--text-primary)]">{orgId}</code>
                        <Button variant="ghost" size="sm" onClick={() => void copy(orgId, 'Organization ID copied.')}>
                            <Icons.Copy size={12} aria-hidden="true" /> Copy ID
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {/* Step 2: Script URL override (self-host / CDN) */}
            <Card padding="md">
                <CardHeader>
                    <CardTitle>Hosted script URL</CardTitle>
                    <CardDescription>
                        Optional override if you host <code>embed.js</code> on your own domain or CDN (HTTPS or localhost ending in <code>.js</code>).
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-sm">
                    <div className="flex flex-wrap items-end gap-sm">
                        <div className="min-w-52 flex-1">
                            <Input
                                label="Script URL"
                                labelPosition="stacked"
                                type="url"
                                value={draftUrl}
                                disabled={readOnly || savingUrl}
                                placeholder={defaultEndpoint}
                                onChange={e => { setDraftUrl(e.target.value); setNotice(''); }}
                                onKeyDown={e => { if (e.key === 'Enter') void handleSaveUrl(); }}
                            />
                        </div>
                        <Button size="sm" disabled={!canSaveUrl} onClick={() => void handleSaveUrl()}>
                            Save URL
                        </Button>
                    </div>
                    {draftUrl.trim() && !parsedDraft && (
                        <p className="text-xs text-[var(--status-error)]">
                            Enter a valid HTTPS (or localhost HTTP) URL ending in .js with no query string.
                        </p>
                    )}
                </CardContent>
            </Card>

            {/* Step 3: Trusted / allowed domains (inline right inside Installation) */}
            <Card padding="md">
                <CardHeader actions={<Badge tone="neutral" size="sm">{studioConfig.behavior.allowedOrigins.length}</Badge>}>
                    <CardTitle>Trusted domains</CardTitle>
                    <CardDescription>
                        Only these website origins are allowed to load this widget (blocks unauthorized embedding and CORS misuse).
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-md">
                    <div className="flex flex-wrap gap-xs">
                        {studioConfig.behavior.allowedOrigins.map(origin => (
                            <Tag
                                key={origin}
                                onRemove={readOnly ? undefined : () => onPatchConfig(curr => {
                                    curr.behavior.allowedOrigins = curr.behavior.allowedOrigins.filter(item => item !== origin);
                                    return curr;
                                })}
                            >
                                {origin}
                            </Tag>
                        ))}
                        {studioConfig.behavior.allowedOrigins.length === 0 && (
                            <span className="text-xs text-[var(--text-muted)]">No trusted domains added yet.</span>
                        )}
                    </div>
                    {!readOnly && (
                        <div className="flex gap-sm">
                            <div className="flex-1">
                                <Input
                                    sizeVariant="sm"
                                    value={newOrigin}
                                    error={originError || undefined}
                                    placeholder="https://your-website.com"
                                    onChange={e => { setNewOrigin(e.target.value); setOriginError(''); }}
                                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addOrigin(); } }}
                                />
                            </div>
                            <Button variant="outline" size="sm" onClick={addOrigin} disabled={!newOrigin.trim()}>
                                Add domain
                            </Button>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Step 4: Non-blocking verification & checks */}
            <Card padding="md">
                <CardHeader
                    actions={
                        <div className="flex items-center gap-sm">
                            <Badge tone={checkStatus === 'ok' ? 'success' : checkStatus === 'warn' ? 'warning' : 'neutral'} size="sm">
                                {checkStatus === 'ok' ? 'Ready' : checkStatus === 'warn' ? 'Needs attention' : 'Not checked'}
                            </Badge>
                            <Button variant="outline" size="sm" onClick={runQuickCheck}>
                                Check setup
                            </Button>
                        </div>
                    }
                >
                    <CardTitle>Verify installation</CardTitle>
                    <CardDescription>
                        Verification never hides your snippet. Use these checks after pasting the script onto your site.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-sm">
                    <div className="flex flex-col gap-xs rounded-lg bg-[var(--bg-primary)] p-md text-xs text-[var(--text-secondary)]">
                        <div>1. Open your website in an Incognito window (to bypass cache).</div>
                        <div>2. Confirm the launcher button appears in your chosen corner.</div>
                        <div>3. Open browser DevTools → Console and verify no CORS or CSP errors appear for the script URL.</div>
                    </div>
                    {checkNote && (
                        <p role="status" className="text-xs text-[var(--text-secondary)]">{checkNote}</p>
                    )}
                </CardContent>
            </Card>

            {/* Advanced: JSON export */}
            <Card padding="md">
                <CardHeader
                    actions={
                        <Button variant="outline" size="sm" onClick={() => void copy(jsonExport, 'Configuration JSON copied.')}>
                            <Icons.Copy size={14} aria-hidden="true" /> Copy JSON
                        </Button>
                    }
                >
                    <CardTitle>Configuration export</CardTitle>
                    <CardDescription>Export your studio settings as JSON for self-hosted deployments.</CardDescription>
                </CardHeader>
                <CardContent>
                    <AccordionGroup
                        icon={<Icons.Code size={14} aria-hidden="true" />}
                        title="Configuration JSON"
                        count={`${Object.keys(studioConfig).length} groups`}
                        open={jsonOpen}
                        onToggle={() => setJsonOpen(open => !open)}
                    >
                        <pre className="max-h-72 overflow-auto rounded-md bg-[var(--bg-primary)] p-md text-xs text-[var(--text-primary)]">
                            <code>{jsonExport}</code>
                        </pre>
                    </AccordionGroup>
                </CardContent>
            </Card>

            {notice && <p role="status" className="text-sm text-[var(--text-secondary)]">{notice}</p>}
        </div>
    );
}
