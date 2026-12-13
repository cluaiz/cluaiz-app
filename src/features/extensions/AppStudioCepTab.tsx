import { useMemo, useState } from 'react';
import * as Icons from '../../../packages/sdk/src/icons/animated/named';
import { Button } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';

interface CepDomainItem {
    id: string;
    group: string;
    label: string;
    capability: string;
    description: string;
    tsExample: string;
    multiLangExample: string;
    methods: readonly [string, string][];
}

const CEP_DOMAINS: CepDomainItem[] = [
    {
        id: 'chat-sessions',
        group: 'AI & CONVERSATION',
        label: 'Chat, Sessions & Context',
        capability: 'cep.call + chat.send',
        description: 'Run chat completions (/v1/chat/completions), stream tokens, cancel turns, skip reasoning, and manage sessions.',
        tsExample: `import { cep, CepBusyError } from '@cluaiz/cep';

try {
  const res = await cep.call('sessions.list', {});
  await cep.call('chat.cancel', { session_id: 'sess_123' });
} catch (err) {
  if (err instanceof CepBusyError) console.warn('Retry in', err.retryAfterSeconds);
}`,
        multiLangExample: `# Python (cluaiz-cep)
from cluaiz_cep import CepClient
client = CepClient()
sessions = client.call("sessions.list", {})`,
        methods: [
            ['POST /v1/chat/completions', 'Streamed (SSE) or non-streamed multimodal chat inference'],
            ['chat.cancel', 'Stop active generation for a session'],
            ['chat.skip_reasoning', 'Skip thinking phase and answer directly'],
            ['chat.telemetry', 'Read token/context telemetry for a turn'],
            ['chat.tools / chat.set_tools', 'Inspect or override tools attached to a chat'],
            ['context.*', 'Inspect/compact/plan context window'],
            ['sessions.*', 'Create, list, read, update, and delete Engine chat sessions'],
        ],
    },
    {
        id: 'models',
        group: 'AI & CONVERSATION',
        label: 'Models & Tags',
        capability: 'cep.call + models.list',
        description: 'List installed local & cloud models, inspect metadata, load/unload, download, and check embedding room.',
        tsExample: `import { cep } from '@cluaiz/cep';

const models = await cep.call('models.list', {});
const details = await cep.call('models.inspect', { id: 'qwen2.5-7b' });`,
        multiLangExample: `// Rust (cluaiz-cep)
let models = client.call("models.list", json!({})).await?;`,
        methods: [
            ['GET /v1/models · /api/tags', 'List available local and provider models'],
            ['models.list', 'List installed models via CEP'],
            ['models.load / models.remove', 'Load a model into memory or remove an installed package'],
            ['models.inspect', 'Read model metadata, modalities, and context limits'],
            ['models.download', 'Download a model from catalogue'],
            ['models.embedding_room', 'Check embedding memory/room fit for candidates'],
        ],
    },
    {
        id: 'audio',
        group: 'AI & CONVERSATION',
        label: 'Audio (TTS & STT)',
        capability: 'cep.call + audio.speech',
        description: 'Synthesize speech, transcribe audio files, and list available voices and languages.',
        tsExample: `import { cep } from '@cluaiz/cep';

const voices = await cep.call('audio.voices', {});
const langs = await cep.call('audio.languages', {});`,
        multiLangExample: `// Go (cluaiz-cep)
voices, err := client.Call(ctx, "audio.voices", map[string]any{})`,
        methods: [
            ['POST /v1/audio/speech', 'Generate speech audio (WAV/stream) from text'],
            ['POST /v1/audio/transcriptions', 'Transcribe speech audio to text'],
            ['audio.voices', 'List supported TTS voices'],
            ['audio.languages', 'List supported speech/transcription languages'],
        ],
    },
    {
        id: 'memory-notes',
        group: 'MEMORY & KNOWLEDGE',
        label: 'Embeddings, Ingest & Notes',
        capability: 'cep.call',
        description: 'Generate text/image embeddings, extract document text (/v1/ingest), and manage durable Engine notes.',
        tsExample: `import { cep } from '@cluaiz/cep';

const notes = await cep.call('notes.list', {});
await cep.call('notes.create', { text: 'Prefer Rust for core services' });`,
        multiLangExample: `# Python (cluaiz-cep)
notes = client.call("notes.list", {})`,
        methods: [
            ['POST /v1/embeddings', 'Compute text or ONNX image embeddings'],
            ['POST /v1/ingest', 'Extract clean text/chunks from PDF, DOCX, and images'],
            ['notes.list / notes.create', 'List or propose durable memory notes'],
            ['notes.confirm / notes.pin', 'Confirm proposed notes or pin to system prompt'],
            ['notes.invalidate / notes.move', 'Retire outdated notes or move between scopes'],
        ],
    },
    {
        id: 'tools-mcp',
        group: 'TOOLS & AUTOMATION',
        label: 'Tools, Skills & MCP',
        capability: 'cep.call',
        description: 'Discover, install, configure, and execute Engine skills, plugins, and MCP servers.',
        tsExample: `import { cep } from '@cluaiz/cep';

const skills = await cep.call('tools.list', { kind: 'skill' });
const out = await cep.call('tools.call', { id: 'web-search', args: { q: 'cluaiz' } });`,
        multiLangExample: `// Rust (cluaiz-cep)
let skills = client.call("tools.list", json!({ "kind": "skill" })).await?;`,
        methods: [
            ['tools.list / tools.discover', 'List installed tools or discover available ones'],
            ['tools.install / tools.uninstall', 'Install or uninstall a skill, plugin, or MCP server'],
            ['tools.get_settings / set_settings', 'Read or update tool permissions, mode, and user settings'],
            ['tools.cache / tools.clear_cache', 'Inspect or clear tool caches'],
            ['tools.files / read_file / write_file / open_file', 'Inspect or edit tool package files'],
            ['tools.call', 'Execute an installed tool directly'],
        ],
    },
    {
        id: 'automation-prompts',
        group: 'TOOLS & AUTOMATION',
        label: 'Flows & Prompts',
        capability: 'cep.call',
        description: 'Create, validate, enable, and run automation workflows and manage system prompt overrides.',
        tsExample: `import { cep } from '@cluaiz/cep';

const flows = await cep.call('flows.list', {});
await cep.call('flows.run', { id: 'daily-summary' });`,
        multiLangExample: `# Python (cluaiz-cep)
prompts = client.call("prompts.list", {})`,
        methods: [
            ['flows.list / get / validate / save / remove', 'Manage automation flow definitions'],
            ['flows.enable / disable', 'Toggle flow active state'],
            ['flows.run / rerun_from / runs / run_get / schema', 'Execute flows and inspect run history'],
            ['prompts.list / get / set / reset / history', 'Manage managed Engine prompt templates'],
        ],
    },
    {
        id: 'system-config',
        group: 'SYSTEM, FS & SECURITY',
        label: 'System, Config & KV',
        capability: 'cep.call',
        description: 'Inspect Engine health, running tasks, GGUF/ONNX/optimization config, KV cache, and storage status.',
        tsExample: `import { cep } from '@cluaiz/cep';

const info = await cep.call('system.info', {});
const cfg = await cep.call('config.get', { section: 'optimization' });`,
        multiLangExample: `// Go (cluaiz-cep)
info, err := client.Call(ctx, "system.info", map[string]any{})`,
        methods: [
            ['GET /health', 'Check Engine liveness'],
            ['system.info / live / ps / plan / exec / audit / update_check', 'System diagnostics, process list, and execution planning'],
            ['config.get / config.set', 'Read/write sections: gguf, onnx, optimization, context, storage, kv'],
            ['kv.status / kv.delete / kv.clear', 'Manage saved KV caches'],
            ['storage.status / storage.clean', 'Check or clean temporary Engine media'],
            ['tasks.list', 'List active background Engine tasks'],
        ],
    },
    {
        id: 'fs-permissions',
        group: 'SYSTEM, FS & SECURITY',
        label: 'Workspace, FS & Permissions',
        capability: 'cep.call',
        description: 'Manage Engine workspace files, agent memory, API tokens, and tool approval gates.',
        tsExample: `import { cep } from '@cluaiz/cep';

const ws = await cep.call('workspace.get', {});
const approvals = await cep.call('approvals.list', {});`,
        multiLangExample: `# Python (cluaiz-cep)
ws = client.call("workspace.get", {})`,
        methods: [
            ['fs.read / fs.*', 'Read authorized Engine host files'],
            ['workspace.get / set / index / item / memory / remember / forget', 'Manage workspace path and agent memory'],
            ['tokens.list / create / revoke', 'Manage scoped Engine access tokens'],
            ['approvals.list / approve / reject', 'Approve or reject pending tool execution gates'],
        ],
    },
];

/** Two-column directory + reference stage for all 15 @cluaiz/cep Engine domains. */
export function AppStudioCepTab() {
    const [selectedId, setSelectedId] = useState(CEP_DOMAINS[0].id);
    const [search, setSearch] = useState('');
    const [copiedText, setCopiedText] = useState<string | null>(null);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return CEP_DOMAINS;
        return CEP_DOMAINS.filter(i =>
            i.label.toLowerCase().includes(q)
            || i.description.toLowerCase().includes(q)
            || i.methods.some(([m]) => m.toLowerCase().includes(q))
        );
    }, [search]);

    const groups = useMemo(() => {
        const map = new Map<string, CepDomainItem[]>();
        for (const item of filtered) {
            const list = map.get(item.group) ?? [];
            list.push(item);
            map.set(item.group, list);
        }
        return Array.from(map.entries());
    }, [filtered]);

    const active = CEP_DOMAINS.find(i => i.id === selectedId) ?? CEP_DOMAINS[0];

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
                            <span className="block text-sm font-black uppercase tracking-wider text-[var(--text-primary)]">Cluaiz CEP</span>
                            <span className="font-mono text-2xs text-[var(--text-muted)]">@cluaiz/cep · POST /v1/cep</span>
                        </div>
                        <span className="rounded-full bg-[var(--accent-color)]/15 px-sm py-0.5 font-mono text-2xs font-bold text-[var(--accent-color)]">
                            {CEP_DOMAINS.length} domains
                        </span>
                    </div>
                    <div className="relative">
                        <Icons.Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                        <Input variant="bare"
                            type="text"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search CEP methods..."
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
                                {active.capability}
                            </span>
                        </div>
                        <p className="mt-xs text-sm text-[var(--text-muted)]">{active.description}</p>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => copy(active.tsExample)}>
                        {copiedText === active.tsExample ? 'Copied TS example' : 'Copy TS example'}
                    </Button>
                </div>

                <div className="max-w-4xl space-y-5 p-xl">
                    <div className="grid gap-lg lg:grid-cols-2">
                        <div className="space-y-sm">
                            <h3 className="text-base font-semibold">TypeScript / JS (@cluaiz/cep)</h3>
                            <pre className="overflow-x-auto rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-lg font-mono text-sm leading-relaxed">
                                <code>{active.tsExample}</code>
                            </pre>
                        </div>
                        <div className="space-y-sm">
                            <h3 className="text-base font-semibold">Other Languages (Python / Rust / Go)</h3>
                            <pre className="overflow-x-auto rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-lg font-mono text-sm leading-relaxed">
                                <code>{active.multiLangExample}</code>
                            </pre>
                        </div>
                    </div>

                    <div className="space-y-sm">
                        <h3 className="text-base font-semibold">All Methods in this Domain</h3>
                        <table className="w-full text-left text-base">
                            <thead>
                                <tr className="border-b border-[var(--border-color)] text-sm text-[var(--text-muted)]">
                                    <th className="py-sm pr-lg">Method / Route</th>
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
