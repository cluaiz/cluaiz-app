import { useMemo, useRef, useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Badge, Card, Tag } from '@cluaiz/ui/display';
import { Lucide } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { CodeBlock } from '@cluaiz/ui/markdown';
import { Tabs } from '@cluaiz/ui/navigation';
import { MaterialIcon } from 'react-material-icon-theme';
import { normalizeOrigin, normalizeScriptUrl, type WidgetStudioConfig } from '../studio/types';

type InstallMethod = 'html' | 'react' | 'nextjs' | 'vue' | 'angular' | 'wordpress';

const METHODS: Array<{ id: InstallMethod; label: string; iconName: string; hint: string }> = [
    {
        id: 'html',
        label: 'HTML',
        iconName: 'html',
        hint: 'Paste before </body>. Works on plain HTML, Shopify, Webflow, Wix, and Google Tag Manager.',
    },
    {
        id: 'react',
        label: 'React',
        iconName: 'react_ts',
        hint: 'Drop this StrictMode-safe component into your app and mount <CluaizWidget /> once in App.tsx.',
    },
    {
        id: 'nextjs',
        label: 'Next.js',
        iconName: 'next',
        hint: 'Add inside app/layout.tsx so the widget loads after hydration without blocking paint.',
    },
    {
        id: 'vue',
        label: 'Vue',
        iconName: 'vue',
        hint: 'Save as CluaizWidget.vue and mount it once inside your root App.vue.',
    },
    {
        id: 'angular',
        label: 'Angular',
        iconName: 'angular',
        hint: 'Call this loader once inside your root AppComponent ngOnInit.',
    },
    {
        id: 'wordpress',
        label: 'WordPress',
        iconName: 'php',
        hint: 'Add to your child theme functions.php (or a Code Snippets plugin).',
    },
];

const escapeAttr = (value: string) =>
    value.replace(/[&"<>]/g, mark => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' })[mark]!);

function buildSnippet(method: InstallMethod, scriptHref: string, orgId: string): { lang: string; code: string } {
    const safeUrl = escapeAttr(scriptHref);
    const safeOrg = escapeAttr(orgId);
    const baseTag = `<script\n  src="${safeUrl}"\n  data-org-id="${safeOrg}"\n  defer>\n</script>`;

    if (method === 'react') {
        return {
            lang: 'tsx',
            code: [
                "import { useEffect } from 'react';",
                '',
                "const SCRIPT_ATTR = 'data-cluaiz-org';",
                '',
                'export interface CluaizWidgetProps {',
                '  orgId?: string;',
                '  scriptUrl?: string;',
                '}',
                '',
                '/**',
                ' * StrictMode-safe widget loader for React (Vite / CRA).',
                ' * Mount once near your root App component.',
                ' */',
                'export function CluaizWidget({',
                `  orgId = '${safeOrg}',`,
                `  scriptUrl = '${safeUrl}',`,
                '}: CluaizWidgetProps) {',
                '  useEffect(() => {',
                '    const selector = `script[${SCRIPT_ATTR}="${orgId}"]`;',
                '    if (document.querySelector(selector)) return;',
                '',
                "    const script = document.createElement('script');",
                '    script.src = scriptUrl;',
                '    script.async = true;',
                '    script.defer = true;',
                '    script.setAttribute(SCRIPT_ATTR, orgId);',
                '    script.dataset.orgId = orgId;',
                '    document.body.appendChild(script);',
                '  }, [orgId, scriptUrl]);',
                '',
                '  return null;',
                '}',
            ].join('\n'),
        };
    }
    if (method === 'nextjs') {
        return {
            lang: 'tsx',
            code: [
                "import Script from 'next/script';",
                '',
                'export default function RootLayout({ children }: { children: React.ReactNode }) {',
                '  return (',
                '    <html lang="en">',
                '      <body>',
                '        {children}',
                '        <Script',
                `          src="${safeUrl}"`,
                `          data-org-id="${safeOrg}"`,
                '          strategy="lazyOnload"',
                '        />',
                '      </body>',
                '    </html>',
                '  );',
                '}',
            ].join('\n'),
        };
    }
    if (method === 'vue') {
        return {
            lang: 'html',
            code: [
                '<script setup lang="ts">',
                "import { onMounted } from 'vue';",
                '',
                'onMounted(() => {',
                `  if (document.querySelector('script[data-cluaiz-org="${safeOrg}"]')) return;`,
                "  const script = document.createElement('script');",
                `  script.src = '${safeUrl}';`,
                '  script.async = true;',
                '  script.defer = true;',
                `  script.setAttribute('data-cluaiz-org', '${safeOrg}');`,
                `  script.dataset.orgId = '${safeOrg}';`,
                '  document.body.appendChild(script);',
                '});',
                '</script>',
                '',
                '<template></template>',
            ].join('\n'),
        };
    }
    if (method === 'angular') {
        return {
            lang: 'ts',
            code: [
                "import { Component, Inject, OnInit } from '@angular/core';",
                "import { DOCUMENT } from '@angular/common';",
                '',
                '@Component({',
                "  selector: 'app-root',",
                "  templateUrl: './app.component.html',",
                '})',
                'export class AppComponent implements OnInit {',
                '  constructor(@Inject(DOCUMENT) private doc: Document) {}',
                '',
                '  ngOnInit(): void {',
                `    if (this.doc.querySelector('script[data-cluaiz-org="${safeOrg}"]')) return;`,
                "    const script = this.doc.createElement('script');",
                `    script.src = '${safeUrl}';`,
                '    script.async = true;',
                '    script.defer = true;',
                `    script.setAttribute('data-cluaiz-org', '${safeOrg}');`,
                `    script.dataset['orgId'] = '${safeOrg}';`,
                '    this.doc.body.appendChild(script);',
                '  }',
                '}',
            ].join('\n'),
        };
    }
    if (method === 'wordpress') {
        return {
            lang: 'php',
            code: [
                '<?php',
                "add_action('wp_footer', function () {",
                '  ?>',
                '  <script',
                `    src="${safeUrl}"`,
                `    data-org-id="${safeOrg}"`,
                '    defer',
                '  ></script>',
                '  <?php',
                '});',
            ].join('\n'),
        };
    }
    return { lang: 'html', code: baseTag };
}

const DEV_ORIGINS = ['http://localhost:5173', 'http://localhost:3000'];

export function InstallPage({
    orgId,
    scriptUrl,
    engineBaseUrl,
    studioConfig,
    readOnly,
    onSaveScriptUrl,
    onSaveOrigins,
}: {
    orgId: string;
    scriptUrl: string;
    engineBaseUrl: string;
    studioConfig: WidgetStudioConfig;
    readOnly: boolean;
    onSaveScriptUrl: (url: string) => void | Promise<void>;
    onSaveOrigins: (origins: string[]) => void;
}) {
    const defaultEndpoint = `${(engineBaseUrl || 'https://your-engine-host').replace(/\/+$/, '')}/v1/widget/${encodeURIComponent(orgId)}/embed.js`;
    const [method, setMethod] = useState<InstallMethod>('html');
    const [draftUrl, setDraftUrl] = useState(scriptUrl);
    const [showCustomUrl, setShowCustomUrl] = useState(Boolean(scriptUrl));
    const [newOrigin, setNewOrigin] = useState('');
    const [originError, setOriginError] = useState('');
    const [savingUrl, setSavingUrl] = useState(false);
    const [copiedOrg, setCopiedOrg] = useState(false);
    const [snippetCopied, setSnippetCopied] = useState(false);
    const [copiedOrigin, setCopiedOrigin] = useState<string | null>(null);
    const [copiedProbe, setCopiedProbe] = useState(false);
    const [notice, setNotice] = useState('');
    const [checkStatus, setCheckStatus] = useState<'idle' | 'ok' | 'warn'>('idle');
    const [checkNote, setCheckNote] = useState('');
    const domainInputRef = useRef<HTMLInputElement>(null);

    const savedUrl = normalizeScriptUrl(scriptUrl);
    const parsedDraft = normalizeScriptUrl(draftUrl);
    const effectiveScriptUrl = savedUrl?.href ?? defaultEndpoint;
    const canSaveUrl = !readOnly && !savingUrl && Boolean(parsedDraft) && parsedDraft?.href !== scriptUrl;
    const activeMeta = METHODS.find(m => m.id === method) ?? METHODS[0];
    const { lang, code } = useMemo(() => buildSnippet(method, effectiveScriptUrl, orgId), [method, effectiveScriptUrl, orgId]);
    const tabItems = useMemo(
        () => METHODS.map(item => ({ id: item.id, label: item.label, icon: <MaterialIcon name={item.iconName} size={14} /> })),
        [],
    );
    const domains = studioConfig.behavior.allowedOrigins;
    const quickDevOrigins = DEV_ORIGINS.filter(origin => !domains.includes(origin));
    const probeCommand = `Boolean(document.querySelector('script[data-org-id="${escapeAttr(orgId)}"]'))`;

    const doneCount = Number(snippetCopied) + Number(domains.length > 0) + Number(checkStatus === 'ok');
    const progressPct = Math.round((doneCount / 3) * 100);

    const copyText = async (value: string, onDone: () => void) => {
        try {
            await navigator.clipboard.writeText(value);
            onDone();
        } catch {
            setNotice('Could not access clipboard.');
        }
    };

    const copyOrgId = () => copyText(orgId, () => {
        setCopiedOrg(true);
        window.setTimeout(() => setCopiedOrg(false), 1800);
    });

    const copySnippet = () => copyText(code, () => {
        setSnippetCopied(true);
        setNotice(`${activeMeta.label} snippet copied.`);
    });

    const copyOrigin = (origin: string) => copyText(origin, () => {
        setCopiedOrigin(origin);
        window.setTimeout(() => setCopiedOrigin(curr => (curr === origin ? null : curr)), 1600);
    });

    const copyProbe = () => copyText(probeCommand, () => {
        setCopiedProbe(true);
        window.setTimeout(() => setCopiedProbe(false), 1800);
    });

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

    const handleResetUrl = async () => {
        if (readOnly || savingUrl || !scriptUrl) return;
        setSavingUrl(true);
        try {
            await onSaveScriptUrl('');
            setDraftUrl('');
            setCheckStatus('idle');
            setCheckNote('');
            setNotice('Reverted to default script URL.');
        } catch {
            /* Workspace surfaces save error */
        } finally {
            setSavingUrl(false);
        }
    };

    const addOriginValue = (raw: string) => {
        const normalized = normalizeOrigin(raw);
        if (!normalized) {
            setOriginError('Enter a valid URL like https://example.com');
            return;
        }
        setOriginError('');
        if (!domains.includes(normalized)) {
            onSaveOrigins([...domains, normalized]);
        }
        setNewOrigin('');
    };

    const runQuickCheck = () => {
        if (domains.length === 0) {
            setCheckStatus('warn');
            setCheckNote('Add at least one trusted domain above so your website is allowed to load the widget.');
            return;
        }
        if (!savedUrl) {
            setCheckStatus('warn');
            setCheckNote('Trusted domain is saved. Add your hosted HTTPS script URL when deployed, then run the console check on your live site.');
            return;
        }
        setCheckStatus('ok');
        setCheckNote('Trusted domain and custom script URL are saved locally. Live heartbeat activates once the widget Engine extension connects.');
    };

    return (
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-lg pb-2xl">
            <section className="flex flex-col gap-md">
                <div>
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">Install and import</h2>
                    <p className="mt-xs text-sm text-[var(--text-secondary)]">{activeMeta.hint}</p>
                </div>

                <Tabs
                    variant="track"
                    size="sm"
                    value={method}
                    onChange={val => setMethod(val as InstallMethod)}
                    aria-label="Install platform"
                    items={tabItems}
                />

                <div
                    onClickCapture={event => {
                        const target = event.target as HTMLElement | null;
                        if (target?.closest('button[aria-label*="Copy" i], button[title*="Copy" i]')) {
                            setSnippetCopied(true);
                        }
                    }}
                >
                    <CodeBlock language={lang} value={code} />
                </div>

                <div className="grid gap-md sm:grid-cols-2">
                    <button
                        type="button"
                        onClick={() => void copyOrgId()}
                        className="state-layer flex min-w-0 items-center gap-md rounded-lg bg-[var(--bg-secondary)] p-md text-left transition-colors"
                    >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                            {copiedOrg ? (
                                <Lucide.Check size={16} className="text-[var(--status-success)]" aria-hidden="true" />
                            ) : (
                                <Lucide.ShieldCheck size={16} aria-hidden="true" />
                            )}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-xs">
                            <span className="text-xs text-[var(--text-muted)]">Organization ID</span>
                            <code className="truncate font-mono text-sm font-medium text-[var(--text-primary)]">
                                {orgId}
                            </code>
                        </span>
                        <Badge
                            tone={copiedOrg ? 'success' : 'neutral'}
                            size="sm"
                            icon={copiedOrg ? <Lucide.Check size={12} /> : <Lucide.Copy size={12} />}
                        >
                            {copiedOrg ? 'Copied' : 'Copy'}
                        </Badge>
                    </button>

                    <button
                        type="button"
                        aria-expanded={showCustomUrl}
                        onClick={() => setShowCustomUrl(v => !v)}
                        className="state-layer flex min-w-0 items-center gap-md rounded-lg bg-[var(--bg-secondary)] p-md text-left transition-colors"
                    >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                            <Lucide.Globe size={16} aria-hidden="true" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-xs">
                            <span className="text-xs text-[var(--text-muted)]">Script endpoint</span>
                            <code className="truncate font-mono text-sm font-medium text-[var(--text-primary)]">
                                {effectiveScriptUrl.replace(/^https?:\/\//, '')}
                            </code>
                        </span>
                        <span className="flex shrink-0 items-center gap-xs">
                            <Badge tone={savedUrl ? 'accent' : 'neutral'} size="sm">
                                {savedUrl ? 'Custom' : 'Default'}
                            </Badge>
                            {showCustomUrl ? (
                                <Lucide.ChevronUp size={14} className="text-[var(--text-muted)]" aria-hidden="true" />
                            ) : (
                                <Lucide.ChevronDown size={14} className="text-[var(--text-muted)]" aria-hidden="true" />
                            )}
                        </span>
                    </button>
                </div>

                {showCustomUrl && (
                    <Card variant="plain" padding="md" className="gap-sm">
                        <div className="flex flex-wrap items-end gap-sm">
                            <div className="min-w-0 flex-1">
                                <Input
                                    label="Hosted script URL"
                                    labelPosition="stacked"
                                    sizeVariant="sm"
                                    type="url"
                                    leftIcon={<Lucide.Globe size={14} aria-hidden="true" />}
                                    value={draftUrl}
                                    disabled={readOnly || savingUrl}
                                    placeholder={defaultEndpoint}
                                    onChange={e => { setDraftUrl(e.target.value); setNotice(''); }}
                                    onKeyDown={e => { if (e.key === 'Enter') void handleSaveUrl(); }}
                                />
                            </div>
                            {savedUrl && !readOnly && (
                                <Button variant="ghost" size="sm" disabled={savingUrl} onClick={() => void handleResetUrl()}>
                                    Reset default
                                </Button>
                            )}
                            <Button size="sm" disabled={!canSaveUrl} onClick={() => void handleSaveUrl()}>
                                {savingUrl ? 'Saving...' : 'Save URL'}
                            </Button>
                        </div>
                        {draftUrl.trim() && (
                            <p
                                className={`flex items-center gap-xs text-xs ${
                                    parsedDraft ? 'text-[var(--status-success)]' : 'text-[var(--status-error)]'
                                }`}
                            >
                                {parsedDraft ? (
                                    <Lucide.CheckCircle2 size={12} aria-hidden="true" />
                                ) : (
                                    <Lucide.AlertCircle size={12} aria-hidden="true" />
                                )}
                                <span>
                                    {parsedDraft
                                        ? 'Valid script URL ready to save.'
                                        : 'Enter a valid HTTPS (or localhost HTTP) URL ending in .js.'}
                                </span>
                            </p>
                        )}
                    </Card>
                )}
            </section>

            <Card variant="plain" padding="lg" className="gap-md">
                <div className="flex flex-wrap items-start justify-between gap-md">
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Trusted domains</h3>
                        <p className="mt-xs text-sm text-[var(--text-secondary)]">
                            Only listed website origins may load this widget.
                        </p>
                    </div>
                    <Badge tone={domains.length > 0 ? 'success' : 'neutral'} size="sm" dot={domains.length > 0}>
                        {domains.length === 0 ? '0 origins' : `${domains.length} allowed`}
                    </Badge>
                </div>

                {!readOnly && (
                    <div className="flex flex-col gap-sm">
                        <div className="flex items-start gap-sm">
                            <div className="min-w-0 flex-1">
                                <Input
                                    ref={domainInputRef}
                                    sizeVariant="sm"
                                    leftIcon={<Lucide.Globe size={14} aria-hidden="true" />}
                                    value={newOrigin}
                                    error={originError || undefined}
                                    placeholder="https://your-website.com"
                                    onChange={e => { setNewOrigin(e.target.value); setOriginError(''); }}
                                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addOriginValue(newOrigin); } }}
                                />
                            </div>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => addOriginValue(newOrigin)}
                                disabled={!newOrigin.trim()}
                            >
                                <Lucide.Plus size={14} aria-hidden="true" />
                                Add domain
                            </Button>
                        </div>

                        {quickDevOrigins.length > 0 && (
                            <div className="flex flex-wrap items-center gap-xs">
                                <span className="text-xs text-[var(--text-muted)]">Quick add for dev:</span>
                                {quickDevOrigins.map(origin => (
                                    <Tag
                                        key={origin}
                                        size="sm"
                                        icon={<Lucide.Plus size={12} />}
                                        onClick={() => addOriginValue(origin)}
                                    >
                                        {origin.replace('http://', '')}
                                    </Tag>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                <div className="flex flex-col gap-xs rounded-md bg-[var(--bg-tertiary)] p-xs">
                    {domains.length === 0 ? (
                        <div className="flex items-center gap-sm px-sm py-md text-sm text-[var(--text-muted)]">
                            <Lucide.Shield size={16} aria-hidden="true" />
                            <span>No domains added yet. Add your site origin to lock widget access.</span>
                        </div>
                    ) : (
                        domains.map(origin => {
                            const isHttps = origin.startsWith('https://');
                            const isCopied = copiedOrigin === origin;
                            return (
                                <div
                                    key={origin}
                                    className="state-layer flex min-w-0 items-center gap-sm rounded-sm px-sm py-xs transition-colors"
                                >
                                    <span
                                        className="h-2 w-2 shrink-0 rounded-full"
                                        style={{ backgroundColor: isHttps ? 'var(--status-success)' : 'var(--status-warning)' }}
                                        aria-hidden="true"
                                    />
                                    <code className="min-w-0 flex-1 truncate font-mono text-sm text-[var(--text-primary)]">
                                        {origin}
                                    </code>
                                    <Badge tone={isHttps ? 'success' : 'warning'} size="sm">
                                        {isHttps ? 'HTTPS' : 'Local'}
                                    </Badge>
                                    <IconButton
                                        size="xs"
                                        aria-label={`Copy ${origin}`}
                                        title={isCopied ? 'Copied' : 'Copy origin'}
                                        onClick={() => void copyOrigin(origin)}
                                    >
                                        {isCopied ? (
                                            <Lucide.Check size={14} className="text-[var(--status-success)]" aria-hidden="true" />
                                        ) : (
                                            <Lucide.Copy size={14} aria-hidden="true" />
                                        )}
                                    </IconButton>
                                    {!readOnly && (
                                        <IconButton
                                            size="xs"
                                            aria-label={`Remove ${origin}`}
                                            title="Remove origin"
                                            onClick={() => onSaveOrigins(domains.filter(item => item !== origin))}
                                        >
                                            <Lucide.Trash2 size={14} aria-hidden="true" />
                                        </IconButton>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            </Card>

            <Card variant="plain" padding="lg" className="gap-md">
                <div className="flex flex-wrap items-start justify-between gap-md">
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Setup checklist</h3>
                        <p className="mt-xs text-sm text-[var(--text-secondary)]">
                            Track each step before going live on your website.
                        </p>
                    </div>
                    <div className="flex items-center gap-sm">
                        <Badge tone={doneCount === 3 ? 'success' : 'neutral'} size="sm">
                            {doneCount} / 3 ready
                        </Badge>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={runQuickCheck}
                        >
                            <Lucide.RefreshCw size={14} aria-hidden="true" />
                            Check setup
                        </Button>
                    </div>
                </div>

                <div
                    className="h-1 w-full overflow-hidden rounded-full bg-[var(--bg-tertiary)]"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={3}
                    aria-valuenow={doneCount}
                >
                    <div
                        className="h-full rounded-full transition-all duration-slow ease-standard"
                        style={{
                            width: `${progressPct}%`,
                            backgroundColor: doneCount === 3 ? 'var(--status-success)' : 'var(--accent-color)',
                        }}
                    />
                </div>

                <div className="flex flex-col gap-xs">
                    <button
                        type="button"
                        onClick={() => void copySnippet()}
                        className="state-layer flex w-full items-center gap-md rounded-md bg-[var(--bg-tertiary)] px-md py-sm text-left transition-colors"
                    >
                        {snippetCopied ? (
                            <Lucide.CheckCircle2 size={16} className="shrink-0 text-[var(--status-success)]" aria-hidden="true" />
                        ) : (
                            <Lucide.Copy size={16} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                        )}
                        <span className="flex min-w-0 flex-1 flex-col">
                            <span className="text-sm font-medium text-[var(--text-primary)]">
                                1. Copy the {activeMeta.label} snippet
                            </span>
                            <span className="text-xs text-[var(--text-secondary)]">
                                {snippetCopied ? 'Copied to clipboard — paste it into your site.' : 'Click to copy the active install snippet.'}
                            </span>
                        </span>
                        <Badge tone={snippetCopied ? 'success' : 'neutral'} size="sm">
                            {snippetCopied ? 'Done' : 'Copy'}
                        </Badge>
                    </button>

                    <button
                        type="button"
                        onClick={() => domainInputRef.current?.focus()}
                        className="state-layer flex w-full items-center gap-md rounded-md bg-[var(--bg-tertiary)] px-md py-sm text-left transition-colors"
                    >
                        {domains.length > 0 ? (
                            <Lucide.CheckCircle2 size={16} className="shrink-0 text-[var(--status-success)]" aria-hidden="true" />
                        ) : (
                            <Lucide.Globe size={16} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                        )}
                        <span className="flex min-w-0 flex-1 flex-col">
                            <span className="text-sm font-medium text-[var(--text-primary)]">
                                2. Allow your website domain
                            </span>
                            <span className="text-xs text-[var(--text-secondary)]">
                                {domains.length > 0
                                    ? `${domains.length} trusted origin${domains.length === 1 ? '' : 's'} configured.`
                                    : 'Add at least one origin so CORS allows the widget.'}
                            </span>
                        </span>
                        <Badge tone={domains.length > 0 ? 'success' : 'neutral'} size="sm">
                            {domains.length > 0 ? 'Done' : 'Add'}
                        </Badge>
                    </button>

                    <div className="flex flex-col gap-sm rounded-md bg-[var(--bg-tertiary)] px-md py-sm">
                        <div className="flex items-center gap-md">
                            {checkStatus === 'ok' ? (
                                <Lucide.CheckCircle2 size={16} className="shrink-0 text-[var(--status-success)]" aria-hidden="true" />
                            ) : checkStatus === 'warn' ? (
                                <Lucide.AlertCircle size={16} className="shrink-0 text-[var(--status-warning)]" aria-hidden="true" />
                            ) : (
                                <Lucide.Terminal size={16} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                            )}
                            <span className="flex min-w-0 flex-1 flex-col">
                                <span className="text-sm font-medium text-[var(--text-primary)]">
                                    3. Verify in DevTools Console
                                </span>
                                <span className="text-xs text-[var(--text-secondary)]">
                                    {checkNote || 'Open your live site in Incognito and confirm the script tag is mounted.'}
                                </span>
                            </span>
                            <Badge
                                tone={checkStatus === 'ok' ? 'success' : checkStatus === 'warn' ? 'warning' : 'neutral'}
                                size="sm"
                            >
                                {checkStatus === 'ok' ? 'Ready' : checkStatus === 'warn' ? 'Attention' : 'Pending'}
                            </Badge>
                        </div>

                        <div className="flex items-center gap-sm rounded-sm bg-[var(--bg-secondary)] px-sm py-xs">
                            <Lucide.Terminal size={12} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                            <code className="min-w-0 flex-1 truncate font-mono text-xs text-[var(--text-secondary)]">
                                {probeCommand}
                            </code>
                            <IconButton
                                size="xs"
                                aria-label="Copy DevTools check command"
                                title={copiedProbe ? 'Copied' : 'Copy console check'}
                                onClick={() => void copyProbe()}
                            >
                                {copiedProbe ? (
                                    <Lucide.Check size={14} className="text-[var(--status-success)]" aria-hidden="true" />
                                ) : (
                                    <Lucide.Copy size={14} aria-hidden="true" />
                                )}
                            </IconButton>
                        </div>
                    </div>
                </div>

                {notice && <p role="status" className="text-xs text-[var(--text-secondary)]">{notice}</p>}
            </Card>
        </div>
    );
}
