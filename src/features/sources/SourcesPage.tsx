import { useCallback, useEffect, useState } from 'react';
import { BackButton, Button, IconButton } from '@cluaiz/ui/button';
import { EmptyState, PageSkeleton, toast } from '@cluaiz/ui/feedback';
import { ExternalLink, Globe, Pencil, Plus, Trash2 } from '@cluaiz/ui/icon';
import { Dialog } from '@cluaiz/ui/overlay';
import { errorMessage } from '../../api/client/errors';
import { ApiPage } from './ApiPage';
import { FOLDERS, listSources, removeSource, type Place } from './disk';
import { kindOf, type Home } from './kinds';
import { openSite } from './openSite';
import type { Source } from './record';
import { refreshSite, unread } from './refresh';
import { AddSource, EditSource } from './SourceDialogs';
import { WebsitePage } from './WebsitePage';

type Open = { add: true } | { edit: Source } | { remove: Source } | null;

/** "Websites & APIs" of a home: one list of its websites, APIs and links, in the folders the user named */
export function SourcesPage({ home, openId, onOpen, onBack }: { home: Home; openId?: string; onOpen: (id?: string) => void; onBack: () => void }) {
    const [state, setState] = useState<{ sources: Source[]; broken: Place[] } | null>(null);
    const [error, setError] = useState('');
    const [open, setOpen] = useState<Open>(null);
    const [busy, setBusy] = useState(false);
    const load = useCallback(() => listSources(home.base).then(next => { setState(next); setError(''); }, reason => setError(errorMessage(reason))), [home.base]);
    useEffect(() => { void load(); }, [load]);
    const done = () => { setOpen(null); void load(); };
    const remove = async (source: Source) => {
        setBusy(true);
        try { await kindOf(source).release?.(source, home); await removeSource(home.base, source); toast.success(`${source.name} removed`); done(); }
        catch (reason) { toast.error(errorMessage(reason)); }
        finally { setBusy(false); }
    };
    const sources = state?.sources ?? [];
    const add = <Button size="sm" disabled={!state} onClick={() => setOpen({ add: true })}><Plus className="h-3.5 w-3.5" />Add</Button>;
    const opened = sources.find(item => item.id === openId && item.kind !== 'link');
    const change = (next: Source) => setState(now => now && { ...now, sources: now.sources.map(item => item.id === next.id ? next : item) });
    if (opened) return <section aria-label={opened.name} className="min-h-0 flex-1 space-y-md overflow-y-auto pb-md">
        <div className="flex items-center gap-sm">
            <BackButton onClick={() => onOpen()} label="Back to Websites & APIs" />
            <div className="min-w-0 flex-1">
                <h2 className="truncate text-base font-semibold text-[var(--text-primary)]">{opened.name}</h2>
                {opened.note && <p className="truncate text-sm text-[var(--text-muted)]">{opened.note}</p>}
            </div>
        </div>
        {opened.kind === 'api' && <ApiPage home={home} source={opened} onChange={change} />}
        {opened.kind === 'website' && <WebsitePage key={opened.id} home={home} source={opened} onChange={change} />}
    </section>;
    return <section aria-label="Websites & APIs" className="min-h-0 flex-1 space-y-md overflow-y-auto pb-md">
        <div className="flex items-center gap-sm">
            <BackButton onClick={onBack} label={`Back to ${home.name}`} />
            <h2 className="min-w-0 flex-1 truncate text-base font-semibold text-[var(--text-primary)]">Websites & APIs</h2>
            {sources.length > 0 && add}
        </div>
        {error && <p role="alert" className="text-sm text-[var(--status-error)]">{error} <Button size="sm" variant="ghost" onClick={() => void load()}>Try again</Button></p>}
        {!state && !error && <PageSkeleton variant="list" label="Loading websites and APIs" />}
        {state && !sources.length && <EmptyState icon={<Globe />} title="Nothing added yet" description={`Add a website, an API or a link, and chats in ${home.name} can use it.`} action={add} />}
        {sources.length > 0 && <ul aria-label="Sources" className="divide-y divide-[var(--border-color)] rounded-[var(--radius-md)] border border-[var(--border-color)]">
                {sources.map(source => <Row key={source.id} source={source} onOpen={() => source.kind === 'link' ? openSite(source.url) : onOpen(source.id)} onEdit={() => setOpen({ edit: source })} onRemove={() => setOpen({ remove: source })} />)}
            </ul>}
        {state?.broken.map(({ kind, id }) => <p key={kind + id} role="note" className="text-xs text-[var(--status-warning)]">The record in sources/{FOLDERS[kind]}/{id} cannot be read.</p>)}
        {open && 'add' in open && state && <AddSource home={home} onAdded={source => { done(); if (source.kind === 'website') void refreshSite(home.base, source, unread(source)); if (source.kind !== 'link') onOpen(source.id); }} onClose={() => setOpen(null)} />}
        {open && 'edit' in open && <EditSource home={home} source={open.edit} onSaved={done} onClose={() => setOpen(null)} />}
        {open && 'remove' in open && <Dialog open size="sm" tone="danger" onClose={() => setOpen(null)} title={`Remove ${open.remove.name}?`}
            description="Its record and saved copies are deleted, and chats can no longer use it. This cannot be undone."
            actions={[{ label: 'Cancel', onClick: () => setOpen(null) }, { label: 'Remove', danger: true, loading: busy, onClick: () => void remove(open.remove) }]} />}
    </section>;
}

function Row({ source, onOpen, onEdit, onRemove }: { source: Source; onOpen: () => void; onEdit: () => void; onRemove: () => void }) {
    const kind = kindOf(source);
    return <li className="flex items-center gap-md px-md py-sm">
        <kind.icon className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 rounded-[var(--radius-sm)] text-left focus-visible:outline focus-visible:outline-2">
            <span className="block truncate text-base font-medium text-[var(--text-primary)]">{source.name}</span>
            <span className="block truncate text-sm text-[var(--text-muted)]">{[kind.label, kind.where(source), source.note].filter(Boolean).join(' · ')}</span>
        </button>
        {source.kind === 'link' && <IconButton size="sm" aria-label={`Open ${source.name}`} onClick={onOpen}><ExternalLink className="h-4 w-4" /></IconButton>}
        <IconButton size="sm" aria-label={`Edit ${source.name}`} onClick={onEdit}><Pencil className="h-4 w-4" /></IconButton>
        <IconButton size="sm" aria-label={`Remove ${source.name}`} onClick={onRemove}><Trash2 className="h-4 w-4" /></IconButton>
    </li>;
}
