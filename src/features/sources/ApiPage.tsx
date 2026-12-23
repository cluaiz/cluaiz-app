import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { EmptyState, toast } from '@cluaiz/ui/feedback';
import { Field } from '@cluaiz/ui/form';
import { Send, KeyRound, Link2, Pencil, Plug, Plus, FileText, Tag, Trash2 } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Dropdown } from '@cluaiz/ui/select';
import { errorMessage } from '../../api/client/errors';
import { METHODS } from '../automation/nodes/web/webFields';
import { apiProblem, endpointProblem, forgetKey, keepKey, type ApiDraft } from './apiKey';
import { changeSource } from './disk';
import { EditSource, InlineForm, useSave } from './EditSource';
import { EndpointTest } from './EndpointTest';
import type { Home } from './kinds';
import { typedUrl, type Endpoint, type Source } from './record';
import { SignIn, signInText } from './SignIn';
import { Column, Menu, Rows, SourceHeader } from './SourceParts';

export type ApiSource = Extract<Source, { kind: 'api' }>;
type Open = { about: true } | { access: true } | { add: true } | { edit: string } | { test: string } | null;

/** One API: how it lets a call in, and its endpoints, each with a test */
export function ApiPage({ home, source, onChange, onRemove }: { home: Home; source: ApiSource; onChange: (source: Source) => void; onRemove: () => void }) {
    const [open, setOpen] = useState<Open>(null);
    const { api } = source, close = () => setOpen(null);
    const keep = async (endpoints: (now: Endpoint[]) => Endpoint[]) => onChange(await changeSource(home.base, source, now => ({ ...now, api: { ...now.api, endpoints: endpoints(now.api.endpoints) } })));
    const remove = (endpoint: Endpoint) => void keep(now => now.filter(item => item.name !== endpoint.name)).catch(reason => toast.error(errorMessage(reason)));
    const saved = (next: Source) => { onChange(next); close(); };
    return <Column label={source.name}>
        {open && 'about' in open ? <EditSource home={home} source={source} onClose={close} onSaved={saved} />
            : open && 'access' in open ? <AccessForm home={home} source={source} onClose={close} onSaved={saved} />
            : <div className="space-y-md">
                <SourceHeader name={source.name} line={`${api.base.replace(/^https:\/\//, '')} · ${signInText(api.sign_in)}`}>
                    {api.endpoints.length > 0 && <Button onClick={() => setOpen({ add: true })}><Plus className="h-4 w-4" />Add endpoint</Button>}
                    <Menu label={`More for ${source.name}`} options={[
                        { value: 'edit', label: 'Edit', icon: Pencil, onSelect: () => setOpen({ about: true }) },
                        { value: 'access', label: 'Address and key', icon: KeyRound, onSelect: () => setOpen({ access: true }) },
                        { type: 'separator' }, { value: 'remove', label: 'Delete', icon: Trash2, danger: true, onSelect: onRemove }]} />
                </SourceHeader>
                {source.note && <p className="text-base text-[var(--text-secondary)]">{source.note}</p>}
            </div>}
        {open && 'add' in open && <EndpointForm source={source} onClose={close} onSave={next => keep(now => [...now, next]).then(close)} />}
        {!api.endpoints.length && !(open && 'add' in open) && <EmptyState icon={<Plug />} title="No endpoints yet" description="An endpoint is one call your chats can make, such as the list of orders."
            action={<Button onClick={() => setOpen({ add: true })}><Plus className="h-4 w-4" />Add endpoint</Button>} />}
        {api.endpoints.length > 0 && <Rows label="Endpoints">{api.endpoints.map(item => <li key={item.name}>
            {open && 'edit' in open && open.edit === item.name
                ? <div className="p-md"><EndpointForm source={source} endpoint={item} onClose={close} onSave={next => keep(now => now.map(one => one.name === item.name ? next : one)).then(close)} /></div>
                : <div className="flex items-center gap-md py-md pl-lg pr-sm hover:bg-[var(--bg-tertiary)]">
                    <span className="w-16 shrink-0 font-mono text-sm font-semibold text-[var(--text-secondary)]">{item.method}</span>
                    <span className="min-w-0 flex-1 text-base">
                        <span className="block truncate text-[var(--text-primary)]" title={item.name}>{item.name}</span>
                        {item.note && <span className="block truncate text-sm text-[var(--text-secondary)]" title={item.note}>{item.note}</span>}
                    </span>
                    <span className="max-w-[35%] shrink-0 truncate font-mono text-sm text-[var(--text-secondary)]" title={item.path}>{item.path}</span>
                    <Button size="sm" variant="secondary" aria-label={`Test ${item.name}`} onClick={() => setOpen(open && 'test' in open && open.test === item.name ? null : { test: item.name })}>Test</Button>
                    <Menu label={`More for ${item.name}`} options={[
                        { value: 'edit', label: 'Edit', icon: Pencil, onSelect: () => setOpen({ edit: item.name }) },
                        { value: 'remove', label: 'Remove', icon: Trash2, danger: true, onSelect: () => remove(item) }]} />
                </div>}
            {open && 'test' in open && open.test === item.name && <EndpointTest home={home} api={api} endpoint={item} onClose={close} />}
        </li>)}</Rows>}
    </Column>;
}

function EndpointForm({ source, endpoint, onSave, onClose }: { source: ApiSource; endpoint?: Endpoint; onSave: (endpoint: Endpoint) => Promise<void>; onClose: () => void }) {
    const [draft, setDraft] = useState<Endpoint>(endpoint ?? { name: '', method: source.api.methods[0], path: '', note: '' });
    const { busy, error, save } = useSave();
    const set = (part: Partial<Endpoint>) => setDraft(now => ({ ...now, ...part }));
    const done = () => void save(async () => {
        const problem = endpointProblem(source.api, draft, source.api.endpoints.filter(item => item !== endpoint));
        if (!problem) await onSave({ ...draft, name: draft.name.trim(), path: draft.path.trim(), note: draft.note?.trim() });
        return problem;
    });
    return <InlineForm label={endpoint ? `Edit ${endpoint.name}` : 'New endpoint'} busy={busy} error={error} action={endpoint ? 'Save' : 'Add'} onSave={done} onCancel={onClose}>
        <Field label="Name"><Input leftIcon={<Tag />} autoFocus value={draft.name} maxLength={80} onChange={event => set({ name: event.target.value })} /></Field>
        <div className="grid gap-md sm:grid-cols-[8rem_1fr]">
            <Field label="Method"><Dropdown icon={<Send size={14} className="text-[var(--text-muted)]" />} aria-label="Method" className="w-full" triggerClassName="w-full" value={draft.method} options={source.api.methods.map(value => ({ value, label: value }))} onChange={method => set({ method })} /></Field>
            <Field label="Path"><Input leftIcon={<Link2 />} spellCheck={false} value={draft.path} onChange={event => set({ path: event.target.value })} /></Field>
        </div>
        <Field label="Note for chats" description="What it gives, and when to call it"><Input leftIcon={<FileText />} value={draft.note ?? ''} maxLength={300} onChange={event => set({ note: event.target.value })} /></Field>
    </InlineForm>;
}

/** Address, sign-in and methods. The Engine never gives a key back, so a change types it again */
function AccessForm({ home, source, onSaved, onClose }: { home: Home; source: ApiSource; onSaved: (source: Source) => void; onClose: () => void }) {
    const { base, sign_in, methods, connection } = source.api;
    const [draft, setDraft] = useState<ApiDraft>({ base, sign_in, methods, secret: '', parameter: '' });
    const { busy, error, save } = useSave();
    const set = (part: Partial<ApiDraft>) => setDraft(now => ({ ...now, ...part }));
    const work = async () => {
        const problem = apiProblem(draft);
        if (problem) return problem;
        const kept = await keepKey(home, source.id, draft, connection);
        const next = await changeSource(home.base, source, now => ({ ...now, api: { ...now.api, base: typedUrl(draft.base)!.href.replace(/\/+$/, ''), sign_in: draft.sign_in, methods: draft.methods, connection: kept } }));
        if (!kept) await forgetKey(home, connection);
        onSaved(next);
        return null;
    };
    return <InlineForm label="Address and key" busy={busy} error={error} onCancel={onClose} onSave={() => void save(work)}>
        <Field label="Address"><Input leftIcon={<Plug />} autoFocus spellCheck={false} value={draft.base} onChange={event => set({ base: event.target.value })} /></Field>
        <SignIn draft={draft} set={set} home={home} />
        {connection && draft.sign_in !== 'none' && <p className="text-sm text-[var(--text-secondary)]">Type the key again to save a change.</p>}
        <Field label="Methods chats may use" description="You are asked before a call that changes something, and before every call that uses a key.">
            <Dropdown icon={<Send size={14} className="text-[var(--text-muted)]" />} select="multiple" aria-label="Methods chats may use" className="w-full" triggerClassName="w-full" values={draft.methods} options={METHODS.map(method => ({ value: method, label: method }))}
                onValuesChange={next => set({ methods: METHODS.filter(method => next.includes(method)) })} /></Field>
    </InlineForm>;
}
