import { useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { EmptyState, toast } from '@cluaiz/ui/feedback';
import { Field } from '@cluaiz/ui/form';
import { Pencil, Plus, Plug, Trash2 } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';
import { Dropdown } from '@cluaiz/ui/select';
import { errorMessage } from '../../api/client/errors';
import { CONNECTION_KINDS } from '../automation/nodes/http/Connections';
import { ApiFields } from './ApiFields';
import { apiProblem, endpointProblem, forgetKey, keepKey, type ApiDraft } from './apiKey';
import { changeSource } from './disk';
import { EndpointTest } from './EndpointTest';
import type { Home } from './kinds';
import type { Endpoint, Source } from './record';
import { useSave } from './SourceDialogs';

export type ApiSource = Extract<Source, { kind: 'api' }>;
type Open = { edit: Endpoint | null } | { test: Endpoint } | { access: true } | null;

/** One external API: how chats sign in to it, and its endpoints with a test */
export function ApiPage({ home, source, onChange }: { home: Home; source: ApiSource; onChange: (source: Source) => void }) {
    const [open, setOpen] = useState<Open>(null);
    const { api } = source;
    const keep = async (endpoints: (now: Endpoint[]) => Endpoint[]) => onChange(await changeSource(home.base, source, now => ({ ...now, api: { ...now.api, endpoints: endpoints(now.api.endpoints) } })));
    const remove = (endpoint: Endpoint) => void keep(now => now.filter(item => item.name !== endpoint.name)).catch(reason => toast.error(errorMessage(reason)));
    const add = <Button size="sm" onClick={() => setOpen({ edit: null })}><Plus className="h-3.5 w-3.5" />Add endpoint</Button>;
    return <>
        <div className="flex items-center gap-md rounded-[var(--radius-md)] border border-[var(--border-color)] px-md py-sm">
            <span className="min-w-0 flex-1 text-sm text-[var(--text-secondary)]">
                <span className="block truncate text-base text-[var(--text-primary)]">{api.base}</span>
                Sign-in: {CONNECTION_KINDS.find(item => item.value === api.sign_in)?.label ?? 'None'} · {api.methods.join(', ')}
            </span>
            <Button size="sm" variant="outline" onClick={() => setOpen({ access: true })}>Change</Button>
        </div>
        <div className="flex items-center gap-sm"><h3 className="flex-1 text-sm font-medium text-[var(--text-secondary)]">Endpoints</h3>{api.endpoints.length > 0 && add}</div>
        {!api.endpoints.length && <EmptyState icon={<Plug />} title="No endpoints yet" description="Add the calls chats should know, each with a path and a note." action={add} />}
        {api.endpoints.length > 0 && <ul aria-label="Endpoints" className="divide-y divide-[var(--border-color)] rounded-[var(--radius-md)] border border-[var(--border-color)]">
            {api.endpoints.map(item => <li key={item.name} className="flex items-center gap-md px-md py-sm">
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-medium text-[var(--text-primary)]">{item.name}</span>
                    <span className="block truncate text-sm text-[var(--text-muted)]"><span className="font-mono">{item.method} {item.path}</span>{item.note ? ` · ${item.note}` : ''}</span>
                </span>
                <Button size="sm" variant="outline" aria-label={`Test ${item.name}`} onClick={() => setOpen({ test: item })}>Test</Button>
                <IconButton size="sm" aria-label={`Edit ${item.name}`} onClick={() => setOpen({ edit: item })}><Pencil className="h-4 w-4" /></IconButton>
                <IconButton size="sm" aria-label={`Remove ${item.name}`} onClick={() => remove(item)}><Trash2 className="h-4 w-4" /></IconButton>
            </li>)}
        </ul>}
        {open && 'test' in open && <EndpointTest home={home} api={api} endpoint={open.test} onClose={() => setOpen(null)} />}
        {open && 'edit' in open && <EndpointDialog source={source} endpoint={open.edit} onClose={() => setOpen(null)}
            onSave={async next => { await keep(now => open.edit ? now.map(item => item.name === open.edit!.name ? next : item) : [...now, next]); setOpen(null); }} />}
        {open && 'access' in open && <AccessDialog home={home} source={source} onClose={() => setOpen(null)} onSaved={next => { onChange(next); setOpen(null); }} />}
    </>;
}

function EndpointDialog({ source, endpoint, onSave, onClose }: { source: ApiSource; endpoint: Endpoint | null; onSave: (endpoint: Endpoint) => Promise<void>; onClose: () => void }) {
    const [draft, setDraft] = useState<Endpoint>(endpoint ?? { name: '', method: source.api.methods[0], path: '', note: '' });
    const { busy, save, footer } = useSave();
    const set = (part: Partial<Endpoint>) => setDraft(now => ({ ...now, ...part }));
    const others = source.api.endpoints.filter(item => item !== endpoint);
    return <Dialog open size="md" onClose={onClose} title={endpoint ? `Edit ${endpoint.name}` : 'Add endpoint'} footer={footer}
        onSubmit={event => { event.preventDefault(); void save(async () => endpointProblem(source.api, draft, others), () => onSave({ ...draft, name: draft.name.trim(), path: draft.path.trim(), note: draft.note?.trim() })); }}
        actions={[{ label: 'Cancel', onClick: onClose }, { label: 'Save', type: 'submit', loading: busy }]}>
        <div className="space-y-md">
            <Field label="Name" required><Input sizeVariant="sm" value={draft.name} maxLength={80} onChange={event => set({ name: event.target.value })} /></Field>
            <Field label="Method"><Dropdown size="sm" aria-label="Method" className="w-full" triggerClassName="w-full" value={draft.method} options={source.api.methods.map(value => ({ value, label: value }))} onChange={method => set({ method })} /></Field>
            <Field label="Path" required description={`After ${source.api.base}, such as /orders?limit=10`}><Input sizeVariant="sm" value={draft.path} onChange={event => set({ path: event.target.value })} /></Field>
            <Field label="Note" description="What it gives, and when to call it"><Input sizeVariant="sm" value={draft.note ?? ''} maxLength={300} onChange={event => set({ note: event.target.value })} /></Field>
        </div>
    </Dialog>;
}

/** Address, sign-in and methods. The Engine never gives a key back, so a change types it again */
function AccessDialog({ home, source, onSaved, onClose }: { home: Home; source: ApiSource; onSaved: (source: Source) => void; onClose: () => void }) {
    const { base, sign_in, methods, connection } = source.api;
    const [draft, setDraft] = useState<ApiDraft>({ base, sign_in, methods, secret: '', parameter: '' });
    const { busy, save, footer } = useSave();
    const work = async () => {
        const kept = await keepKey(home, source.id, draft, connection);
        const next = await changeSource(home.base, source, now => ({ ...now, api: { ...now.api, base: draft.base.trim().replace(/\/+$/, ''), sign_in: draft.sign_in, methods: draft.methods, connection: kept } }));
        if (!kept) await forgetKey(home, connection);
        onSaved(next);
    };
    return <Dialog open size="md" onClose={onClose} dismissible={!busy} title={`Change ${source.name}`} description={connection ? 'Type the key again to save a change.' : undefined} footer={footer}
        onSubmit={event => { event.preventDefault(); void save(async () => apiProblem(draft), work); }}
        actions={[{ label: 'Cancel', onClick: onClose, disabled: busy }, { label: 'Save', type: 'submit', loading: busy }]}>
        <div className="space-y-md"><ApiFields draft={draft} home={home} set={part => setDraft(now => ({ ...now, ...part }))} /></div>
    </Dialog>;
}
