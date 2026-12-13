import { useMemo, useState } from 'react';
import * as Icons from '../../../packages/sdk/src/icons/animated/named';
import { Button } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';

interface AppApiItem {
    id: string;
    group: string;
    label: string;
    pkg: string;
    tag?: string;
    description: string;
    example: string;
    methods: readonly [string, string][];
}

const APP_API_ITEMS: AppApiItem[] = [
    {
        id: 'connect',
        group: 'HOST & LIFECYCLE',
        label: 'Connect & Host Info',
        pkg: '@cluaiz/app',
        tag: 'Core',
        description: 'Lazily connect your extension frontend to the Cluaiz App host and inspect granted capabilities.',
        example: `import { app } from '@cluaiz/app';

const conn = await app.connect();
console.log(conn.host.kind);                // 'desktop' | 'web'
console.log(conn.host.appVersion);          // e.g. '0.1.0'
console.log(conn.host.grantedCapabilities); // ['app.theme', 'app.storage']

// Always close on unmount:
app.close();`,
        methods: [
            ['app.connect()', 'Returns Promise<AppConnection>. Performs zero I/O until called.'],
            ['conn.host.kind', "'desktop' | 'web'"],
            ['conn.host.grantedCapabilities', 'Readonly list of user-approved capability strings.'],
            ['app.close()', 'Closes the host connection and aborts pending calls.'],
        ],
    },
    {
        id: 'theme',
        group: 'HOST & LIFECYCLE',
        label: 'Theme Sync',
        pkg: '@cluaiz/app',
        tag: 'Live',
        description: 'Read the active App theme, subscribe to live theme changes, and bind CSS variables to your root element.',
        example: `import { useEffect } from 'react';
import { app, bindTheme } from '@cluaiz/app';

export function useCluaizTheme() {
  useEffect(() => {
    let unbind = () => {};
    void bindTheme(document.documentElement).then(fn => { unbind = fn; });
    return () => unbind();
  }, []);
}

// Or read & subscribe manually:
const current = await app.theme.current();
const unsubscribe = await app.theme.subscribe((theme) => {
  console.log('Active theme:', theme.mode, theme.accent);
});`,
        methods: [
            ['app.theme.current()', 'Returns current GuestTheme snapshot (mode, accent, tokens).'],
            ['app.theme.subscribe(fn)', 'Subscribes to live theme updates; resolves to unsubscribe().'],
            ['bindTheme(el)', 'Applies current and future host theme variables onto an HTMLElement.'],
        ],
    },
    {
        id: 'storage',
        group: 'DATA & FILES',
        label: 'Extension Storage',
        pkg: '@cluaiz/app',
        description: 'Isolated per-extension JSON storage persisted by the App host without needing a backend.',
        example: `import { app } from '@cluaiz/app';

await app.connect();

// Save JSON-safe settings or state
await app.storage.set('preferences', { density: 'compact', pinned: true });

// Read saved value (returns null if missing)
const prefs = await app.storage.get('preferences');

// Remove a key
await app.storage.remove('preferences');`,
        methods: [
            ['app.storage.get(key)', 'Reads a JSON value by key; returns null if unset.'],
            ['app.storage.set(key, value)', 'Persists a JSON-serializable value for this extension ID.'],
            ['app.storage.remove(key)', 'Deletes a stored key for this extension.'],
        ],
    },
    {
        id: 'file-picker',
        group: 'DATA & FILES',
        label: 'File Picker (Safe)',
        pkg: '@cluaiz/app',
        tag: 'Safe I/O',
        description: 'Let users pick files to import or confirm exports via the OS dialog. No silent disk writes.',
        example: `import { app } from '@cluaiz/app';

await app.connect();

// 1. Pick files from user OS dialog
const files = await app.filePicker.open({
  multiple: true,
  accept: ['.pdf', '.md', '.json', '.png'],
  readAs: 'text', // 'text' | 'bytes' | 'metadata'
});

for (const f of files) {
  console.log(f.name, f.size, f.text);
}

// 2. Optional user-confirmed export
await app.filePicker.saveAs({
  suggestedName: 'export.md',
  content: '# Report',
  mimeType: 'text/markdown',
});`,
        methods: [
            ['app.filePicker.open(opts)', 'Opens OS file chooser; returns PickedFile[] chosen by the user.'],
            ['app.filePicker.saveAs(opts)', 'Opens OS Save dialog so the user explicitly chooses destination.'],
        ],
    },
    {
        id: 'sidebar-slots',
        group: 'WORKSPACE & UI SLOTS',
        label: 'Sidebar & Workspace Slots',
        pkg: '@cluaiz/app',
        description: 'Declare workspace views in manifest and open linked chat handles in split-pane layouts.',
        example: `// manifest.json contributes.views
{
  "contributes": {
    "views": [
      { "id": "main", "title": "My App", "slot": "workspace", "layout": "with-chat" }
    ]
  }
}

// Inside your view component:
import { app } from '@cluaiz/app';

await app.workspace.showChat(chatHandle);`,
        methods: [
            ['slot: "workspace"', 'Renders your app inside the main Cluaiz App workspace and Apps sidebar.'],
            ['layout: "full" | "with-chat"', 'Full workspace canvas or split view alongside a Cluaiz Chat pane.'],
            ['app.workspace.showChat(handle)', 'Opens the given chat handle in the adjacent chat pane.'],
        ],
    },
    {
        id: 'notifications',
        group: 'WORKSPACE & UI SLOTS',
        label: 'Notifications & Shortcuts',
        pkg: '@cluaiz/app',
        description: 'Show host toast notifications and register scoped keyboard shortcuts while your view is active.',
        example: `import { app } from '@cluaiz/app';

await app.connect();

await app.notifications.show({
  variant: 'success',
  title: 'Saved',
  message: 'Extension settings updated.',
});`,
        methods: [
            ['app.notifications.show(opts)', 'Displays a host-managed toast (info, success, warning, error).'],
            ['app.shortcuts.register(key, fn)', 'Registers a scoped shortcut active inside the extension view.'],
        ],
    },
    {
        id: 'errors',
        group: 'ERRORS & PREVIEW',
        label: 'Host Errors & Preview',
        pkg: '@cluaiz/app',
        description: 'Handle permission denials cleanly and wrap standalone dev builds with ExtensionPreview.',
        example: `import { app, AppError, PermissionDeniedError } from '@cluaiz/app';
import { ExtensionPreview } from '@cluaiz/app/preview';

try {
  await app.storage.set('k', 1);
} catch (err) {
  if (err instanceof PermissionDeniedError) {
    console.warn('Grant storage permission in App settings.');
  } else if (err instanceof AppError) {
    console.error(err.code, err.message);
  }
}

// Standalone dev preview wrapper:
<ExtensionPreview>{/* <App /> */}</ExtensionPreview>`,
        methods: [
            ['PermissionDeniedError', 'Thrown when the user has not granted the required capability.'],
            ['AppError', "Host error with code: 'UNAVAILABLE' | 'CLOSED' | 'CANCELLED' | 'INVALID_REQUEST'."],
            ['ExtensionPreview', "From '@cluaiz/app/preview' for standalone browser preview."],
        ],
    },
];

/** Two-column directory + reference stage for @cluaiz/app, matching the UI SDK layout without any logo clutter. */
export function AppStudioAppTab() {
    const [selectedId, setSelectedId] = useState(APP_API_ITEMS[0].id);
    const [search, setSearch] = useState('');
    const [copiedText, setCopiedText] = useState<string | null>(null);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return APP_API_ITEMS;
        return APP_API_ITEMS.filter(i =>
            i.label.toLowerCase().includes(q) || i.description.toLowerCase().includes(q) || i.example.toLowerCase().includes(q)
        );
    }, [search]);

    const groups = useMemo(() => {
        const map = new Map<string, AppApiItem[]>();
        for (const item of filtered) {
            const list = map.get(item.group) ?? [];
            list.push(item);
            map.set(item.group, list);
        }
        return Array.from(map.entries());
    }, [filtered]);

    const active = APP_API_ITEMS.find(i => i.id === selectedId) ?? APP_API_ITEMS[0];

    function copy(text: string) {
        void navigator.clipboard.writeText(text);
        setCopiedText(text);
        setTimeout(() => setCopiedText(null), 1500);
    }

    return (
        <div className="flex h-full min-h-0 flex-col lg:flex-row">
            <aside className="flex w-full shrink-0 flex-col border-b border-[var(--border-color)] lg:w-64 lg:border-r lg:border-b-0">
                <div className="space-y-md border-b border-[var(--border-color)] p-lg">
                    <div className="flex items-center justify-between gap-sm">
                        <div>
                            <span className="block text-sm font-black uppercase tracking-wider text-[var(--text-primary)]">Cluaiz App API</span>
                            <span className="font-mono text-2xs text-[var(--text-muted)]">@cluaiz/app</span>
                        </div>
                        <span className="rounded-full bg-[var(--accent-color)]/15 px-sm py-0.5 font-mono text-2xs font-bold text-[var(--accent-color)]">
                            {APP_API_ITEMS.length} modules
                        </span>
                    </div>
                    <div className="relative">
                        <Icons.Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                        <Input variant="bare"
                            type="text"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search App APIs..."
                            className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] py-1.5 pl-2xl pr-md text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--accent-color)] focus:outline-none"
                        />
                    </div>
                </div>
                <div className="flex-1 space-y-lg overflow-y-auto p-md">
                    {groups.map(([group, items]) => (
                        <div key={group} className="space-y-xs">
                            <p className="px-sm text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">{group}</p>
                            {items.map(item => (
                                <Button variant="bare"
                                    key={item.id}
                                    type="button"
                                    onClick={() => setSelectedId(item.id)}
                                    className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ${
                                        item.id === active.id
                                            ? 'bg-[var(--bg-tertiary)] font-semibold text-[var(--text-primary)]'
                                            : 'text-[var(--text-secondary)] hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)]'
                                    }`}
                                >
                                    <span className="truncate">{item.label}</span>
                                    {item.tag && (
                                        <span className="rounded-sm bg-[var(--accent-color)]/15 px-1.5 py-0.5 text-[10px] text-[var(--accent-color)]">{item.tag}</span>
                                    )}
                                </Button>
                            ))}
                        </div>
                    ))}
                </div>
            </aside>

            <main className="min-w-0 flex-1 overflow-y-auto bg-[var(--bg-primary)]">
                <div className="flex flex-col justify-between gap-md border-b border-[var(--border-color)] bg-[var(--bg-secondary)]/20 px-2xl py-5 md:flex-row md:items-center">
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h2 className="text-2xl font-black tracking-tight text-[var(--text-primary)]">{active.label}</h2>
                            <span className="rounded-md border border-[var(--accent-color)]/20 bg-[var(--accent-color)]/10 px-sm py-0.5 font-mono text-2xs text-[var(--accent-color)]">
                                {active.pkg}
                            </span>
                        </div>
                        <p className="mt-xs text-sm text-[var(--text-muted)]">{active.description}</p>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => copy(active.example)}>
                        {copiedText === active.example ? 'Copied code' : 'Copy code'}
                    </Button>
                </div>

                <div className="max-w-4xl space-y-5 p-xl">
                    <div className="space-y-sm">
                        <h3 className="text-base font-semibold">Import & Usage</h3>
                        <pre className="overflow-x-auto rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-lg font-mono text-sm leading-relaxed">
                            <code>{active.example}</code>
                        </pre>
                    </div>

                    <div className="space-y-sm">
                        <h3 className="text-base font-semibold">Methods & Contracts</h3>
                        <table className="w-full text-left text-base">
                            <thead>
                                <tr className="border-b border-[var(--border-color)] text-sm text-[var(--text-muted)]">
                                    <th className="py-sm pr-lg">Symbol</th>
                                    <th className="py-sm">Description</th>
                                </tr>
                            </thead>
                            <tbody>
                                {active.methods.map(([name, desc]) => (
                                    <tr key={name} className="border-t border-[var(--border-color)]">
                                        <td className="py-sm pr-lg font-mono text-sm text-[var(--accent-color)]">{name}</td>
                                        <td className="py-sm text-sm text-[var(--text-secondary)]">{desc}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </main>
        </div>
    );
}
