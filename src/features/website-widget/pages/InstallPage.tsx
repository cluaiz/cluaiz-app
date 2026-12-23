import { useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { AccordionGroup, Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Tag } from '@cluaiz/ui/display';
import * as Icons from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { CodeBlock } from '@cluaiz/ui/markdown';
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
    html: 'Paste right before the closing </body> tag on your website.',
    react: 'Paste into your app index.html before the closing </body> tag.',
    nextjs: 'Add inside app/layout.tsx so it loads without blocking paint.',
    wordpress: 'Paste into a Header & Footer plugin or your active theme footer.php.',
    shopify: 'In Shopify Admin → Themes → Edit code, paste in theme.liquid before </body>.',
    gtm: 'Create a Custom HTML tag in GTM, trigger on All Pages, then Publish.',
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
    const [copiedOrg, setCopiedOrg] = useState(false);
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
    const codeLanguage = platform === 'nextjs' ? 'tsx' : 'html';
    const jsonExport = JSON.stringify(studioConfig, null, 2);

    const copyOrgId = async () => {
        try {
            await navigator.clipboard.writeText(orgId);
            setCopiedOrg(true);
            window.setTimeout(() => setCopiedOrg(false), 1800);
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
            setCheckNote('Using the default script URL. Save your hosted HTTPS URL when deployed, then check your site in Incognito.');
            return;
        }
        if (studioConfig.behavior.allowedOrigins.length === 0) {
            setCheckStatus('warn');
            setCheckNote('Script URL saved. Add at least one trusted domain so your website is allowed to load the widget.');
            return;
        }
        setCheckStatus('ok');
        setCheckNote('Script URL and trusted domain are configured locally. Live heartbeat checks require the widget Engine extension.');
    };

    return (
        <div className="grid items-start gap-lg pb-2xl lg:grid-cols-[minmax(0,1fr)_22rem]">
            {/* Primary column: SDK CodeBlock & JSON export */}
            <div className="flex min-w-0 flex-col gap-lg">
                <Card padding="md">
                    <CardHeader
                        actions={
                            <Badge tone={isUsingDefault ? 'neutral' : 'success'} size="sm">
                                {isUsingDefault ? 'Default URL' : 'Custom URL'}
                            </Badge>
                        }
                    >
                        <CardTitle>Install script</CardTitle>
                        <CardDescription>
                            Copy the snippet below into your website. It always stays visible here.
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
                        <CodeBlock language={codeLanguage} value={snippet} />
                        <div className="flex items-end gap-sm pt-xs">
                            <div className="min-w-0 flex-1">
                                <Input
                                    label="Organization ID"
                                    labelPosition="stacked"
                                    sizeVariant="sm"
                                    value={orgId}
                                    readOnly
                                />
                            </div>
                            <IconButton
                                size="sm"
                                aria-label="Copy organization ID"
                                title={copiedOrg ? 'Copied' : 'Copy organization ID'}
                                onClick={() => void copyOrgId()}
                            >
                                {copiedOrg ? <Icons.Check size={14} aria-hidden="true" /> : <Icons.Copy size={14} aria-hidden="true" />}
                            </IconButton>
                        </div>
                    </CardContent>
                </Card>

                <Card padding="md">
                    <CardContent>
                        <AccordionGroup
                            icon={<Icons.Code size={14} aria-hidden="true" />}
                            title="Configuration JSON"
                            count={`${Object.keys(studioConfig).length} groups`}
                            open={jsonOpen}
                            onToggle={() => setJsonOpen(open => !open)}
                        >
                            <CodeBlock language="json" value={jsonExport} />
                        </AccordionGroup>
                    </CardContent>
                </Card>

                {notice && <p role="status" className="text-sm text-[var(--text-secondary)]">{notice}</p>}
            </div>

            {/* Secondary column: URL override, trusted domains, verification */}
            <div className="flex min-w-0 flex-col gap-lg">
                <Card padding="md">
                    <CardHeader>
                        <CardTitle>Hosted script URL</CardTitle>
                        <CardDescription>
                            Optional override for your own domain or CDN (<code>.js</code>).
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-sm">
                        <div className="flex items-end gap-sm">
                            <div className="min-w-0 flex-1">
                                <Input
                                    label="Script URL"
                                    labelPosition="stacked"
                                    sizeVariant="sm"
                                    type="url"
                                    value={draftUrl}
                                    disabled={readOnly || savingUrl}
                                    placeholder={defaultEndpoint}
                                    onChange={e => { setDraftUrl(e.target.value); setNotice(''); }}
                                    onKeyDown={e => { if (e.key === 'Enter') void handleSaveUrl(); }}
                                />
                            </div>
                            <Button size="sm" disabled={!canSaveUrl} onClick={() => void handleSaveUrl()}>
                                Save
                            </Button>
                        </div>
                        {draftUrl.trim() && !parsedDraft && (
                            <p className="text-xs text-[var(--status-error)]">
                                Use a valid HTTPS (or localhost HTTP) URL ending in .js.
                            </p>
                        )}
                    </CardContent>
                </Card>

                <Card padding="md">
                    <CardHeader actions={<Badge tone="neutral" size="sm">{studioConfig.behavior.allowedOrigins.length}</Badge>}>
                        <CardTitle>Trusted domains</CardTitle>
                        <CardDescription>
                            Restrict which origins can load this widget.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-md">
                        {studioConfig.behavior.allowedOrigins.length > 0 ? (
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
                            </div>
                        ) : (
                            <p className="text-xs text-[var(--text-muted)]">No trusted domains added yet.</p>
                        )}
                        {!readOnly && (
                            <div className="flex items-start gap-sm">
                                <div className="min-w-0 flex-1">
                                    <Input
                                        sizeVariant="sm"
                                        value={newOrigin}
                                        error={originError || undefined}
                                        placeholder="https://your-site.com"
                                        onChange={e => { setNewOrigin(e.target.value); setOriginError(''); }}
                                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addOrigin(); } }}
                                    />
                                </div>
                                <Button variant="outline" size="sm" onClick={addOrigin} disabled={!newOrigin.trim()}>
                                    Add
                                </Button>
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Card padding="md">
                    <CardHeader
                        actions={
                            <Badge tone={checkStatus === 'ok' ? 'success' : checkStatus === 'warn' ? 'warning' : 'neutral'} size="sm">
                                {checkStatus === 'ok' ? 'Ready' : checkStatus === 'warn' ? 'Check' : 'Pending'}
                            </Badge>
                        }
                    >
                        <CardTitle>Verify setup</CardTitle>
                        <CardDescription>
                            Run after pasting the snippet onto your site.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-md">
                        <ol className="flex flex-col gap-xs text-xs text-[var(--text-secondary)]">
                            <li>1. Open your website in an Incognito window.</li>
                            <li>2. Confirm the launcher appears in your chosen corner.</li>
                            <li>3. Check DevTools Console for CORS or CSP errors.</li>
                        </ol>
                        <Button variant="outline" size="sm" className="w-full justify-center" onClick={runQuickCheck}>
                            Check setup
                        </Button>
                        {checkNote && (
                            <p role="status" className="text-xs text-[var(--text-secondary)]">{checkNote}</p>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
