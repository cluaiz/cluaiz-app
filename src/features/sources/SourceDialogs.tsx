import { useState } from 'react';
import { Field } from '@cluaiz/ui/form';
import { Input, TextArea } from '@cluaiz/ui/input';
import { SelectableCard } from '@cluaiz/ui/choice';
import { Dialog } from '@cluaiz/ui/overlay';
import { errorMessage } from '../../api/client/errors';
import { changeSource, listSources, writeSource } from './disk';
import { KINDS, type Home } from './kinds';
import { FORMAT, nameProblem, slug, type Source } from './record';

type About = { name: string; note: string };
const kept = (about: About) => ({ name: about.name.trim(), note: about.note.trim() });

/** Name and note: the same for every kind */
function AboutFields({ about, set }: { about: About; set: (part: Partial<About>) => void }) {
    return <>
        <Field label="Name" required><Input sizeVariant="sm" value={about.name} maxLength={60} onChange={event => set({ name: event.target.value })} /></Field>
        <Field label="Note" description="When should a chat use it?"><TextArea sizeVariant="sm" rows={2} value={about.note} maxLength={600} onChange={event => set({ note: event.target.value })} /></Field>
    </>;
}

/** What a new or renamed source of this home cannot take: chats find a source by its name, whichever kind it is */
async function taken(base: string, but?: Source) {
    const { sources, broken } = await listSources(base);
    return { names: sources.filter(item => item.kind !== but?.kind || item.id !== but.id).map(item => item.name), folders: [...sources, ...broken].map(item => item.id) };
}

/** Runs a dialog's save: one at a time, the reason in the dialog when it fails */
export function useSave() {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const save = async (check: () => Promise<string | null>, work: () => Promise<void>) => {
        if (busy) return;
        setBusy(true); setError('');
        try { const problem = await check(); if (problem) setError(problem); else await work(); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); }
    };
    return { busy, save, footer: error ? <span role="alert" className="text-xs text-[var(--status-error)]">{error}</span> : undefined };
}

export function AddSource({ home, onAdded, onClose }: { home: Home; onAdded: (source: Source) => void; onClose: () => void }) {
    const [kind, setKind] = useState(KINDS[0]);
    const [drafts, setDrafts] = useState<Record<string, object>>({});
    const [about, setAbout] = useState<About>({ name: '', note: '' });
    const { busy, save, footer } = useSave();
    const draft = drafts[kind.id] ?? kind.empty;
    const add = () => void save(async () => nameProblem(about.name, []) ?? kind.problem(draft) ?? nameProblem(about.name, (await taken(home.base)).names), async () => {
        const common = { format: FORMAT, id: slug(about.name, (await taken(home.base)).folders, 'source'), created: new Date().toISOString(), ...kept(about) } as const;
        const source = await kind.make(common, draft, home);
        try { await writeSource(home.base, source); }
        catch (reason) { await kind.release?.(source, home).catch(() => undefined); throw reason; }
        onAdded(source);
    });
    return <Dialog open size="md" onClose={onClose} dismissible={!busy} title="Add to Websites & APIs" description={`Chats in ${home.name} can use it.`} footer={footer}
        onSubmit={event => { event.preventDefault(); add(); }}
        actions={[{ label: 'Cancel', onClick: onClose, disabled: busy }, { label: 'Add', type: 'submit', loading: busy }]}>
        <div className="space-y-md">
            {KINDS.length > 1 && <div role="group" aria-label="What to add" className="grid gap-sm sm:grid-cols-3">
                {KINDS.map(item => <SelectableCard key={item.id} selected={item.id === kind.id} title={item.label} description={item.text} disabled={busy}
                    icon={<item.icon className="h-4 w-4" />} onClick={() => setKind(item)} />)}
            </div>}
            <AboutFields about={about} set={part => setAbout(now => ({ ...now, ...part }))} />
            <kind.Fields draft={draft} home={home} set={part => setDrafts(now => ({ ...now, [kind.id]: { ...(now[kind.id] ?? kind.empty), ...part } }))} />
        </div>
    </Dialog>;
}

export function EditSource({ home, source, onSaved, onClose }: { home: Home; source: Source; onSaved: (source: Source) => void; onClose: () => void }) {
    const [about, setAbout] = useState<About>({ name: source.name, note: source.note });
    const { busy, save, footer } = useSave();
    const check = async () => about.name.trim() === source.name ? null : nameProblem(about.name, []) ?? nameProblem(about.name, (await taken(home.base, source)).names);
    return <Dialog open size="md" onClose={onClose} title={`Edit ${source.name}`} footer={footer}
        onSubmit={event => { event.preventDefault(); void save(check, async () => onSaved(await changeSource(home.base, source, now => ({ ...now, ...kept(about) })))); }}
        actions={[{ label: 'Cancel', onClick: onClose }, { label: 'Save', type: 'submit', loading: busy }]}>
        <div className="space-y-md"><AboutFields about={about} set={part => setAbout(now => ({ ...now, ...part }))} /></div>
    </Dialog>;
}
