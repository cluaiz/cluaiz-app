import { useMemo, useState } from 'react';
import * as Icons from '../../../packages/sdk/src/icons/animated/named';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Tabs } from '../../components/ui/Tabs';

interface UiComponentDemo {
    id: string;
    name: string;
    category: 'Actions' | 'Inputs' | 'Layout' | 'Feedback';
    description: string;
    importCode: string;
    usageCode: (state: { variant: string; disabled: boolean }) => string;
    hasVariant?: boolean;
    renderPreview: (state: { variant: string; disabled: boolean; tab: string; setTab: (v: string) => void; text: string; setText: (v: string) => void }) => React.ReactNode;
}

const DEMOS: UiComponentDemo[] = [
    {
        id: 'button',
        name: 'Button',
        category: 'Actions',
        description: 'Primary, outline, and ghost action buttons styled with your active Cluaiz theme.',
        importCode: `import { Button } from '@cluaiz/ui';\nimport '@cluaiz/ui/styles.css';`,
        hasVariant: true,
        usageCode: ({ variant, disabled }) =>
            `<Button variant="${variant}"${disabled ? ' disabled' : ''} onClick={() => console.log('clicked')}>\n  Run Action\n</Button>`,
        renderPreview: ({ variant, disabled }) => (
            <div className="flex flex-wrap items-center gap-3">
                <Button variant={variant as any} disabled={disabled}>Run Action</Button>
                <Button variant="outline" size="sm" disabled={disabled}>Secondary</Button>
            </div>
        ),
    },
    {
        id: 'input',
        name: 'Input',
        category: 'Inputs',
        description: 'Theme-aware text input for prompts, names, API values, and search.',
        importCode: `import { Input } from '@cluaiz/ui';\nimport '@cluaiz/ui/styles.css';`,
        usageCode: ({ disabled }) =>
            `const [value, setValue] = useState('');\n\n<Input\n  value={value}\n  onChange={(e) => setValue(e.target.value)}\n  placeholder="Type something..."${disabled ? '\n  disabled' : ''}\n/>`,
        renderPreview: ({ disabled, text, setText }) => (
            <div className="w-full max-w-sm">
                <Input value={text} onChange={e => setText(e.target.value)} placeholder="Type something..." disabled={disabled} />
            </div>
        ),
    },
    {
        id: 'card',
        name: 'Card',
        category: 'Layout',
        description: 'Structured surface container with header, title, and padded content.',
        importCode: `import { Card, CardHeader, CardTitle, CardContent, Button } from '@cluaiz/ui';\nimport '@cluaiz/ui/styles.css';`,
        usageCode: () =>
            `<Card>\n  <CardHeader>\n    <CardTitle>Summary</CardTitle>\n  </CardHeader>\n  <CardContent className="space-y-3">\n    <p className="text-sm">Your app content goes here.</p>\n    <Button size="sm">Open</Button>\n  </CardContent>\n</Card>`,
        renderPreview: () => (
            <Card className="w-full max-w-sm">
                <CardHeader><CardTitle>Summary</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                    <p className="text-xs text-[var(--text-secondary)]">Your app content goes here.</p>
                    <Button size="sm">Open</Button>
                </CardContent>
            </Card>
        ),
    },
    {
        id: 'tabs',
        name: 'Tabs',
        category: 'Layout',
        description: 'Underline or tag tabs for switching sections inside your extension.',
        importCode: `import { Tabs } from '@cluaiz/ui';\nimport '@cluaiz/ui/styles.css';`,
        usageCode: () =>
            `const [tab, setTab] = useState('one');\n\n<Tabs\n  variant="underline"\n  items={[{ id: 'one', label: 'Overview' }, { id: 'two', label: 'Settings' }]}\n  value={tab}\n  onChange={setTab}\n/>`,
        renderPreview: ({ tab, setTab }) => (
            <div className="w-full max-w-sm rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-3 pt-2">
                <Tabs
                    variant="underline"
                    items={[{ id: 'one', label: 'Overview' }, { id: 'two', label: 'Settings' }]}
                    value={tab}
                    onChange={setTab}
                />
            </div>
        ),
    },
];

const CATEGORIES = ['All', 'Actions', 'Inputs', 'Layout'] as const;

function CopySnippetButton({ text }: { text: string }) {
    const [copied, setCopied] = useState(false);
    return (
        <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs"
            onClick={() => {
                void navigator.clipboard.writeText(text);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
            }}
        >
            {copied ? <><Icons.Check className="mr-1 h-3.5 w-3.5" />Copied</> : <><Icons.Copy className="mr-1 h-3.5 w-3.5" />Copy</>}
        </Button>
    );
}

/** Zero-sidebar interactive @cluaiz/ui playground with live Preview and copyable Import + JSX Code. */
export function AppStudioUiTab({ onOpenFullGallery }: { onOpenFullGallery?: () => void }) {
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState<string>('All');
    const [modeById, setModeById] = useState<Record<string, 'preview' | 'code'>>({});
    const [variant, setVariant] = useState('default');
    const [disabled, setDisabled] = useState(false);
    const [tab, setTab] = useState('one');
    const [text, setText] = useState('');

    const items = useMemo(() => DEMOS.filter(d => {
        if (category !== 'All' && d.category !== category) return false;
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return d.name.toLowerCase().includes(q) || d.description.toLowerCase().includes(q);
    }), [category, search]);

    return (
        <div className="mx-auto w-full max-w-5xl space-y-5 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-base font-semibold">UI Components (@cluaiz/ui)</h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                        Install <code className="font-mono">@cluaiz/ui</code> and import <code className="font-mono">@cluaiz/ui/styles.css</code> once. Toggle Preview or Code on any component.
                    </p>
                </div>
                {onOpenFullGallery && (
                    <Button size="sm" variant="outline" onClick={onOpenFullGallery}>
                        Full Token Reference
                    </Button>
                )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                    {CATEGORIES.map(cat => (
                        <Button variant="bare"
                            key={cat}
                            type="button"
                            onClick={() => setCategory(cat)}
                            className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                                category === cat
                                    ? 'border-[var(--accent-color)] bg-[var(--accent-color)]/15 text-[var(--text-primary)]'
                                    : 'border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]'
                            }`}
                        >
                            {cat}
                        </Button>
                    ))}
                </div>
                <div className="w-full sm:w-64">
                    <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search UI components..." />
                </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
                {items.map(demo => {
                    const mode = modeById[demo.id] ?? 'preview';
                    const fullCode = `${demo.importCode}\n\n${demo.usageCode({ variant, disabled })}`;
                    return (
                        <Card key={demo.id} className="flex flex-col justify-between">
                            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
                                <div>
                                    <CardTitle className="text-sm">{demo.name}</CardTitle>
                                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{demo.description}</p>
                                </div>
                                <div className="flex shrink-0 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] p-0.5 text-xs">
                                    <Button variant="bare"
                                        type="button"
                                        onClick={() => setModeById(prev => ({ ...prev, [demo.id]: 'preview' }))}
                                        className={`cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors ${
                                            mode === 'preview' ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                                        }`}
                                    >
                                        Preview
                                    </Button>
                                    <Button variant="bare"
                                        type="button"
                                        onClick={() => setModeById(prev => ({ ...prev, [demo.id]: 'code' }))}
                                        className={`cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors ${
                                            mode === 'code' ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                                        }`}
                                    >
                                        Code
                                    </Button>
                                </div>
                            </CardHeader>

                            <CardContent className="space-y-3">
                                {mode === 'preview' ? (
                                    <div className="space-y-3">
                                        <div className="flex min-h-[120px] items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] p-4">
                                            {demo.renderPreview({ variant, disabled, tab, setTab, text, setText })}
                                        </div>
                                        {(demo.hasVariant || demo.id === 'input') && (
                                            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
                                                {demo.hasVariant && (
                                                    <div className="flex items-center gap-1.5">
                                                        <span>Variant:</span>
                                                        {(['default', 'outline', 'ghost'] as const).map(v => (
                                                            <Button variant="bare"
                                                                key={v}
                                                                type="button"
                                                                onClick={() => setVariant(v)}
                                                                className={`cursor-pointer rounded border px-2 py-0.5 ${
                                                                    variant === v ? 'border-[var(--accent-color)] text-[var(--text-primary)]' : 'border-[var(--border-color)]'
                                                                }`}
                                                            >
                                                                {v}
                                                            </Button>
                                                        ))}
                                                    </div>
                                                )}
                                                <label className="flex cursor-pointer items-center gap-1.5">
                                                    <input type="checkbox" checked={disabled} onChange={e => setDisabled(e.target.checked)} className="accent-[var(--accent-color)]" />
                                                    Disabled
                                                </label>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                                            <span className="font-mono">@cluaiz/ui</span>
                                            <CopySnippetButton text={fullCode} />
                                        </div>
                                        <pre className="max-h-56 overflow-auto rounded-lg border border-[var(--border-color)] bg-[var(--bg-tertiary)] p-3 font-mono text-xs leading-relaxed">
                                            <code>{fullCode}</code>
                                        </pre>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    );
                })}
            </div>
        </div>
    );
}
