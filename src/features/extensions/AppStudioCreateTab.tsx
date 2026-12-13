import { useMemo, useState } from 'react';
import * as Icons from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { Checkbox } from '@cluaiz/ui/choice';

interface TemplateSpec {
    id: string;
    name: string;
    summary: string;
    badge: string;
    defaultCaps: string[];
    starterCode: (appName: string) => string;
}

const TEMPLATES: TemplateSpec[] = [
    {
        id: 'blank',
        name: 'Blank App',
        summary: 'Minimal React + @cluaiz/ui starter with automatic theme sync.',
        badge: 'Starter',
        defaultCaps: ['ui.theme'],
        starterCode: (appName) => `import { useEffect } from 'react';
import { cluaiz, bindExtensionTheme } from '@cluaiz/extension-sdk/guest';
import { Button, Card, CardContent, CardHeader, CardTitle } from '@cluaiz/ui';
import '@cluaiz/ui/styles.css';

export function App() {
  useEffect(() => {
    let unbind = () => {};
    void cluaiz.connect().then(conn => {
      unbind = bindExtensionTheme(conn.sdk.theme, document.documentElement);
    });
    return () => { unbind(); cluaiz.close(); };
  }, []);

  return (
    <Card>
      <CardHeader><CardTitle>${appName}</CardTitle></CardHeader>
      <CardContent><Button>Ready</Button></CardContent>
    </Card>
  );
}`,
    },
    {
        id: 'ai-chat',
        name: 'AI Chat & Models',
        summary: 'Call local or cloud Engine models over CEP with scoped permissions.',
        badge: 'Engine AI',
        defaultCaps: ['ui.theme', 'cep.call', 'ai.chat'],
        starterCode: (appName) => `import { useState } from 'react';
import { cluaiz } from '@cluaiz/extension-sdk/guest';
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from '@cluaiz/ui';
import '@cluaiz/ui/styles.css';

export function App() {
  const [prompt, setPrompt] = useState('');
  const [reply, setReply] = useState('');

  async function askEngine() {
    await cluaiz.connect();
    const res = await cluaiz.call('chat.send', { message: prompt });
    setReply(JSON.stringify(res, null, 2));
  }

  return (
    <Card>
      <CardHeader><CardTitle>${appName}</CardTitle></CardHeader>
      <CardContent className="space-y-md">
        <Input value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="Ask Cluaiz Engine..." />
        <Button onClick={() => void askEngine()}>Send to Engine</Button>
        {reply && <pre className="text-sm">{reply}</pre>}
      </CardContent>
    </Card>
  );
}`,
    },
    {
        id: 'tools-agent',
        name: 'Tools & Agent',
        summary: 'Inspect installed skills, plugins, and MCP connectors from Engine.',
        badge: 'CEP Tools',
        defaultCaps: ['ui.theme', 'cep.call', 'tools.read'],
        starterCode: (appName) => `import { useState } from 'react';
import { cluaiz } from '@cluaiz/extension-sdk/guest';
import { Button, Card, CardContent, CardHeader, CardTitle } from '@cluaiz/ui';
import '@cluaiz/ui/styles.css';

export function App() {
  const [tools, setTools] = useState<unknown[]>([]);

  async function loadTools() {
    await cluaiz.connect();
    const result = await cluaiz.call('tools.list', { kind: 'skill' });
    setTools(Array.isArray(result) ? result : []);
  }

  return (
    <Card>
      <CardHeader><CardTitle>${appName}</CardTitle></CardHeader>
      <CardContent className="space-y-md">
        <Button onClick={() => void loadTools()}>Load Engine Skills</Button>
        <p className="text-sm">{tools.length} skills loaded</p>
      </CardContent>
    </Card>
  );
}`,
    },
    {
        id: 'storage-notes',
        name: 'Storage & Workspace',
        summary: 'Persist app settings and user notes safely in App storage.',
        badge: 'Storage',
        defaultCaps: ['ui.theme', 'storage'],
        starterCode: (appName) => `import { useEffect, useState } from 'react';
import { cluaiz } from '@cluaiz/extension-sdk/guest';
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from '@cluaiz/ui';
import '@cluaiz/ui/styles.css';

export function App() {
  const [note, setNote] = useState('');

  useEffect(() => {
    void cluaiz.connect().then(() => cluaiz.app.storage.get('note')).then(v => {
      if (typeof v === 'string') setNote(v);
    });
  }, []);

  return (
    <Card>
      <CardHeader><CardTitle>${appName}</CardTitle></CardHeader>
      <CardContent className="space-y-md">
        <Input value={note} onChange={e => setNote(e.target.value)} placeholder="Saved note..." />
        <Button onClick={() => void cluaiz.app.storage.set('note', note)}>Save Note</Button>
      </CardContent>
    </Card>
  );
}`,
    },
];

const CAPABILITY_OPTIONS = [
    { id: 'ui.theme', label: 'Theme Sync', desc: 'Match light/dark and accent colors' },
    { id: 'storage', label: 'App Storage', desc: 'Save local key-value state' },
    { id: 'cep.call', label: 'Engine CEP Bridge', desc: 'Call approved Engine methods' },
    { id: 'ai.chat', label: 'AI Chat & Inference', desc: 'Send prompts to models' },
    { id: 'tools.read', label: 'Tools & Skills', desc: 'Read installed skills and MCP tools' },
];

function CopyBlock({ label, code }: { label: string; code: string }) {
    const [copied, setCopied] = useState(false);
    function copy() {
        void navigator.clipboard.writeText(code);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    }
    return (
        <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm text-[var(--text-muted)]">
                <span className="font-medium">{label}</span>
                <Button size="sm" variant="ghost" onClick={copy} className="h-7 px-sm text-sm">
                    {copied ? <><Icons.Check className="mr-xs h-3.5 w-3.5" />Copied</> : <><Icons.Copy className="mr-xs h-3.5 w-3.5" />Copy</>}
                </Button>
            </div>
            <pre className="max-h-64 overflow-auto rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-tertiary)] p-md font-mono text-sm leading-relaxed">
                <code>{code}</code>
            </pre>
        </div>
    );
}

/** Android Studio-style project creation wizard with templates, permissions, and live code. */
export function AppStudioCreateTab({ onGoToLaunch }: { onGoToLaunch: () => void }) {
    const [templateId, setTemplateId] = useState('ai-chat');
    const [appName, setAppName] = useState('My Cluaiz App');
    const [appId, setAppId] = useState('author.my-cluaiz-app');
    const [caps, setCaps] = useState<string[]>(['ui.theme', 'cep.call', 'ai.chat']);

    const template = useMemo(() => TEMPLATES.find(t => t.id === templateId) ?? TEMPLATES[0], [templateId]);

    function pickTemplate(next: TemplateSpec) {
        setTemplateId(next.id);
        setCaps(next.defaultCaps);
    }

    function toggleCap(id: string) {
        setCaps(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]);
    }

    const folderSlug = appId.split('.').pop() || 'my-app';
    const cliCommand = `npx cluaiz-extension create ./${folderSlug} --id ${appId || 'author.my-app'}\ncd ${folderSlug}\nnpm install\nnpm run dev`;
    const manifestPreview = JSON.stringify({
        id: appId || 'author.my-app',
        name: appName || 'My Cluaiz App',
        version: '0.1.0',
        capabilities: { required: caps },
    }, null, 2);

    return (
        <div className="mx-auto w-full max-w-5xl space-y-xl p-xl">
            <div>
                <h2 className="text-lg font-semibold">1. Choose a Template</h2>
                <p className="text-sm text-[var(--text-secondary)]">Pick a starting layout. Each template wires @cluaiz/ui and @cluaiz/extension-sdk for you.</p>
                <div className="mt-md grid gap-md sm:grid-cols-2 lg:grid-cols-4">
                    {TEMPLATES.map(item => {
                        const active = item.id === templateId;
                        return (
                            <Button variant="bare"
                                key={item.id}
                                type="button"
                                onClick={() => pickTemplate(item)}
                                className={`flex flex-col items-start gap-1.5 rounded-[var(--radius-md)] border p-3.5 text-left transition-colors cursor-pointer ${
                                    active
                                        ? 'border-[var(--accent-color)] bg-[var(--bg-tertiary)]'
                                        : 'border-[var(--border-color)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)]'
                                }`}
                            >
                                <span className="rounded-full border border-[var(--border-color)] px-sm py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                                    {item.badge}
                                </span>
                                <span className="text-base font-semibold text-[var(--text-primary)]">{item.name}</span>
                                <span className="text-sm text-[var(--text-secondary)]">{item.summary}</span>
                            </Button>
                        );
                    })}
                </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
                <Card>
                    <CardHeader><CardTitle>2. Configure App & Permissions</CardTitle></CardHeader>
                    <CardContent className="space-y-lg">
                        <div className="space-y-1.5">
                            <label className="text-sm font-medium text-[var(--text-secondary)]">App Name</label>
                            <Input value={appName} onChange={e => setAppName(e.target.value)} placeholder="My Cluaiz App" />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-sm font-medium text-[var(--text-secondary)]">Extension ID (reverse-domain)</label>
                            <Input value={appId} onChange={e => setAppId(e.target.value)} placeholder="author.my-app" />
                        </div>
                        <div className="space-y-sm">
                            <p className="text-sm font-medium text-[var(--text-secondary)]">Permissions (Capabilities)</p>
                            <div className="space-y-1.5">
                                {CAPABILITY_OPTIONS.map(cap => (
                                    <label key={cap.id} className="flex cursor-pointer items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--border-color)] p-2.5 text-sm hover:bg-[var(--state-hover)]">
                                        <Checkbox
                                            checked={caps.includes(cap.id)}
                                            onChange={() => toggleCap(cap.id)}
                                            className="mt-0.5"
                                        />
                                        <span>
                                            <strong className="block font-medium text-[var(--text-primary)]">{cap.label} <code className="text-[11px] text-[var(--text-muted)]">({cap.id})</code></strong>
                                            <span className="text-[var(--text-secondary)]">{cap.desc}</span>
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle>3. Scaffold & Starter Code</CardTitle>
                        <Button size="sm" variant="outline" onClick={onGoToLaunch}>Go to Build & Launch →</Button>
                    </CardHeader>
                    <CardContent className="space-y-lg">
                        <CopyBlock label="Run in terminal to create & preview" code={cliCommand} />
                        <CopyBlock label="manifest (required capabilities)" code={manifestPreview} />
                        <CopyBlock label={`Starter src/App.tsx (${template.name})`} code={template.starterCode(appName || 'My Cluaiz App')} />
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
