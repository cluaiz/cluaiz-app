import { useEffect, useState } from 'react';
import { Icons } from '../../../components/animate-ui/icons';
import { Button } from '../../../components/ui/Button';
import { Tooltip } from '../../../components/ui/tooltip';
import { type DiskEntry, errorText, extOf, isPreviewable, isTextName, readBlob, readText, writeText } from './diskApi';

/** Text files above this are shown read-only, so the editor never holds a huge file */
const EDIT_MAX = 2 * 1048576;

/**
 * One file from a disk project. PDFs and images are shown by the browser; text files (a page is a .md file) open
 * in a plain editor and Save writes them back to disk with fs.write. Other kinds open in their own app outside.
 */
export function DiskFileView({ entry, onBack }: { entry: DiskEntry; onBack: () => void }) {
    const [url, setUrl] = useState<string | null>(null);
    const [text, setText] = useState<string | null>(null);
    const [saved, setSaved] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const editable = isTextName(entry.name) && entry.length <= EDIT_MAX;

    useEffect(() => {
        const stop = new AbortController();
        let made: string | null = null;
        if (isPreviewable(entry.name)) {
            readBlob(entry.path, stop.signal).then((b) => { made = URL.createObjectURL(b); setUrl(made); }).catch((e) => setError(errorText(e)));
        } else if (editable) {
            readText(entry.path, stop.signal).then((t) => { setText(t); setSaved(t); }).catch((e) => setError(errorText(e)));
        }
        return () => { stop.abort(); if (made) URL.revokeObjectURL(made); };
    }, [entry.path, entry.name, editable]);

    const dirty = text !== null && text !== saved;
    const save = async () => {
        if (text === null) return;
        setSaving(true);
        try { await writeText(entry.path, text); setSaved(text); setError(null); } catch (e) { setError(errorText(e)); } finally { setSaving(false); }
    };

    return <div className="flex h-full min-h-[70vh] flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-color)]/60 pb-2">
            <div className="flex min-w-0 items-center gap-3">
                <Tooltip title="Back" position="bottom">
                    <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back" className="h-8 w-8 rounded-xl"><Icons.ArrowLeft size="sm" /></Button>
                </Tooltip>
                <Icons.FileText className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                <span className="truncate text-sm font-semibold text-[var(--text-primary)]" title={entry.path}>{entry.name}</span>
            </div>
            {text !== null && <Button onClick={() => void save()} disabled={!dirty || saving}>{saving ? 'Saving…' : dirty ? 'Save' : 'Saved'}</Button>}
        </div>
        {error && <p className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">{error}</p>}
        <div className="min-h-0 flex-1 pt-3">
            {url ? (extOf(entry.name) === 'pdf'
                ? <iframe title={entry.name} src={url} className="h-[75vh] w-full rounded-xl border-0" />
                : <img src={url} alt={entry.name} className="mx-auto max-h-[75vh] max-w-full rounded-xl" />)
                : text !== null ? <textarea value={text} onChange={(e) => setText(e.target.value)} spellCheck={false}
                    onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); void save(); } }}
                    className="h-[75vh] w-full resize-none rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-4 font-mono text-sm leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent-color)]" />
                : !error && (isPreviewable(entry.name) || editable)
                    ? <p className="py-12 text-center text-sm text-[var(--text-muted)]">Opening…</p>
                    : <p className="py-12 text-center text-sm text-[var(--text-muted)]">This kind of file opens in its own app. It is at <span className="font-mono">{entry.path}</span></p>}
        </div>
    </div>;
}
