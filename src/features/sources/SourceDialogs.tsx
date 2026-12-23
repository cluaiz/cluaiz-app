import { useState } from 'react';
import { Field } from '@cluaiz/ui/form';
import { Input, TextArea } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';
import { errorMessage } from '../../api/client/errors';
import { addSource, editSource, type About } from './add';
import type { Home, Kind } from './kinds';
import { siteName, type Source } from './record';

interface AboutProps { about: About; set: (part: Partial<About>) => void }
const NameField = ({ about, set }: AboutProps) => <Field label="Name" required><Input sizeVariant="sm" value={about.name} maxLength={60} onChange={event => set({ name: event.target.value })} /></Field>;
const NoteField = ({ about, set }: AboutProps) => <Field label="Note" description="When should a chat use it?"><TextArea sizeVariant="sm" rows={2} value={about.note} maxLength={600} onChange={event => set({ note: event.target.value })} /></Field>;

/** Runs a dialog's save: one at a time, the reason in the dialog when it fails */
export function useSave() {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const save = async (check: () => Promise<string | null>, work: () => Promise<void> = async () => undefined) => {
        if (busy) return;
        setBusy(true); setError('');
        try { const problem = await check(); if (problem) setError(problem); else await work(); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); }
    };
    return { busy, save, footer: error ? <span role="alert" className="text-xs text-[var(--status-error)]">{error}</span> : undefined };
}

export function AddSource({ home, kind, onAdded, onClose }: { home: Home; kind: Kind<object>; onAdded: (source: Source) => void; onClose: () => void }) {
    const [draft, setDraft] = useState(kind.empty);
    const [typed, setTyped] = useState<Partial<About>>({});
    // The address names it until the user does
    const about: About = { name: typed.name ?? siteName(kind.address(draft)), note: typed.note ?? '' };
    const fields = { about, set: (part: Partial<About>) => setTyped(now => ({ ...now, ...part })) };
    const { busy, save, footer } = useSave();
    const add = () => void save(async () => { const made = await addSource(home, kind, draft, about); if (typeof made === 'string') return made; onAdded(made); return null; });
    return <Dialog open size="md" onClose={onClose} dismissible={!busy} title={kind.add} description={`${kind.text}. Chats in ${home.name} can use it.`} footer={footer}
        onSubmit={event => { event.preventDefault(); add(); }}
        actions={[{ label: 'Cancel', onClick: onClose, disabled: busy }, { label: 'Add', type: 'submit', loading: busy }]}>
        <div className="space-y-md">
            <kind.Fields draft={draft} home={home} name={<NameField {...fields} />} note={<NoteField {...fields} />} set={part => setDraft(now => ({ ...now, ...part }))} />
        </div>
    </Dialog>;
}

export function EditSource({ home, source, onSaved, onClose }: { home: Home; source: Source; onSaved: (source: Source) => void; onClose: () => void }) {
    const [about, setAbout] = useState<About>({ name: source.name, note: source.note });
    const fields = { about, set: (part: Partial<About>) => setAbout(now => ({ ...now, ...part })) };
    const { busy, save, footer } = useSave();
    const edit = () => void save(async () => { const saved = await editSource(home, source, about); if (typeof saved === 'string') return saved; onSaved(saved); return null; });
    return <Dialog open size="md" onClose={onClose} title={`Edit ${source.name}`} footer={footer}
        onSubmit={event => { event.preventDefault(); edit(); }}
        actions={[{ label: 'Cancel', onClick: onClose }, { label: 'Save', type: 'submit', loading: busy }]}>
        <div className="space-y-md"><NameField {...fields} /><NoteField {...fields} /></div>
    </Dialog>;
}
