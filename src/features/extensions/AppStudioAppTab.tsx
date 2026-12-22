import { CodeBlock } from '@cluaiz/ui/markdown';
import { Badge } from '@cluaiz/ui/display';
import { toolkitParam } from './toolkitNavigation';
import { useToolkitUrl } from './useToolkitUrl';

export interface AppApiItem {
    id: string;
    group: string;
    label: string;
    pkg: string;
    tag?: string;
    description: string;
    example: string;
    methods: readonly [string, string][];
}

/** Real implemented guest SDK surface backed by src/extensions/guest/host.ts and contract.ts. */
export const APP_API_ITEMS: AppApiItem[] = [
    {
        id: 'connect',
        group: 'HOST & LIFECYCLE',
        label: 'Connect & Host Info',
        pkg: '@cluaiz/connect',
        tag: 'Core',
        description: 'Connect an extension frontend to the Cluaiz App host over its private transport and inspect granted capabilities.',
        example: `import { bootstrapExtension } from '@cluaiz/connect';

const conn = await bootstrapExtension();
if (!conn) throw new Error('Run inside Cluaiz App');

console.log(conn.sdk.identity.id);
console.log(conn.sdk.grantedCapabilities);

// Close on unmount to abort pending jobs:
conn.close();`,
        methods: [
            ['bootstrapExtension(opts?)', 'Connects to the host-injected MessagePort or native bridge; returns null in standalone mode.'],
            ['connectExtension(transport)', 'Connects over a custom GuestTransport (useful for tests or custom surfaces).'],
            ['conn.sdk.grantedCapabilities', 'Readonly list of user-approved capability strings for this session.'],
            ['conn.close()', 'Closes the bridge, cancels pending requests, and cleans up handles.'],
        ],
    },
    {
        id: 'theme',
        group: 'HOST & LIFECYCLE',
        label: 'Theme Sync',
        pkg: '@cluaiz/connect',
        tag: 'Live',
        description: 'Bind the active App theme CSS variables and theme classes onto your extension root and react to live theme changes.',
        example: `import { useEffect } from 'react';
import { bootstrapExtension, bindExtensionTheme } from '@cluaiz/connect';

export function useCluaizTheme() {
  useEffect(() => {
    let stop = () => {};
    void bootstrapExtension().then((conn) => {
      if (!conn) return;
      stop = bindExtensionTheme(conn.sdk.theme, document.documentElement);
    });
    return () => stop();
  }, []);
}`,
        methods: [
            ['sdk.theme.current()', 'Returns the current GuestTheme snapshot (variables and classes).'],
            ['sdk.theme.subscribe(fn)', 'Subscribes to live theme updates; returns an unsubscribe function.'],
            ['bindExtensionTheme(theme, el)', 'Applies current and future host theme variables onto an HTMLElement and restores on cleanup.'],
        ],
    },
    {
        id: 'storage',
        group: 'STORAGE',
        label: 'Extension Storage',
        pkg: '@cluaiz/connect',
        description: 'Isolated per-extension JSON storage persisted by the App host (requires storage.read / storage.write).',
        example: `import { bootstrapExtension } from '@cluaiz/connect';

const conn = await bootstrapExtension();
if (!conn) throw new Error('Run inside Cluaiz App');

await conn.sdk.storage.set('preferences', { density: 'compact', pinned: true });
const prefs = await conn.sdk.storage.get('preferences');
await conn.sdk.storage.remove('preferences');`,
        methods: [
            ['sdk.storage.get(key)', 'Reads a JSON value by key for this extension ID; returns null if unset.'],
            ['sdk.storage.set(key, value)', 'Persists a JSON-serializable value (await writes before reads).'],
            ['sdk.storage.remove(key)', 'Deletes a stored key for this extension.'],
        ],
    },
    {
        id: 'ai',
        group: 'AI & MODELS',
        label: 'Models, Generate & Stream',
        pkg: '@cluaiz/connect',
        description: 'List installed models and run text generation or streaming completions (requires models.list / ai.generate / ai.stream).',
        example: `import { bootstrapExtension } from '@cluaiz/connect';

const conn = await bootstrapExtension();
if (!conn) throw new Error('Run inside Cluaiz App');

const models = await conn.sdk.models.list();
const job = conn.sdk.ai.stream(
  { model: models[0].id, input: 'Summarize today’s notes.' },
  (event) => console.log(event.type, event.text),
);
const finalText = await job.result;`,
        methods: [
            ['sdk.models.list()', 'Lists available models through the App model service.'],
            ['sdk.ai.generate(req)', 'Starts a stateless text generation job; returns { id, result, cancel }.'],
            ['sdk.ai.stream(req, onEvent)', 'Streams text/reasoning events sequentially; returns { id, result, cancel }.'],
        ],
    },
    {
        id: 'audio',
        group: 'AUDIO',
        label: 'Speech & Transcription',
        pkg: '@cluaiz/connect',
        description: 'Synthesize speech to an audio Blob and transcribe bounded inline audio data URIs (requires audio.speech / audio.transcribe).',
        example: `import { bootstrapExtension } from '@cluaiz/connect';

const conn = await bootstrapExtension();
if (!conn) throw new Error('Run inside Cluaiz App');

const speech = conn.sdk.audio.speech({ text: 'Hello from Cluaiz!', voice: 'default' });
const blob = await speech.result;`,
        methods: [
            ['sdk.audio.speech(req)', 'Synthesizes speech into a small Blob (streaming speech is not available in this bridge).'],
            ['sdk.audio.transcribe(req)', 'Transcribes a bounded inline data:audio/*;base64 URI (OS paths/URLs are refused).'],
        ],
    },
    {
        id: 'chat',
        group: 'CHATS',
        label: 'App-Owned Chats',
        pkg: '@cluaiz/connect',
        description: 'Create, reopen, read, and stream messages into chats owned by your extension (requires chat.sessions / chat.send).',
        example: `import { bootstrapExtension } from '@cluaiz/connect';

const conn = await bootstrapExtension();
if (!conn) throw new Error('Run inside Cluaiz App');

const handle = await conn.sdk.chat.create({ title: 'Extension notes' });
const turn = conn.sdk.chat.send(handle, { model: 'default', input: 'Draft a checklist.' }, (ev) => {
  console.log(ev.text);
});
await turn.result;`,
        methods: [
            ['sdk.chat.create(opts?)', 'Creates an extension-owned saved chat and returns an opaque handle (max 32 per connection).'],
            ['sdk.chat.open(id)', 'Reopens a previously saved owned chat ID after reconnecting.'],
            ['sdk.chat.read(handle)', 'Reads messages from an owned chat handle.'],
            ['sdk.chat.send(handle, req, onEvent)', 'Streams a text turn into an owned chat; returns { id, result, cancel }.'],
        ],
    },
    {
        id: 'ui-helpers',
        group: 'HOST & LIFECYCLE',
        label: 'Notifications, Links & Clipboard',
        pkg: '@cluaiz/connect',
        description: 'Show App toast notifications, open http/https links safely, and copy text to the clipboard (requires ui.notify / ui.open-external / clipboard.write).',
        example: `import { bootstrapExtension } from '@cluaiz/connect';

const conn = await bootstrapExtension();
if (!conn) throw new Error('Run inside Cluaiz App');

await conn.sdk.ui.notify({ message: 'Saved successfully', tone: 'success' });
await conn.sdk.ui.openExternal('https://cluaiz.com/docs');
await conn.sdk.clipboard.write('Copied text');`,
        methods: [
            ['sdk.ui.notify({ message, tone? })', 'Displays an App toast (max 280 chars; tone: info | success | warning | error).'],
            ['sdk.ui.openExternal(url)', 'Opens an http:// or https:// URL in the browser (max 2048 chars; other schemes denied).'],
            ['sdk.clipboard.write(text)', 'Writes UTF-8 text to the clipboard (max 64 KiB).'],
        ],
    },
    {
        id: 'dialogs',
        group: 'FILES (SAFE I/O)',
        label: 'File Picker & Save',
        pkg: '@cluaiz/connect',
        tag: 'Safe I/O',
        description: 'Let users pick text files (max 512 KiB each, max 10 files) or save generated files without exposing OS filesystem paths (requires dialog.pick-file / dialog.save-file).',
        example: `import { bootstrapExtension } from '@cluaiz/connect';

const conn = await bootstrapExtension();
if (!conn) throw new Error('Run inside Cluaiz App');

const files = await conn.sdk.dialog.pickFile({ accept: '.md,.json,.txt', multiple: true });
for (const file of files) console.log(file.name, file.size, file.text);

await conn.sdk.dialog.saveFile({
  name: 'report.md',
  content: '# Summary',
  mimeType: 'text/markdown',
});`,
        methods: [
            ['sdk.dialog.pickFile(opts?)', 'Opens a user-initiated file chooser and returns { name, type, size, text }[] (max 512 KiB per file).'],
            ['sdk.dialog.saveFile({ name, content, mimeType? })', 'Triggers a user-confirmed download (max 512 KiB; path separators rejected).'],
        ],
    },
    {
        id: 'errors',
        group: 'ERRORS & LIMITS',
        label: 'Errors & Protocol Limits',
        pkg: '@cluaiz/connect',
        description: 'Typed errors and host-enforced safety limits on every guest connection.',
        example: `import { ExtensionError, ExtensionCepError, ExtensionBusyError } from '@cluaiz/connect';

try {
  await conn.sdk.call('models.list', {});
} catch (err) {
  if (err instanceof ExtensionBusyError) console.warn('Rate limited, retry in', err.retryAfterSeconds);
  else if (err instanceof ExtensionCepError) console.error('CEP error', err.code, err.message);
  else if (err instanceof ExtensionError) console.error('Host error', err.code);
}`,
        methods: [
            ['ExtensionError', 'Codes: DENIED, UNAVAILABLE, INVALID_REQUEST, PROTOCOL, CLOSED, SERVICE_FAILED.'],
            ['ExtensionCepError', 'JSON-RPC error returned by Engine CEP methods (code, message, data).'],
            ['ExtensionBusyError', 'Rate-limit / 429 error with retryAfterSeconds.'],
            ['Protocol bounds', 'Max 4 concurrent requests, 1 MiB + 64 KiB envelope, 16 KiB stream chunks, 32 chat handles.'],
        ],
    },
];

/** Single-pane reference stage for @cluaiz/connect (wrapping @cluaiz/extension-sdk/guest); selection lives in the shared App SDK sidebar (?app=...). */
export function AppStudioAppTab({ selectedId: propId }: { selectedId?: string } = {}) {
    useToolkitUrl();
    const id = propId || toolkitParam('app');
    const active = APP_API_ITEMS.find(i => i.id === id) ?? APP_API_ITEMS[0];

    return (
        <div className="flex h-full min-h-0 flex-col">
            <main className="min-w-0 flex-1 overflow-y-auto bg-[var(--bg-primary)]">
                <div className="border-b border-[var(--border-color)] bg-[var(--bg-secondary)]/20 px-2xl py-5">
                    <div className="flex flex-wrap items-center gap-sm">
                        <h2 className="text-2xl font-black tracking-tight text-[var(--text-primary)]">{active.label}</h2>
                        <Badge tone="accent">{active.pkg}</Badge>
                    </div>
                    <p className="mt-xs text-sm text-[var(--text-muted)]">{active.description}</p>
                </div>

                <div className="max-w-4xl space-y-5 p-xl">
                    <div className="space-y-sm">
                        <h3 className="text-base font-semibold">Import &amp; Usage</h3>
                        <CodeBlock language="ts" value={active.example} />
                    </div>

                    <div className="space-y-sm">
                        <h3 className="text-base font-semibold">Methods &amp; Contracts</h3>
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
