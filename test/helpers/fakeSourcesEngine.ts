/** The Engine's file methods, one project, the open workspace and saved connections, in memory behind `fetch`; `on` answers any other method */
type Answer = (params: any) => unknown;
export class EngineError extends Error { constructor(readonly code: number, message: string, readonly data?: unknown) { super(message); } }

export function fakeEngine() {
    const files = new Map<string, string>(), calls: [string, any][] = [];
    const answers = new Map<string, Answer>();
    const gone = (path: string) => new EngineError(-32004, `Not found: ${path}`);
    const under = (path: string) => [...files.keys()].filter(file => file.startsWith(`${path}/`));
    const settings = new Map<string, string>();
    const open = { path: '/home/workspace' };
    /** Like the Engine: a key belongs to the project whose own folder is `path`, whichever workspace is open */
    const keysOf = (p: any) => { if (p.path !== '/code/shop') throw new EngineError(-32010, 'Select a registered project'); };
    const listed = () => ({ user_settings: [...settings.keys()].map(name => ({ name, set: true })) });
    const base: Record<string, Answer> = {
        'projects.list': () => ({ root: '/home/workspace', projects: [{ id: 'shop', name: 'Shop', folder: '/home/workspace/shop', work_dir: '/code/shop' }] }),
        'workspace.get': () => ({ path: open.path }),
        'workspace.set': p => { open.path = p.path; return { path: p.path }; },
        // Like the Engine: a connection belongs to the project open now
        'tools.get_settings': listed,
        'tools.set_settings': p => {
            for (const [name, value] of Object.entries<string>(p.patch.user_settings)) {
                if (open.path !== '/code/shop') throw new EngineError(-32010, 'Select a registered project');
                if (value) settings.set(name, value); else settings.delete(name);
            }
            return listed();
        },
        'web.connections': p => { keysOf(p); return { project_id: 'shop', connections: [...settings.keys()].filter(name => name.startsWith('connection:shop:')) }; },
        'web.connect': ({ name, path, ...key }) => {
            keysOf({ path });
            settings.set(`connection:shop:${name}`, JSON.stringify(key)); return { connection: `connection:shop:${name}` };
        },
        'web.disconnect': p => { keysOf(p); settings.delete(`connection:shop:${p.name}`); return { connection: `connection:shop:${p.name}` }; },
        'fs.write': p => { files.set(p.path, p.text); return { path: p.path, bytes: p.text.length }; },
        'fs.read': p => { if (!files.has(p.path)) throw gone(p.path); return { path: p.path, size: 1, binary: false, text: files.get(p.path) }; },
        'fs.delete': p => { const all = files.has(p.path) ? [p.path] : under(p.path); if (!all.length) throw gone(p.path); all.forEach(file => files.delete(file)); return { path: p.path }; },
        'fs.list': p => {
            const all = under(p.path); if (!all.length) throw gone(p.path);
            const names = [...new Set(all.map(file => file.slice(p.path.length + 1).split('/')[0]))];
            return { truncated: false, skipped: 0, items: names.map(name => ({ path: name, name, is_folder: !files.has(`${p.path}/${name}`), size: 1, modified: '2026-12-23T00:00:00Z' })) };
        },
    };
    globalThis.fetch = (async (_url: unknown, init: any) => {
        const { id, method, params } = JSON.parse(init.body);
        calls.push([method, params]);
        await new Promise(resolve => setTimeout(resolve, 1));
        const reply = (value: object) => new Response(JSON.stringify({ jsonrpc: '2.0', id, ...value }), { headers: { 'content-type': 'application/json' } });
        try {
            const answer = answers.get(method) ?? base[method];
            if (!answer) throw new EngineError(-32601, `No such method: ${method}`);
            return reply({ result: await answer(params) });
        } catch (error) {
            const { code = -32603, message, data } = error as EngineError;
            return reply({ error: { code, message, data } });
        }
    }) as typeof fetch;
    return { files, calls, settings, open, on: (method: string, answer: Answer) => void answers.set(method, answer),
        fail: (method: string, code: number, message: string) => void answers.set(method, () => { throw new EngineError(code, message); }),
        reset: () => { files.clear(); calls.length = 0; answers.clear(); settings.clear(); open.path = '/home/workspace'; } };
}
