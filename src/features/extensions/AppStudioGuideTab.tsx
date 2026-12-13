import { useState } from 'react';
import * as Icons from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@cluaiz/ui/display';

interface GuideSection {
    id: string;
    title: string;
    subtitle: string;
    points: string[];
    codeLabel: string;
    code: string;
}

const GUIDE_SECTIONS: GuideSection[] = [
    {
        id: 'architecture',
        title: '1. How Cluaiz Apps Work',
        subtitle: 'Your app runs inside a sandboxed WebView. It never receives raw Engine tokens.',
        points: [
            'UI layer (@cluaiz/ui) renders buttons, cards, inputs, and syncs with the user theme.',
            'SDK layer (@cluaiz/extension-sdk) connects your frontend to the Cluaiz App host over a private bridge.',
            'Engine layer runs AI models, tools, MCP connectors, and audio only after the user approves permissions.',
        ],
        codeLabel: 'Connect and bind theme on mount',
        code: `import { cluaiz, bindExtensionTheme } from '@cluaiz/extension-sdk/guest';

const connection = await cluaiz.connect();
const unbind = bindExtensionTheme(connection.sdk.theme, document.documentElement);

// Always clean up when your component unmounts:
unbind();
cluaiz.close();`,
    },
    {
        id: 'ui-imports',
        title: '2. UI Components & Styling (@cluaiz/ui)',
        subtitle: 'Import shared controls and compiled CSS so your app matches Cluaiz light/dark themes.',
        points: [
            'Import @cluaiz/ui/styles.css once in your root entry file.',
            'Use Button, Card, Input, Tabs, and Dropdown directly — see the UI SDK tab for live previews.',
            'Never hardcode dark/light colors; CSS variables (--bg-primary, --text-primary, --accent-color) update automatically.',
        ],
        codeLabel: 'UI imports example',
        code: `import { Button, Card, CardContent, CardHeader, CardTitle, Input } from '@cluaiz/ui';
import '@cluaiz/ui/styles.css';

export function MyPanel() {
  return (
    <Card>
      <CardHeader><CardTitle>Quick Action</CardTitle></CardHeader>
      <CardContent className="space-y-md">
        <Input placeholder="Enter value..." />
        <Button>Run</Button>
      </CardContent>
    </Card>
  );
}`,
    },
    {
        id: 'engine-cep',
        title: '3. Engine Power & CEP Calls',
        subtitle: 'Use cluaiz.call() to invoke Engine capabilities (AI chat, tools, models, audio) safely.',
        points: [
            'Declare cep.call plus the Engine groups/scopes you need in your manifest.',
            'The desktop App stores the scoped Engine key in the OS credential store; guest code never sees it.',
            'Handle ExtensionBusyError (HTTP 429) gracefully if the Engine is busy with another chat.',
        ],
        codeLabel: 'Calling Engine over CEP',
        code: `import { cluaiz, ExtensionBusyError } from '@cluaiz/extension-sdk/guest';

await cluaiz.connect();

try {
  // List installed Engine skills
  const skills = await cluaiz.call('tools.list', { kind: 'skill' });
  console.log('Available skills:', skills);
} catch (err) {
  if (err instanceof ExtensionBusyError) {
    console.warn('Engine busy, retry after:', err.retryAfterSeconds);
  }
}`,
    },
    {
        id: 'storage',
        title: '4. Local App Storage',
        subtitle: 'Save per-extension settings and user state without setting up a backend.',
        points: [
            'cluaiz.app.storage.get(key) and set(key, value) persist JSON-safe data.',
            'Storage works in both the desktop App and browser preview hosts.',
            'Keep secrets out of local storage — Engine keys stay managed by the App.',
        ],
        codeLabel: 'Read and write extension storage',
        code: `import { cluaiz } from '@cluaiz/extension-sdk/guest';

await cluaiz.connect();
await cluaiz.app.storage.set('preferences', { compactMode: true });
const prefs = await cluaiz.app.storage.get('preferences');`,
    },
    {
        id: 'workflow',
        title: '5. Dev, Check, Build & Launch',
        subtitle: 'Follow the 4-step pipeline from local preview to an installable .tgz package.',
        points: [
            'npm run dev — opens a standalone loopback preview with theme controls.',
            'npm run check — validates manifest, TypeScript types, and strict declarations.',
            'npm run build && npm run pack — compiles assets and produces artifacts/*.tgz.',
            'Open the Build & Launch tab here to inspect SHA-256, approve permissions, and launch in Cluaiz.',
        ],
        codeLabel: 'Full build pipeline commands',
        code: `npm install
npm run dev     # Live preview while coding
npm run check   # Verify types and manifest
npm run build   # Build production bundle
npm run pack    # Create .tgz for App Studio`,
    },
];

/** Interactive developer guide explaining Cluaiz app architecture, UI imports, CEP, and Engine power. */
export function AppStudioGuideTab({ onOpenUiSdk, onOpenLaunch }: { onOpenUiSdk: () => void; onOpenLaunch: () => void }) {
    const [activeId, setActiveId] = useState(GUIDE_SECTIONS[0].id);
    const [copied, setCopied] = useState(false);
    const active = GUIDE_SECTIONS.find(s => s.id === activeId) ?? GUIDE_SECTIONS[0];

    function copyCode() {
        void navigator.clipboard.writeText(active.code);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    }

    return (
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 p-xl lg:flex-row">
            <aside className="w-full shrink-0 space-y-1.5 lg:w-64">
                <p className="px-sm pb-xs text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    Developer Guide
                </p>
                {GUIDE_SECTIONS.map(sec => (
                    <Button variant="bare"
                        key={sec.id}
                        type="button"
                        onClick={() => { setActiveId(sec.id); setCopied(false); }}
                        className={`flex w-full cursor-pointer items-center justify-between rounded-[var(--radius-md)] px-md py-sm text-left text-sm font-medium transition-colors ${
                            sec.id === active.id
                                ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                                : 'text-[var(--text-secondary)] hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)]'
                        }`}
                    >
                        <span className="truncate">{sec.title}</span>
                    </Button>
                ))}
                <div className="space-y-1.5 pt-lg">
                    <Button variant="outline" size="sm" className="w-full justify-start" onClick={onOpenUiSdk}>
                        Browse UI Components →
                    </Button>
                    <Button variant="outline" size="sm" className="w-full justify-start" onClick={onOpenLaunch}>
                        Build & Launch App →
                    </Button>
                </div>
            </aside>

            <div className="min-w-0 flex-1 space-y-lg">
                <Card>
                    <CardHeader>
                        <CardTitle>{active.title}</CardTitle>
                        <p className="text-sm text-[var(--text-secondary)]">{active.subtitle}</p>
                    </CardHeader>
                    <CardContent className="space-y-lg">
                        {active.id === 'architecture' && (
                            <div className="grid gap-sm rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)] p-md text-center text-sm sm:grid-cols-3">
                                <div className="rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-2.5">
                                    <strong className="block text-[var(--text-primary)]">1. Your Frontend</strong>
                                    <span className="text-[var(--text-muted)]">@cluaiz/ui + React</span>
                                </div>
                                <div className="rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-2.5">
                                    <strong className="block text-[var(--text-primary)]">2. Guest Bridge</strong>
                                    <span className="text-[var(--text-muted)]">@cluaiz/extension-sdk (CEP)</span>
                                </div>
                                <div className="rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-2.5">
                                    <strong className="block text-[var(--text-primary)]">3. Cluaiz Engine</strong>
                                    <span className="text-[var(--text-muted)]">Models · Tools · Storage</span>
                                </div>
                            </div>
                        )}

                        <ul className="space-y-sm text-sm text-[var(--text-secondary)]">
                            {active.points.map((pt, i) => (
                                <li key={i} className="flex items-start gap-sm">
                                    <span className="mt-xs h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-color)]" />
                                    <span>{pt}</span>
                                </li>
                            ))}
                        </ul>

                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-sm text-[var(--text-muted)]">
                                <span className="font-medium">{active.codeLabel}</span>
                                <Button size="sm" variant="ghost" onClick={copyCode} className="h-7 px-sm text-sm">
                                    {copied ? <><Icons.Check className="mr-xs h-3.5 w-3.5" />Copied</> : <><Icons.Copy className="mr-xs h-3.5 w-3.5" />Copy</>}
                                </Button>
                            </div>
                            <pre className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-tertiary)] p-md font-mono text-sm leading-relaxed">
                                <code>{active.code}</code>
                            </pre>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
