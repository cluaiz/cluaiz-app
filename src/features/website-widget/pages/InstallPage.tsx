import { useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Badge, Tag } from '@cluaiz/ui/display';
import * as Icons from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { CodeBlock } from '@cluaiz/ui/markdown';
import { Tabs } from '@cluaiz/ui/navigation';
import { normalizeOrigin, normalizeScriptUrl, type WidgetStudioConfig } from '../studio/types';

type InstallMethod = 'script' | 'react' | 'nextjs';

const METHODS: Array<{ id: InstallMethod; label: string }> = [
    { id: 'script', label: 'Script' },
    { id: 'react', label: 'React' },
    { id: 'nextjs', label: 'Next.js' },
];

const METHOD_HINT: Record<InstallMethod, string> = {
    script: 'Paste before </body>. Works on HTML, WordPress, Shopify, Webflow, and Google Tag Manager.',
    react: 'Mount once inside your root App component (or add the script tag to index.html).',
    nextjs: 'Add inside app/layout.tsx so the widget loads without blocking initial paint.',
};

const escapeAttr = (value: string) =>
    value.replace(/[&"<>]/g, mark => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' })[mark]!);

function buildSnippet(method: InstallMethod, scriptHref: string, orgId: string): { lang: string; code: string } {
    const safeUrl = escapeAttr(scriptHref);
    const safeOrg = escapeAttr(orgId);
    if (method === 'react') {
        return {
            lang: 'tsx',
            code: `import { useEffect } from 'react';\n\nexport function CluaizWidget() {\n  useEffect(() => {\n    if (document.querySelector('script[data-org-id="${safeOrg}"]')) return;\n    const s = document.createElement('script');\n    s.src = '${safeUrl}';\n    s.dataset.orgId = '${safeOrg}';\n    s.defer = true;\n    document.body.appendChild(s);\n    return () => s.remove();\n  }, []);\n\n  return null;\n}`,
        };
    }
    if (method === 'nextjs') {
        return {
            lang: 'tsx',
            code: `import Script from 'next/script';\n\nexport default function RootLayout({ children }: { children: React.ReactNode }) {\n  return (\n    <html lang="en">\n      <body>\n        {children}\n        <Script\n          src="${safeUrl}"\n          data-org-id="${safeOrg}"\n          strategy="lazyOnload"\n        />\n      </body>\n    </html>\n  );\n}`,
        };
    }
    return {
        lang: 'html',
        code: `<script\n  src="${safeUrl}"\n  data-org-id="${safeOrg}"\n  defer>\n</script>`,
    };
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
    const [method, setMethod] = useState<InstallMethod>('script');
    const [draftUrl, setDraftUrl] = useState(scriptUrl);
    const [showCustomUrl, setShowCustomUrl] = useState(Boolean(scriptUrl));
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
    const { lang, code } = buildSnippet(method, effectiveScriptUrl, orgId);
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
            setCheckNote('Add at least one trusted domain below so your website is allowed to load the widget.');
            return;
        }
        if (!savedUrl) {
            setCheckStatus('warn');
            setCheckNote('Trusted domain is configured. Save your hosted HTTPS script URL when deployed and test in Incognito.');
            return;
        }
        setCheckStatus('ok');
        setCheckNote('Trusted domain and custom script URL are saved locally. Live heartbeat runs once the widget Engine extension is connected.');
    };

    return (
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-xl pb-2xl">
            {/* Install & import section — matches SDK showcase rhythm */}
            <section className="flex flex-col gap-md">
                <div className="flex flex-wrap items-center justify-between gap-md">
                    <div>
                        <h2 className="text-lg font-semibold text-[var(--text-primary)]">Install and import</h2>
                        <p className="mt-xs text-sm text-[var(--text-secondary)]">{METHOD_HINT[method]}</p>
                    </div>
                    <Tabs
                        variant="track"
                        size="sm"
                        value={method}
                        onChange={val => setMethod(val as InstallMethod)}
                        aria-label="Install method"
                        items={METHODS}
                    />
                </div>

                <CodeBlock language={lang} value={code} />

                <div className="flex flex-wrap items-center justify-between gap-md text-xs text-[var(--text-secondary)]">
                    <div className="flex items-center gap-xs">
                        <span>Organization ID:</span>
                        <code className="rounded-sm bg-[var(--bg-secondary)] px-xs py-xs text-[var(--text-primary)]">
                            {orgId}
                        </code>
                        <IconButton
                            size="xs"
                            aria-label="Copy organization ID"
                            title={copiedOrg ? 'Copied' : 'Copy organization ID'}
                            onClick={() => void copyOrgId()}
                        >
                            {copiedOrg ? <Icons.Check size={14} aria-hidden="true" /> : <Icons.Copy size={14} aria-hidden="true" />}
                        </IconButton>
                    </div>

                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowCustomUrl(v => !v)}
                    >
                        {showCustomUrl ? 'Hide custom URL' : 'Use custom script URL'}
                    </Button>
                </div>

                {showCustomUrl && (
                    <div className="flex flex-col gap-xs pt-xs">
                        <div className="flex items-end gap-sm">
                            <div className="min-w-0 flex-1">
                                <Input
                                    label="Hosted script URL"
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
                                Enter a valid HTTPS (or localhost HTTP) URL ending in .js.
                            </p>
                        )}
                    </div>
                )}
            </section>

            {/* Trusted domains */}
            <section className="flex flex-col gap-md border-t border-[var(--border-color)] pt-xl">
                <div className="flex items-center justify-between gap-md">
                    <div>
                        <h2 className="text-lg font-semibold text-[var(--text-primary)]">Trusted domains</h2>
                        <p className="mt-xs text-sm text-[var(--text-secondary)]">
                            Only listed website origins may load this widget.
                        </p>
                    </div>
                    <Badge tone="neutral" size="sm">{domains.length}</Badge>
                </div>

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
            </section>

            {/* Verification */}
            <section className="flex flex-col gap-sm border-t border-[var(--border-color)] pt-xl">
                <div className="flex flex-wrap items-center justify-between gap-md">
                    <div>
                        <h2 className="text-lg font-semibold text-[var(--text-primary)]">Verify installation</h2>
                        <p className="mt-xs text-sm text-[var(--text-secondary)]">
                            Open your site in Incognito, confirm the launcher appears, and check DevTools Console for errors.
                        </p>
                    </div>
                    <div className="flex items-center gap-sm">
                        <Badge tone={checkStatus === 'ok' ? 'success' : checkStatus === 'warn' ? 'warning' : 'neutral'} size="sm">
                            {checkStatus === 'ok' ? 'Ready' : checkStatus === 'warn' ? 'Needs attention' : 'Pending'}
                        </Badge>
                        <Button variant="outline" size="sm" onClick={runQuickCheck}>
                            Check setup
                        </Button>
                    </div>
                </div>
                {checkNote && <p role="status" className="text-sm text-[var(--text-secondary)]">{checkNote}</p>}
                {notice && <p role="status" className="text-sm text-[var(--text-secondary)]">{notice}</p>}
            </section>
        </div>
    );
}
