import { useCallback, useEffect, useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Plus, Trash2 } from '@cluaiz/ui/icon';
import { Input, PasswordInput } from '@cluaiz/ui/input';
import { toast } from '@cluaiz/ui/feedback';
import { Dialog } from '@cluaiz/ui/overlay';
import { Dropdown } from '@cluaiz/ui/select';
import { errorMessage } from '../../../../api/client/errors';
import { fsApi } from '../../../../api/engine/fs';
import { useAgentsHome } from '../../../../store/workspace/useAgentsHome';
import { projectsApi, type EngineProject } from '../../../../api/engine/projects/projects.api';
import { connectionNameOk, connectionProblem, connectionRef, listConnections, removeConnection, saveConnection,
    type ConnectionKind, type HttpConnection } from '../../../../api/engine/tools/connections';
import { Row } from '../fields';
import { METHODS } from '../web/webFields';

const KINDS: { value: ConnectionKind; label: string; description: string }[] = [
    { value: 'bearer', label: 'Bearer token', description: 'Authorization: Bearer <secret>' },
    { value: 'api_key', label: 'API key header', description: 'x-api-key: <secret>' },
    { value: 'basic', label: 'Basic (user:password)', description: 'Authorization: Basic, from user:password' },
    { value: 'api_key_query', label: 'API key in the query', description: 'The key as one query parameter' },
];
const same = (a: string, b: string) => a.replace(/[\\/]+$/, '').replace(/\\/g, '/').toLowerCase() === b.replace(/[\\/]+$/, '').replace(/\\/g, '/').toLowerCase();

/**
 * The project of the automation being edited (the Agents home) and its saved connections. The Engine saves and lists a
 * connection for the project open in the Engine (`Scope::owner` reads the open workspace), and a run uses its own
 * project (`automation/host/src/http.rs`), so connections are offered only when both are the same project.
 */
export function useConnections() {
    const home = useAgentsHome(store => store.home);
    const [state, setState] = useState<{ project: EngineProject | null; open: boolean; list: HttpConnection[]; error: string } | null>(null);
    const reload = useCallback(async () => {
        if (!home) { setState({ project: null, open: false, list: [], error: '' }); return; }
        try {
            const [workspace, projects] = await Promise.all([fsApi.getWorkspace(), projectsApi.list()]);
            const project = projects.projects.find(item => item.id === home) ?? null;
            const open = Boolean(project && workspace.workspace && same(project.work_dir, workspace.workspace));
            const list = open ? (await listConnections()).filter(item => item.project === home) : [];
            setState({ project, open, list, error: '' });
        } catch (reason) { setState({ project: null, open: false, list: [], error: errorMessage(reason) }); }
    }, [home]);
    useEffect(() => { void reload(); }, [reload]);
    return { state, reload, setList: (list: HttpConnection[]) => setState(now => now && { ...now, list: list.filter(item => item.project === now.project?.id) }) };
}

/** n8n's "Create new credential": name, HTTPS origin, kind, allowed methods, secret. The secret is sent once and never shown again */
export function ConnectionDialog({ project, onSaved, onClose }: { project: EngineProject; onSaved: (ref: string, list: HttpConnection[]) => void; onClose: () => void }) {
    const [name, setName] = useState('');
    const [origin, setOrigin] = useState('https://');
    const [kind, setKind] = useState<ConnectionKind>('bearer');
    const [methods, setMethods] = useState<string[]>(['GET']);
    const [parameter, setParameter] = useState('');
    const [secret, setSecret] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const key = { origin: origin.trim(), kind, methods, secret, ...(kind === 'api_key_query' ? { parameter: parameter.trim() } : {}) };
    const problem = !connectionNameOk(name) ? 'Name it with letters, digits, - or _ (up to 100)' : connectionProblem(key);
    const save = async () => {
        if (problem) { setError(problem); return; }
        setBusy(true); setError('');
        const ref = connectionRef(project.id, name);
        try { onSaved(ref, await saveConnection(ref, key)); }
        catch (reason) { setError(errorMessage(reason)); }
        finally { setBusy(false); }
    };
    return <Dialog open size="md" onClose={onClose} title="New connection" description={`For ${project.name}. The secret is saved in the Engine and never shown again.`}
        onSubmit={event => { event.preventDefault(); void save(); }}
        footer={error ? <span className="text-xs text-[var(--status-error)]" role="alert">{error}</span> : undefined}
        actions={[{ label: 'Cancel', onClick: onClose }, { label: 'Save connection', type: 'submit', loading: busy }]}>
        <div className="space-y-md">
            <Row label="Name" hint={name && connectionNameOk(name) ? <>Steps use <span className="font-mono">{connectionRef(project.id, name)}</span></> : 'Letters, digits, - or _'}>
                <Input sizeVariant="sm" aria-label="Connection name" value={name} placeholder="billing-api" onChange={event => setName(event.target.value)} />
            </Row>
            <Row label="Address (HTTPS origin)" hint="Only requests to this origin can use the connection.">
                <Input sizeVariant="sm" aria-label="Connection address" value={origin} placeholder="https://api.example.com" onChange={event => setOrigin(event.target.value)} />
            </Row>
            <Row label="How the secret is sent">
                <Dropdown size="sm" aria-label="Connection kind" className="w-full" triggerClassName="w-full" value={kind} options={KINDS} onChange={next => setKind(next as ConnectionKind)} />
            </Row>
            {kind === 'api_key_query' && <Row label="Query parameter"><Input sizeVariant="sm" aria-label="Query parameter" value={parameter} placeholder="api_key" onChange={event => setParameter(event.target.value)} /></Row>}
            <Row label="Allowed methods" hint="Every request that uses this connection asks for your approval when it runs.">
                <Dropdown size="sm" select="multiple" aria-label="Allowed methods" className="w-full" triggerClassName="w-full" values={methods} onValuesChange={setMethods} placeholder="Pick methods"
                    options={METHODS.map(method => ({ value: method, label: method }))} />
            </Row>
            <Row label="Secret" hint={kind === 'basic' ? 'user:password' : '8 to 2048 printable characters'}>
                <PasswordInput sizeVariant="sm" aria-label="Connection secret" autoComplete="off" value={secret} onChange={event => setSecret(event.target.value)} />
            </Row>
        </div>
    </Dialog>;
}

/** New connection, and the project's saved connections: with `onChange` (the HTTP node) as a picker of none or one of
 * them; without it (the Connections page) as a list with Remove */
export function ConnectionField({ value, onChange }: { value?: unknown; onChange?: (ref: string | undefined) => void }) {
    const { state, reload, setList } = useConnections();
    const [adding, setAdding] = useState(false);
    const current = typeof value === 'string' ? value : '';
    if (!state) return <p className="text-xs text-[var(--text-muted)]">Reading the connections…</p>;
    if (state.error) return <p className="text-xs text-[var(--status-warning)]">{state.error.includes('not found') || state.error.includes('No installed') ? 'Install HTTP Request in Toolkit to save connections.' : state.error}</p>;
    if (!state.project) return <p className="text-xs text-[var(--text-muted)]">{useAgentsHome.getState().home
        ? 'This project is not registered in the Engine.' : 'Personal automations cannot use a connection: the Engine keeps connections per project.'}</p>;
    const remove = async (item: HttpConnection) => {
        if (!window.confirm(`Remove the connection ${item.name}? Steps that name it stop working.`)) return;
        try { setList(await removeConnection(item.ref)); if (current === item.ref) onChange?.(undefined); }
        catch (reason) { void reload(); toast.error(errorMessage(reason)); }
    };
    return <div className="space-y-sm">
        <div className="flex items-center gap-sm">
            {onChange ? <Dropdown size="sm" aria-label="Connection" className="min-w-0 flex-1" value={current} placeholder="No connection"
                options={[{ value: '', label: 'No connection' }, ...state.list.map(item => ({ value: item.ref, label: item.name, description: item.set ? 'set' : 'not set' })),
                    ...(current && !state.list.some(item => item.ref === current) ? [{ value: current, label: current, description: state.open ? 'not saved in this project' : 'saved names show when the project is open' }] : [])]}
                onChange={next => onChange(next || undefined)} />
                : <p className="min-w-0 flex-1 text-sm text-[var(--text-secondary)]">{state.project.name}: {!state.open ? 'not open in the Engine' : state.list.length ? `${state.list.length} saved` : 'none saved yet'}</p>}
            <Button size="sm" variant="outline" disabled={!state.open} onClick={() => setAdding(true)}><Plus className="h-3.5 w-3.5" />New connection</Button>
        </div>
        {!state.open && <p className="text-xs text-[var(--status-warning)]" role="note">Connections belong to {state.project.name}. Open it in Work to add one.</p>}
        {!onChange && state.list.length > 0 && <ul aria-label="Connections" className="divide-y divide-[var(--border-color)] rounded-[var(--radius-md)] border border-[var(--border-color)]">
            {state.list.map(item => <li key={item.ref} className="flex items-center gap-sm px-sm py-xs text-sm">
                <span className="min-w-0 flex-1 truncate text-[var(--text-primary)]" title={item.ref}>{item.name}</span>
                <span className="text-xs text-[var(--text-muted)]">{item.set ? 'set' : 'not set'}</span>
                <IconButton size="xs" aria-label={`Remove ${item.name}`} onClick={() => void remove(item)}><Trash2 /></IconButton>
            </li>)}
        </ul>}
        {adding && <ConnectionDialog project={state.project} onClose={() => setAdding(false)}
            onSaved={(ref, list) => { setList(list); onChange?.(ref); setAdding(false); }} />}
    </div>;
}
