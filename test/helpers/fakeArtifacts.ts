/** The part of the Engine that keeps artifacts and lists the sent files, in memory, as docs/api/cep of the Engine describes it. */
type Params = Record<string, any>;
interface Version { number: number; created: string; size: number; extension: string; session_id: string; message_id: string | null; key: string; text?: string; data_base64?: string }
interface Item { id: string; title: string; named: boolean; type: string; project_id: string | null; starred: boolean; pinned: boolean; created: string; versions: Version[] }

export class FakeError extends Error { constructor(readonly code: number, readonly type: string, message = type) { super(message); } }
const KNOWN: Record<string, string[]> = {
    'artifacts.save': ['session_id', 'key', 'title', 'type', 'extension', 'text', 'data_base64', 'message_id', 'id'],
    'artifacts.list': ['project_id', 'personal', 'type', 'starred', 'pinned', 'query', 'limit', 'after'],
    'artifacts.get': ['id', 'version', 'content'], 'artifacts.update': ['id', 'title', 'starred', 'pinned'], 'artifacts.delete': ['id', 'mode'],
    'artifacts.restore': ['id', 'version'], 'artifacts.separate': ['id', 'version'], 'sessions.files': ['project_id', 'query', 'type', 'limit', 'after'],
};

export class FakeArtifacts {
    items: Item[] = [];
    /** The saves of deleted items: they are not taken again */
    private gone = new Set<string>();
    /** Whether a bin takes what is deleted */
    bin = true;
    /** Every call, in order */
    asked: { method: string; params: Params }[] = [];
    chats = new Set<string>();
    files: Params[] = [];
    /** How many answers of `sessions.files` still say that it is building; the files come in with them */
    building = 0;
    /** Set: the next calls fail with this */
    fails: (() => Error | undefined) | null = null;
    private count = 0;
    private clock = Date.parse('2026-12-25T09:00:00Z');
    private now = () => new Date(this.clock += 60_000).toISOString();

    view({ versions, named: _, ...item }: Item) {
        const last = versions.at(-1)!;
        return { ...item, extension: last.extension, size: last.size, version: last.number, session_id: last.session_id, message_id: last.message_id, updated: last.created };
    }
    private find(id: string): Item {
        const item = this.items.find(item => item.id === id);
        if (!item) throw new FakeError(-32004, 'artifact_not_found');
        return item;
    }
    private page<T>(all: T[], { limit = 50, after }: Params, name: 'artifacts' | 'files') {
        const from = Number(after ?? 0), part = all.slice(from, from + limit);
        return { [name]: part, total: all.length, next: from + limit < all.length ? String(from + limit) : null };
    }

    reply(method: string, params: Params = {}): any {
        this.asked.push({ method, params: JSON.parse(JSON.stringify(params)) });
        const failure = this.fails?.();
        if (failure) throw failure;
        if (method === 'rpc.discover') return { methods: Object.keys(KNOWN).filter(name => name.startsWith(`${params.group}.`)).map(name => ({ name })) };
        const strange = Object.keys(params).find(name => params[name] !== undefined && !KNOWN[method]?.includes(name));
        if (!KNOWN[method] || strange) throw new FakeError(KNOWN[method] ? -32602 : -32601, 'invalid', `unknown ${strange ?? method}`);
        const { id } = params;
        if (method === 'artifacts.save') {
            const { session_id, key, title, type, extension, text, data_base64, message_id = null } = params;
            if (!this.chats.has(session_id)) throw new FakeError(-32004, 'session_not_found');
            if (this.gone.has(`${session_id}\n${key}`)) throw new FakeError(-32004, 'artifact_deleted');
            const again = this.items.find(item => item.versions.some(version => version.session_id === session_id && version.key === key));
            if (again) return { artifact: this.view(again), saved: 'same' };
            const named = id && this.items.find(item => item.id === id);
            const item = named || this.items.find(item => item.type === type && item.title === title && item.versions.at(-1)!.session_id === session_id);
            const created = this.now(), size = Buffer.byteLength(text ?? data_base64, text === undefined ? 'base64' : 'utf8');
            const version = { created, size, extension, session_id, message_id, key, text, data_base64 };
            if (item) { item.versions.push({ number: item.versions.at(-1)!.number + 1, ...version }); return { artifact: this.view(item), saved: 'version' }; }
            const made: Item = { id: `a_${++this.count}`, title, named: false, type, project_id: null, starred: false, pinned: false, created, versions: [{ number: 1, ...version }] };
            this.items.push(made);
            return { artifact: this.view(made), saved: 'new' };
        }
        if (method === 'artifacts.list') {
            const all = this.items.filter(item => (!params.project_id || item.project_id === params.project_id) && (!params.personal || !item.project_id)).map(item => this.view(item)).sort((a, b) => b.updated.localeCompare(a.updated));
            return this.page(all, params, 'artifacts');
        }
        if (method === 'artifacts.get') {
            const item = this.find(id), version = params.version ? item.versions.find(({ number }) => number === params.version) : item.versions.at(-1);
            if (!version) throw new FakeError(-32004, 'version_not_found');
            const { text, data_base64 } = version;
            return { artifact: this.view(item), versions: item.versions.map(({ number, created, size, extension, session_id, message_id }) => ({ number, created, size, extension, session_id, message_id })),
                ...(params.content === false ? {} : text === undefined ? { data_base64 } : { text }) };
        }
        if (method === 'artifacts.update') { const item = this.find(id); for (const name of ['title', 'starred', 'pinned'] as const) if (params[name] !== undefined) (item as any)[name] = params[name]; return this.view(item); }
        if (method === 'artifacts.delete') {
            const item = this.find(id);
            if (params.mode === 'bin' && !this.bin) throw new FakeError(-32005, 'no_bin');
            for (const { session_id, key } of item.versions) this.gone.add(`${session_id}\n${key}`);
            this.items = this.items.filter(other => other !== item);
            return { id, went: params.mode ?? (this.bin ? 'bin' : 'permanent') };
        }
        if (method === 'artifacts.restore') {
            const item = this.find(id);
            if (!params.version) throw new FakeError(-32602, 'invalid', 'version is missing');
            const old = item.versions.find(({ number }) => number === params.version);
            if (!old) throw new FakeError(-32004, 'artifact_not_found');
            item.versions.push({ ...old, number: item.versions.at(-1)!.number + 1, created: this.now(), key: '' });
            return this.view(item);
        }
        if (method === 'artifacts.separate') {
            const item = this.find(id), version = item.versions.find(({ number }) => number === params.version);
            if (!version || item.versions.length < 2) throw new FakeError(-32602, 'invalid', 'It has one version');
            item.versions = item.versions.filter(other => other !== version);
            const made: Item = { ...item, id: `a_${++this.count}`, starred: false, pinned: false, versions: [{ ...version, number: 1 }] };
            this.items.push(made);
            return { artifact: this.view(made), from: this.view(item) };
        }
        const ready = this.building ? this.files.slice(0, Math.ceil(this.files.length / (this.building + 1))) : this.files, building = this.building > 0;
        const page = this.page(ready, params, 'files');
        if (building && !page.next) this.building--;
        return { ...page, building };
    }

    /** One JSON-RPC request, as `/v1/cep` answers it. */
    answer({ id, method, params }: { id: number; method: string; params?: Params }) {
        try { return { jsonrpc: '2.0', id, result: this.reply(method, params) }; }
        catch (error) {
            if (!(error instanceof FakeError)) throw error;
            return { jsonrpc: '2.0', id, error: { code: error.code, message: error.message, data: { type: error.type } } };
        }
    }
}
