import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Field } from '@cluaiz/ui/form';
import { FileText, Tag } from '@cluaiz/ui/icon';
import { Input, TextArea } from '@cluaiz/ui/input';
import { errorMessage } from '../../api/client/errors';
import { editSource } from './add';
import type { Home } from './kinds';
import type { Source } from './record';
import { Problem } from './SourceParts';

/** Runs a form's save: one at a time, the reason in the form when it fails. `work` gives what is wrong, or null */
export function useSave() {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const save = async (work: () => Promise<string | null>) => {
        if (busy) return;
        setBusy(true); setError('');
        try { setError(await work() ?? ''); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); }
    };
    return { busy, error, save };
}

/** A form in the page, in place of what it changes */
export function InlineForm({ label, busy, error, action = 'Save', onSave, onCancel, children }: { label: string; busy: boolean; error: string; action?: string; onSave: () => void; onCancel?: () => void; children: ReactNode }) {
    const submit = (event: FormEvent) => { event.preventDefault(); onSave(); };
    return <form aria-label={label} onSubmit={submit} className="space-y-md rounded-[var(--radius-lg)] border border-[var(--border-color)] p-lg">
        {children}
        {error && <Problem>{error}</Problem>}
        <div className="flex justify-end gap-sm">
            {onCancel && <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>Cancel</Button>}
            <Button type="submit" disabled={busy} aria-busy={busy || undefined}>{action}</Button>
        </div>
    </form>;
}

export function EditSource({ home, source, onSaved, onClose }: { home: Home; source: Source; onSaved: (source: Source) => void; onClose: () => void }) {
    const [about, setAbout] = useState({ name: source.name, note: source.note });
    const { busy, error, save } = useSave();
    const edit = () => void save(async () => { const saved = await editSource(home, source, about); if (typeof saved === 'string') return saved; onSaved(saved); return null; });
    return <InlineForm label={`Edit ${source.name}`} busy={busy} error={error} onSave={edit} onCancel={onClose}>
        <Field label="Name"><Input leftIcon={<Tag />} autoFocus value={about.name} maxLength={60} onChange={event => setAbout({ ...about, name: event.target.value })} /></Field>
        <Field label="Note for chats" description="When should a chat use it?"><TextArea leftIcon={<FileText />} rows={2} value={about.note} maxLength={600} onChange={event => setAbout({ ...about, note: event.target.value })} /></Field>
    </InlineForm>;
}
