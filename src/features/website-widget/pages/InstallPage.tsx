import { useMemo, useRef, useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Badge, Card, Tag } from '@cluaiz/ui/display';
import { Lucide } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { CodeBlock } from '@cluaiz/ui/markdown';
import { Tabs } from '@cluaiz/ui/navigation';
import { MaterialIcon } from 'react-material-icon-theme';
import { embedAddresses, onlyThisComputer, readAddress, readWebsite, type EmbedAddresses } from '../server/addresses.ts';
import type { WidgetStudioConfig } from '../studio/types';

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

function buildSnippet(method: InstallMethod, widgetId: string, { script, server, frame }: EmbedAddresses): { lang: string; code: string } {
    const [id, src, serverUrl, frameUrl] = [widgetId, script, server, frame].map(escapeAttr);
    const attributes = [`src="${src}"`, `data-widget-id="${id}"`, `data-server-url="${serverUrl}"`, `data-frame-url="${frameUrl}"`];
    // The script reads its data-* values when it runs, so they are set before it is added
    const load = (doc: string, indent: string) => [
        `if (${doc}.querySelector('script[data-widget-id="${id}"]')) return;`,
        `const script = ${doc}.createElement('script');`,
        `script.src = '${src}';`,
        `script.setAttribute('data-widget-id', '${id}');`,
        `script.setAttribute('data-server-url', '${serverUrl}');`,
        `script.setAttribute('data-frame-url', '${frameUrl}');`,
        `${doc}.body.appendChild(script);`,
    ].map(line => indent + line);

    if (method === 'react') {
        return {
            lang: 'tsx',
            code: [
                "import { useEffect } from 'react';",
                '',
                '/** Mount once near your root App component. */',
                'export function CluaizWidget() {',
                '  useEffect(() => {',
                ...load('document', '    '),
                '  }, []);',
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
                ...attributes.map(one => `          ${one}`),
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
                ...load('document', '  '),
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
                ...load('this.doc', '    '),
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
                ...attributes.map(one => `    ${one}`),
                '    defer',
                '  ></script>',
                '  <?php',
                '});',
            ].join('\n'),
        };
    }
    return { lang: 'html', code: ['<script', ...attributes.map(one => `  ${one}`), '  defer>', '</script>'].join('\n') };
}

const DEV_ORIGINS = ['http://localhost:5173', 'http://localhost:3000'];

export function InstallPage({
    widgetId,
    saved,
    serverAddress,
    studioConfig,
    readOnly,
    onSaveServerAddress,
    onSaveOrigins,
}: {
    /** Null until the widget is on the server: there is no code for a website before that */
    widgetId: string | null;
    /** The server has everything that is shown here */
    saved: boolean;
    /** Where websites reach the server; empty when it is not known */
    serverAddress: string;
    studioConfig: WidgetStudioConfig;
    readOnly: boolean;
    onSaveServerAddress: (address: string) => void;
    onSaveOrigins: (origins: string[]) => void;
}) {
    const [method, setMethod] = useState<InstallMethod>('html');
    const local = !serverAddress || onlyThisComputer(serverAddress);
    const [typedAddress, setTypedAddress] = useState<string | null>(null);
    const [addressOpen, setAddressOpen] = useState(false);
    const [newOrigin, setNewOrigin] = useState('');
    const [originError, setOriginError] = useState('');
    const [copiedId, setCopiedId] = useState(false);
    const [snippetCopied, setSnippetCopied] = useState(false);
    const [copiedOrigin, setCopiedOrigin] = useState<string | null>(null);
    const [copiedProbe, setCopiedProbe] = useState(false);
    const [notice, setNotice] = useState('');
    const [checkStatus, setCheckStatus] = useState<'idle' | 'ok' | 'warn'>('idle');
    const [checkNote, setCheckNote] = useState('');
    const domainInputRef = useRef<HTMLInputElement>(null);

    const addressDraft = typedAddress ?? serverAddress;
    const readDraft = readAddress(addressDraft);
    const canSaveAddress = !readOnly && Boolean(readDraft.origin) && readDraft.origin !== serverAddress;
    const activeMeta = METHODS.find(m => m.id === method) ?? METHODS[0];
    const snippet = useMemo(() => widgetId && serverAddress ? buildSnippet(method, widgetId, embedAddresses(serverAddress, widgetId)) : null, [method, widgetId, serverAddress]);
    const tabItems = useMemo(
        () => METHODS.map(item => ({ id: item.id, label: item.label, icon: <MaterialIcon name={item.iconName} size={14} /> })),
        [],
    );
    const domains = studioConfig.behavior.allowedOrigins;
    const quickDevOrigins = DEV_ORIGINS.filter(origin => !domains.includes(origin));
    const probeCommand = `Boolean(document.querySelector('script[data-widget-id="${escapeAttr(widgetId ?? '')}"]'))`;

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

    const copyId = () => widgetId ? copyText(widgetId, () => {
        setCopiedId(true);
        window.setTimeout(() => setCopiedId(false), 1800);
    }) : undefined;

    const copySnippet = () => !snippet ? undefined : copyText(snippet.code, () => {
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

    const saveAddress = () => {
        if (!canSaveAddress || !readDraft.origin) return;
        onSaveServerAddress(readDraft.origin);
        setTypedAddress(null);
        setCheckStatus('idle');
        setCheckNote('');
    };

    const addOriginValue = (raw: string) => {
        const read = readWebsite(raw, domains, serverAddress);
        if (!read.origin) {
            setOriginError(read.problem ?? '');
            return;
        }
        setOriginError('');
        onSaveOrigins([...domains, read.origin]);
        setNewOrigin('');
    };

    const runQuickCheck = () => {
        const missing = !widgetId ? 'Create the widget first. The button is at the top of this page.'
            : domains.length === 0 ? 'Add your website above, so that the widget may open on it.'
            : !saved ? 'Press Save, so that the server has your last changes.'
            : local ? 'The server address works only on this computer. Enter the public address of your server above before you go live.'
            : '';
        setCheckStatus(missing ? 'warn' : 'ok');
        setCheckNote(missing || 'Your website and the server address are saved. Open your website to see the widget there.');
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
                    {snippet ? <CodeBlock language={snippet.lang} value={snippet.code} />
                        : <Card variant="plain" padding="lg"><p className="m-0 text-sm text-[var(--text-secondary)]">{widgetId ? 'Enter the address of your server below. Then the code for your website is here.' : 'The code for your website is here as soon as the widget is on your server.'}</p></Card>}
                </div>

                <div className="grid gap-md sm:grid-cols-2">
                    <button
                        type="button"
                        disabled={!widgetId}
                        onClick={() => void copyId()}
                        className="state-layer flex min-w-0 items-center gap-md rounded-lg bg-[var(--bg-secondary)] p-md text-left transition-colors"
                    >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                            {copiedId ? (
                                <Lucide.Check size={16} className="text-[var(--status-success)]" aria-hidden="true" />
                            ) : (
                                <Lucide.MessageSquare size={16} aria-hidden="true" />
                            )}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-xs">
                            <span className="text-xs text-[var(--text-muted)]">Widget ID</span>
                            <code className="truncate font-mono text-sm font-medium text-[var(--text-primary)]">
                                {widgetId ?? 'Not created yet'}
                            </code>
                        </span>
                        <Badge
                            tone={copiedId ? 'success' : 'neutral'}
                            size="sm"
                            icon={copiedId ? <Lucide.Check size={12} /> : <Lucide.Copy size={12} />}
                        >
                            {copiedId ? 'Copied' : 'Copy'}
                        </Badge>
                    </button>

                    <button
                        type="button"
                        aria-expanded={addressOpen}
                        onClick={() => setAddressOpen(v => !v)}
                        className="state-layer flex min-w-0 items-center gap-md rounded-lg bg-[var(--bg-secondary)] p-md text-left transition-colors"
                    >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                            <Lucide.Globe size={16} aria-hidden="true" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-xs">
                            <span className="text-xs text-[var(--text-muted)]">Server address</span>
                            <code className="truncate font-mono text-sm font-medium text-[var(--text-primary)]">
                                {serverAddress || 'Not known'}
                            </code>
                        </span>
                        <span className="flex shrink-0 items-center gap-xs">
                            <Badge tone={local ? 'warning' : 'neutral'} size="sm">
                                {local ? 'This computer' : 'Public'}
                            </Badge>
                            {addressOpen ? (
                                <Lucide.ChevronUp size={14} className="text-[var(--text-muted)]" aria-hidden="true" />
                            ) : (
                                <Lucide.ChevronDown size={14} className="text-[var(--text-muted)]" aria-hidden="true" />
                            )}
                        </span>
                    </button>
                </div>

                {addressOpen && (
                    <Card variant="plain" padding="md" className="gap-sm">
                        <div className="flex flex-wrap items-end gap-sm">
                            <div className="min-w-0 flex-1 basis-56">
                                <Input
                                    label="Address under which visitors reach your server"
                                    labelPosition="stacked"
                                    sizeVariant="sm"
                                    type="url"
                                    leftIcon={<Lucide.Globe size={14} aria-hidden="true" />}
                                    value={addressDraft}
                                    disabled={readOnly}
                                    error={typedAddress?.trim() ? readDraft.problem : undefined}
                                    placeholder="https://"
                                    onChange={e => { setTypedAddress(e.target.value); setNotice(''); }}
                                    onKeyDown={e => { if (e.key === 'Enter') saveAddress(); }}
                                />
                            </div>
                            <Button size="sm" disabled={!canSaveAddress} onClick={saveAddress}>Use this address</Button>
                        </div>
                        <p className="m-0 text-xs text-[var(--text-secondary)]">This changes only the code for your website. The App stays connected as it is.</p>
                    </Card>
                )}
                {snippet && local && <p className="m-0 text-sm text-[var(--text-secondary)]">With this server address the widget opens only on this computer. For your website, enter the public address of your server.</p>}
                {snippet && !local && serverAddress.startsWith('http://') && <p className="m-0 text-sm text-[var(--text-secondary)]">This address has no https. A website with https cannot load the widget from it.</p>}
            </section>

            <Card variant="plain" padding="lg" className="gap-md">
                <div className="flex flex-wrap items-start justify-between gap-md">
                    <div>
                        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Allowed websites</h3>
                        <p className="mt-xs text-sm text-[var(--text-secondary)]">
                            The widget opens only on these websites.
                        </p>
                    </div>
                    <Badge tone={domains.length > 0 ? 'success' : 'neutral'} size="sm" dot={domains.length > 0}>
                        {domains.length === 0 ? 'None yet' : `${domains.length} allowed`}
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
                                    aria-label="Address of your website"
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
                                Add website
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
                            <span>No website yet. Until you add one, the widget opens nowhere.</span>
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
                                        {isHttps ? 'HTTPS' : onlyThisComputer(origin) ? 'This computer' : 'HTTP'}
                                    </Badge>
                                    <IconButton
                                        size="xs"
                                        aria-label={`Copy ${origin}`}
                                        title={isCopied ? 'Copied' : 'Copy address'}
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
                                            title="Remove website"
                                            onClick={() => onSaveOrigins(domains.filter(item => item !== origin))}
                                        >
                                            <Lucide.Trash2 size={14} aria-hidden="true" />
                                        </IconButton>
                                    )}
                                </div>
                            );
                        })
                    )}
                    {serverAddress && (
                        <div className="flex min-w-0 flex-wrap items-center gap-sm px-sm py-xs text-sm text-[var(--text-secondary)]">
                            <Lucide.HardDrive size={14} aria-hidden="true" />
                            <code className="min-w-0 truncate font-mono text-sm text-[var(--text-primary)]">{serverAddress}</code>
                            <span className="min-w-0 flex-1 basis-48">Your server. It is always allowed, because the chat window is a page of it.</span>
                        </div>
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
                        disabled={!snippet}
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
                                {snippetCopied ? 'Copied. Paste it into your site.' : snippet ? 'Click to copy the code above.' : 'It is there when the widget is on your server.'}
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
                                    ? `${domains.length} website${domains.length === 1 ? '' : 's'} allowed.`
                                    : 'Add your website, so that the widget may open on it.'}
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
                                disabled={!widgetId}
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
