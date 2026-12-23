import { useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Tag } from '@cluaiz/ui/display';
import * as Icons from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { CodeBlock } from '@cluaiz/ui/markdown';
import { Tabs } from '@cluaiz/ui/navigation';
import { normalizeOrigin, normalizeScriptUrl, type WidgetStudioConfig } from '../studio/types';

type SnippetMode = 'html' | 'nextjs';

const escapeAttr = (value: string) =>
    value.replace(/[&"<>]/g, mark => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' })[mark]!);

function buildSnippet(mode: SnippetMode, scriptHref: string, orgId: string): string {
    const safeUrl = escapeAttr(scriptHref);
    const safeOrg = escapeAttr(orgId);
    if (mode === 'nextjs') {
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
    const [mode, setMode] = useState<SnippetMode>('html');
    const [draftUrl, setDraftUrl] = useState(scriptUrl);
    const [newOrigin, setNewOrigin] = useState('');
    const [originError, setOriginError] = useState('');
    const [savingUrl, setSavingUrl] = useState(false);
    const [copiedOrg, setCopiedOrg] = useState(false);
    const [notice, setNotice] = useState('');
    const [checkStatus, setCheckStatus] = useState<'idle' | 'ok' | 'warn'>('idle');
    const [checkNote, setCheckNote] = useState('');

    const savedUrl = normalizeScriptUrl(scriptUrl);
    const parsedDraft = normalizeScriptUrl(draftUrl);
    const effectiveScriptUrl = savedUrl?.href ?? defaultEndpoint;
    const canSaveUrl = !readOnly && !savingUrl && Boolean(parsedDraft) && parsedDraft?.href !== scriptUrl;
    const snippet = buildSnippet(mode, effectiveScriptUrl, orgId);
    const domains = studioConfig.behavior.allowedOrigins;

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
            setNotice('Custom script URL saved.');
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
        if (domains.length === 0) {
            setCheckStatus('warn');
            setCheckNote('Add at least one trusted domain in step 1 so your site is allowed to load the widget.');
            return;
        }
        if (!savedUrl) {
            setCheckStatus('warn');
            setCheckNote('Trusted domain is set. When you host embed.js publicly, save its HTTPS URL below and test in Incognito.');
            return;
        }
        setCheckStatus('ok');
        setCheckNote('Trusted domain and custom script URL are saved locally. Live heartbeat runs once the widget Engine extension is connected.');
    };

    return (
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-lg pb-2xl">
            {/* Step 1: Embed script (always visible, crisp full-width CodeBlock) */}
            <Card padding="lg">
                <CardHeader
                    actions={
                        <Tabs
                            variant="segment"
                            size="sm"
                            value={mode}
                            onChange={val => setMode(val as SnippetMode)}
                            aria-label="Snippet format"
                            items={[
                                { id: 'html', label: 'HTML' },
                                { id: 'nextjs', label: 'Next.js' },
                            ]}
                        />
                    }
                >
                    <CardTitle>Paste embed script</CardTitle>
                    <CardDescription>
                        {mode === 'nextjs'
                            ? 'Add this inside app/layout.tsx so the widget loads without blocking initial paint.'
                            : 'Paste before </body>. Works on plain HTML, React, WordPress, Shopify, Webflow, and GTM.'}
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-lg">
                    <CodeBlock language={mode === 'nextjs' ? 'tsx' : 'html'} value={snippet} />

                    <div className="grid gap-md md:grid-cols-[minmax(0,1fr)_16rem]">
                        <div className="flex items-end gap-sm">
                            <div className="min-w-0 flex-1">
                                <Input
                                    label="Custom script URL (optional)"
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

                        <div className="flex items-end gap-sm">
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
                    </div>

                    {draftUrl.trim() && !parsedDraft && (
                        <p className="text-xs text-[var(--status-error)]">
                            Enter a valid HTTPS (or localhost HTTP) URL ending in .js with no query string.
                        </p>
                    )}
                </CardContent>
            </Card>

            {/* Step 2: Trusted domains */}
            <Card padding="lg">
                <CardHeader actions={<Badge tone="neutral" size="sm">{domains.length} domains</Badge>}>
                    <CardTitle>Trusted domains</CardTitle>
                    <CardDescription>
                        Only these website origins may load this widget. Blocks unauthorized embedding.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-md">
                    {!readOnly && (
                        <div className="flex items-start gap-sm">
                            <div className="min-w-0 flex-1">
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
                    {domains.length > 0 && (
                        <div className="flex flex-wrap gap-xs">
                            {domains.map(origin => (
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
                    )}
                </CardContent>
            </Card>

            {/* Step 3: Verify */}
            <Card padding="lg">
                <CardHeader
                    actions={
                        <div className="flex items-center gap-sm">
                            <Badge tone={checkStatus === 'ok' ? 'success' : checkStatus === 'warn' ? 'warning' : 'neutral'} size="sm">
                                {checkStatus === 'ok' ? 'Ready' : checkStatus === 'warn' ? 'Needs attention' : 'Pending'}
                            </Badge>
                            <Button variant="outline" size="sm" onClick={runQuickCheck}>
                                Check setup
                            </Button>
                        </div>
                    }
                >
                    <CardTitle>Verify installation</CardTitle>
                    <CardDescription>
                        Open your site in Incognito, confirm the launcher appears, and check DevTools Console for errors.
                    </CardDescription>
                </CardHeader>
                {checkNote && (
                    <CardContent>
                        <p role="status" className="text-sm text-[var(--text-secondary)]">{checkNote}</p>
                    </CardContent>
                )}
            </Card>

            {notice && <p role="status" className="text-sm text-[var(--text-secondary)]">{notice}</p>}
        </div>
    );
}
