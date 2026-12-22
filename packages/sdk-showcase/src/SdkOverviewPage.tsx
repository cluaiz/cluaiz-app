import { Card, CardContent, CardDescription, CardHeader, CardTitle, Badge } from '@cluaiz/ui/display';
import { Button } from '@cluaiz/ui/button';
import { CodeBlock } from '@cluaiz/ui/markdown';
import {
    Archive,
    ArrowUpRight,
    Box,
    Code2,
    Columns3,
    Cpu,
    Eye,
    Layers,
    MessageSquare,
    Palette,
    Plug,
    Smile,
    Sparkles,
    Terminal,
    Wand2,
} from '@cluaiz/ui/icon/lucide';
import { COMPONENT_DOCS } from './registry';
import { extensionCreateSteps } from '../../extension-devkit/src/createSteps';

export interface SdkOverviewPageProps {
    onOpenComponent: (id: string) => void;
    onOpenPanel?: (panel: 'app' | 'cep' | 'build') => void;
    cepCount?: number;
    allowedCepCount?: number;
    appSectionCount?: number;
}

interface PackageEntry {
    name: string;
    label: string;
    summary: string;
    install: string;
    icon: typeof Box;
    action: (props: SdkOverviewPageProps) => void;
}

const QUICKSTART_CLI = extensionCreateSteps('my-app', 'author.myapp');

const QUICKSTART_CODE = `import { bootstrapExtension, bindExtensionTheme } from '@cluaiz/connect';
import { createCepClient } from '@cluaiz/cep';
import { Button } from '@cluaiz/ui/button';

const conn = await bootstrapExtension();
if (conn) {
  bindExtensionTheme(conn.sdk.theme, document.documentElement);
  const cep = createCepClient(conn.sdk);
  const automations = await cep.automations.list();
  console.log('Available automations:', automations);
}`;

const PACKAGES: PackageEntry[] = [
    {
        name: '@cluaiz/ui',
        label: 'Base UI & Theme',
        summary: 'Theme tokens, buttons, inputs, choices, dropdowns, dialogs, layout, tabs, and feedback.',
        install: 'npm i @cluaiz/ui',
        icon: Layers,
        action: p => p.onOpenComponent('button'),
    },
    {
        name: '@cluaiz/icon',
        label: 'Icons',
        summary: 'Named animated icons, static Lucide namespace, ToolIcon, and LogoMark.',
        install: 'npm i @cluaiz/icon',
        icon: Sparkles,
        action: p => p.onOpenComponent('icon'),
    },
    {
        name: '@cluaiz/emoji',
        label: 'Emoji',
        summary: 'EmojiPicker, AnimatedEmoji, LottieEmoji, and EmojiMeta.',
        install: 'npm i @cluaiz/emoji',
        icon: Smile,
        action: p => p.onOpenComponent('lottie-emoji'),
    },
    {
        name: '@cluaiz/picker',
        label: 'Pickers',
        summary: 'Icon, icon+emoji, and color pickers with popover trigger buttons.',
        install: 'npm i @cluaiz/picker',
        icon: Wand2,
        action: p => p.onOpenComponent('color-picker'),
    },
    {
        name: '@cluaiz/editor',
        label: 'Code Editor',
        summary: 'Monaco-based CodeEditor with diff mode, language detection, and Cluaiz themes.',
        install: 'npm i @cluaiz/editor',
        icon: Code2,
        action: p => p.onOpenComponent('code-editor'),
    },
    {
        name: '@cluaiz/content',
        label: 'Content Blocks',
        summary: 'MarkdownRenderer, CodeBlock, MermaidDiagram, RichHoverCard, and ContextChip.',
        install: 'npm i @cluaiz/content',
        icon: Box,
        action: p => p.onOpenComponent('code-block'),
    },
    {
        name: '@cluaiz/preview',
        label: 'File Preview',
        summary: 'All-in-one FilePreview for images (zoom/pan), video, audio, PDF, markdown, and binary files.',
        install: 'npm i @cluaiz/preview',
        icon: Eye,
        action: p => p.onOpenComponent('file-preview'),
    },
    {
        name: '@cluaiz/file',
        label: 'File Helpers',
        summary: 'Virtualized tree flattening and viewport window helpers for large project folders.',
        install: 'npm i @cluaiz/file',
        icon: Columns3,
        action: p => (p.onOpenPanel ? p.onOpenPanel('build') : p.onOpenComponent('file-preview')),
    },
    {
        name: '@cluaiz/chat',
        label: 'Chat Window',
        summary: 'Full ChatWindow, composer, audio deck, menus, and streaming chat hooks.',
        install: 'npm i @cluaiz/chat',
        icon: MessageSquare,
        action: p => p.onOpenComponent('chat-window'),
    },
    {
        name: '@cluaiz/connect',
        label: 'App Connection',
        summary: 'Host bridge for theme sync, storage, AI, audio, chats, toast, clipboard, and safe file dialogs.',
        install: 'npm i @cluaiz/connect',
        icon: Plug,
        action: p => (p.onOpenPanel ? p.onOpenPanel('app') : p.onOpenComponent('foundations-colors')),
    },
    {
        name: '@cluaiz/cep',
        label: 'Engine CEP Client',
        summary: 'Zero-dependency typed client for Engine v0.3.0 methods, including existing automations.',
        install: 'npm i @cluaiz/cep',
        icon: Cpu,
        action: p => (p.onOpenPanel ? p.onOpenPanel('cep') : p.onOpenComponent('foundations-colors')),
    },
];

/**
 * Shared Cluaiz App SDK overview landing page rendered by both the Desktop App
 * and cluaiz.com (/docs/cluaiz-app/sdk).
 */
export function SdkOverviewPage(props: SdkOverviewPageProps) {
    const {
        onOpenComponent,
        onOpenPanel,
        cepCount = 177,
        allowedCepCount = 141,
        appSectionCount = 9,
    } = props;

    const stats = [
        { label: 'SDK Packages', value: String(PACKAGES.length), detail: 'Focused, tree-shakable packages' },
        { label: 'UI & Token Docs', value: String(COMPONENT_DOCS.length), detail: 'Interactive previews & copyable code' },
        { label: 'App Host Sections', value: String(appSectionCount), detail: 'Scoped capabilities over @cluaiz/connect' },
        { label: 'CEP Methods', value: String(cepCount), detail: `${allowedCepCount} allowed for extensions` },
    ];

    const quickLinks = [
        { title: 'UI Components', desc: 'Explore buttons, inputs, dropdowns, dialogs, layout, and tabs.', icon: Layers, action: () => onOpenComponent('button') },
        { title: 'Foundations & Theme', desc: 'Colors, spacing, radius, borders, motion, and typography tokens.', icon: Palette, action: () => onOpenComponent('foundations-colors') },
        { title: 'App Host APIs', desc: 'Storage, AI, audio, chat handles, notifications, clipboard, and dialogs.', icon: Plug, action: () => (onOpenPanel ? onOpenPanel('app') : onOpenComponent('foundations-colors')) },
        { title: 'Engine CEP Reference', desc: 'Inspect every allowed and locked Engine method with typed snippets.', icon: Cpu, action: () => (onOpenPanel ? onOpenPanel('cep') : onOpenComponent('foundations-colors')) },
        { title: 'Chat Window', desc: 'Reuse the full App chat UI with sample data or your live model.', icon: MessageSquare, action: () => onOpenComponent('chat-window') },
        { title: 'Build & Import', desc: 'Check, build, pack, and import a local extension package.', icon: Archive, action: () => (onOpenPanel ? onOpenPanel('build') : onOpenComponent('file-preview')) },
    ];

    return (
        <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-xl px-[var(--sc-s3)] py-[var(--sc-s6)] sm:gap-2xl sm:px-[var(--sc-s6)] sm:py-[var(--sc-s8)] lg:px-[var(--sc-s8)]">
            <header className="flex min-w-0 flex-col gap-md">
                <div className="flex flex-wrap items-center gap-sm">
                    <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">Cluaiz App SDK</h1>
                    <Badge tone="accent">11 Packages</Badge>
                </div>
                <p className="max-w-3xl text-base leading-relaxed text-[var(--text-secondary)]">
                    Build extensions and apps on Cluaiz using the same UI components, theme tokens, safe App host APIs, and typed Engine CEP client that power the App itself. Pick any section from the sidebar or start from the guide below.
                </p>
                <div className="flex flex-wrap items-center gap-sm pt-xs">
                    <Button variant="default" size="sm" onClick={() => onOpenComponent('button')}>
                        Browse Components
                        <ArrowUpRight size={14} className="ml-1.5" />
                    </Button>
                    {onOpenPanel && (
                        <>
                            <Button variant="secondary" size="sm" onClick={() => onOpenPanel('app')}>
                                App Host APIs
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => onOpenPanel('cep')}>
                                Explore CEP
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => onOpenPanel('build')}>
                                Build &amp; Import
                            </Button>
                        </>
                    )}
                </div>
            </header>

            <section className="grid min-w-0 grid-cols-1 gap-md sm:grid-cols-2 lg:grid-cols-4">
                {stats.map(stat => (
                    <Card key={stat.label} variant="outlined" padding="md">
                        <div className="flex min-w-0 flex-col gap-xs">
                            <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">{stat.label}</span>
                            <span className="text-2xl font-semibold text-[var(--text-primary)] tabular-nums">{stat.value}</span>
                            <span className="text-xs text-[var(--text-secondary)]">{stat.detail}</span>
                        </div>
                    </Card>
                ))}
            </section>

            <section className="grid min-w-0 grid-cols-1 gap-lg lg:grid-cols-2">
                <Card variant="outlined" padding="md">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-sm text-base">
                            <Terminal size={16} className="shrink-0 text-[var(--accent-color)]" />
                            1. Create &amp; run a project
                        </CardTitle>
                        <CardDescription>Scaffold a new extension with the devkit CLI, install dependencies, and preview it locally.</CardDescription>
                    </CardHeader>
                    <CardContent className="min-w-0 overflow-x-auto">
                        <div className="sc-code"><CodeBlock language="bash" value={QUICKSTART_CLI} /></div>
                    </CardContent>
                </Card>

                <Card variant="outlined" padding="md">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-sm text-base">
                            <Plug size={16} className="shrink-0 text-[var(--accent-color)]" />
                            2. Connect to App &amp; call CEP
                        </CardTitle>
                        <CardDescription>Sync theme, connect over @cluaiz/connect, and list or run existing App automations via @cluaiz/cep.</CardDescription>
                    </CardHeader>
                    <CardContent className="min-w-0 overflow-x-auto">
                        <div className="sc-code"><CodeBlock language="tsx" value={QUICKSTART_CODE} /></div>
                    </CardContent>
                </Card>
            </section>

            <section className="flex min-w-0 flex-col gap-md">
                <div>
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">Start exploring</h2>
                    <p className="text-sm text-[var(--text-secondary)]">Jump directly into components, theme foundations, host APIs, or the Engine protocol.</p>
                </div>
                <div className="grid min-w-0 grid-cols-1 gap-md sm:grid-cols-2 lg:grid-cols-3">
                    {quickLinks.map(item => {
                        const Icon = item.icon;
                        return (
                            <Card key={item.title} interactive variant="outlined" padding="md" onClick={item.action}>
                                <div className="flex min-w-0 flex-col gap-sm">
                                    <div className="flex items-center justify-between">
                                        <Icon size={18} className="shrink-0 text-[var(--accent-color)]" />
                                        <ArrowUpRight size={14} className="shrink-0 text-[var(--text-muted)]" />
                                    </div>
                                    <div className="flex min-w-0 flex-col gap-xs">
                                        <span className="text-sm font-semibold text-[var(--text-primary)]">{item.title}</span>
                                        <span className="text-xs leading-relaxed text-[var(--text-secondary)]">{item.desc}</span>
                                    </div>
                                </div>
                            </Card>
                        );
                    })}
                </div>
            </section>

            <section className="flex min-w-0 flex-col gap-md">
                <div>
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">Packages</h2>
                    <p className="text-sm text-[var(--text-secondary)]">
                        Install only the packages your project uses. Existing App automations are accessed through <code className="font-mono text-xs text-[var(--text-primary)]">@cluaiz/cep</code> (<code className="font-mono text-xs text-[var(--text-primary)]">automations.*</code>), so extensions never need to rebuild the workflow canvas.
                    </p>
                </div>
                <div className="grid min-w-0 grid-cols-1 gap-md sm:grid-cols-2 xl:grid-cols-3">
                    {PACKAGES.map(pkg => {
                        const Icon = pkg.icon;
                        return (
                            <Card key={pkg.name} interactive variant="outlined" padding="md" onClick={() => pkg.action(props)}>
                                <div className="flex h-full min-w-0 flex-col justify-between gap-md">
                                    <div className="flex min-w-0 flex-col gap-sm">
                                        <div className="flex min-w-0 items-center gap-sm">
                                            <Icon size={16} className="shrink-0 text-[var(--accent-color)]" />
                                            <code className="truncate font-mono text-sm font-semibold text-[var(--text-primary)]">{pkg.name}</code>
                                        </div>
                                        <span className="text-xs font-medium text-[var(--text-muted)]">{pkg.label}</span>
                                        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{pkg.summary}</p>
                                    </div>
                                    <div className="overflow-x-auto rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] px-sm py-xs font-mono text-xs text-[var(--text-secondary)]">
                                        {pkg.install}
                                    </div>
                                </div>
                            </Card>
                        );
                    })}
                </div>
            </section>
        </div>
    );
}
