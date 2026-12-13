import { useEffect, useState } from 'react';
import * as NotebookIcons from '../icons';
import { Button } from '@cluaiz/ui/button';
import { TextArea } from '@cluaiz/ui/input';
import { Tooltip } from '@cluaiz/ui/feedback';
import { MarkdownRenderer } from '../../../components/connected/MarkdownRenderer';
import { type DiskEntry, errorText, extOf, isPreviewable, isTextName, readBlob, readText, writeText } from './diskApi';

/** Text files above this are shown read-only, so the editor never holds a huge file */
const EDIT_MAX = 2 * 1048576;

/**
 * One file from a disk project. PDFs and images are shown by the browser; text files (a page is a .md file) open
 * in a plain editor and Save writes them back to disk with fs.write. Other kinds open in their own app outside.
 */
export function DiskFileView({ entry, onBack, study = false, onAddToChat, revision }: {
    entry: DiskEntry; onBack: () => void; study?: boolean; onAddToChat?: () => void; revision: number;
}) {
    const [url, setUrl] = useState<string | null>(null);
    const [text, setText] = useState<string | null>(null);
    const [saved, setSaved] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [editing, setEditing] = useState(false);
    const editable = isTextName(entry.name) && entry.length <= EDIT_MAX;
    const readingNote = study && extOf(entry.name) === 'md';
    const dirty = text !== null && text !== saved;

    useEffect(() => {
        if (dirty || saving) return;
        const stop = new AbortController();
        let made: string | null = null;
        const onError = (error: unknown) => {
            if (!stop.signal.aborted) setError(errorText(error));
        };
        if (isPreviewable(entry.name)) {
            setUrl(null);
            readBlob(entry.path, stop.signal).then((blob) => {
                if (stop.signal.aborted) return;
                made = URL.createObjectURL(blob);
                setUrl(made);
                setError(null);
            }).catch(onError);
        } else if (editable) {
            readText(entry.path, stop.signal).then((content) => {
                if (stop.signal.aborted) return;
                setText(content);
                setSaved(content);
                setError(null);
            }).catch(onError);
        }
        return () => { stop.abort(); if (made) URL.revokeObjectURL(made); };
    }, [entry.path, entry.name, editable, revision, dirty, saving]);

    const save = async () => {
        if (text === null) return;
        setSaving(true);
        try { await writeText(entry.path, text); setSaved(text); setError(null); } catch (e) { setError(errorText(e)); } finally { setSaving(false); }
    };

    return <div className="flex h-full min-h-0 flex-col">
        <div className="flex shrink-0 items-center justify-between gap-md border-b border-[var(--border-color)]/60 pb-sm">
            <div className="flex min-w-0 items-center gap-md">
                <Tooltip title="Back" position="bottom">
                    <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back" className="h-8 w-8 rounded-[var(--radius-md)]"><NotebookIcons.ArrowLeft size="sm" /></Button>
                </Tooltip>
                <NotebookIcons.FileText className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                <span className="truncate text-base font-semibold text-[var(--text-primary)]" title={entry.path}>{entry.name}</span>
            </div>
            {(text !== null || onAddToChat) && <div className="flex shrink-0 items-center gap-sm">
                {onAddToChat && <Button size="sm" variant="secondary" onClick={onAddToChat}
                    aria-label="Add file to chat" title="Add file to chat"><NotebookIcons.MessageSquare size={15} aria-hidden="true" /></Button>}
                {readingNote && <Button size="sm" variant="secondary" onClick={() => setEditing(!editing)}>{editing ? 'Preview' : 'Edit note'}</Button>}
                {text !== null && <Button onClick={() => void save()} disabled={!dirty || saving}>{saving ? 'Saving…' : dirty ? 'Save' : 'Saved'}</Button>}
            </div>}
        </div>
        {error && <p className="mt-md rounded-[var(--radius-md)] border border-[var(--status-error)]/30 bg-[var(--status-error)]/10 px-md py-sm text-sm text-[var(--status-error)]">{error}</p>}
        <div className="min-h-0 flex-1 overflow-y-auto pt-md">
            {url ? (extOf(entry.name) === 'pdf'
                ? <iframe title={entry.name} src={url} className="h-full w-full rounded-[var(--radius-lg)] border-0" />
                : <img src={url} alt={entry.name} className="mx-auto max-h-full max-w-full rounded-[var(--radius-lg)] object-contain" />)
                : text !== null ? readingNote && !editing
                    ? <article className="h-full overflow-y-auto px-md py-sm" aria-label="Note preview">
                        <MarkdownRenderer content={text} allowWorkspaceOpen={false} />
                    </article>
                    : <TextArea variant="bare" wrapperClassName="h-full" aria-label={readingNote ? 'Note text' : undefined} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false}
                    onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); void save(); } }}
                    className="h-full w-full resize-none rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-lg font-mono text-base leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent-color)]" />
                : !error && (isPreviewable(entry.name) || editable)
                    ? <p className="py-12 text-center text-base text-[var(--text-muted)]">Opening…</p>
                    : <p className="py-12 text-center text-base text-[var(--text-muted)]">This kind of file opens in its own app. It is at <span className="font-mono">{entry.path}</span></p>}
        </div>
    </div>;
}
