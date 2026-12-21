import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import * as NotebookIcons from '../icons';
import { BackButton } from '../components/BackButton';
import { WorkItemIcon } from '../components/WorkItemIcon';
import { Button } from '@cluaiz/ui/button';
import { CodeEditor, type CodeEditorLanguage } from '@cluaiz/ui/code';
import { Tooltip } from '@cluaiz/ui/feedback';
import { MarkdownRenderer } from '../../../components/connected/MarkdownRenderer';
import { type DiskEntry, errorText, extOf, isPreviewable, readBlob, readText, writeText } from './diskApi';
import { FilePreviewDispatcher, isMarkdownFile } from '../../../components/preview/FilePreviewDispatcher';
import { MarkdownPreview } from '../../../components/preview/MarkdownPreview';
import { Tabs } from '@cluaiz/ui/navigation';
import { isMediaOrBinaryFile } from '../../../utils/mediaResolver';

const MarkdownFileEditor = lazy(() => import('../editor/MarkdownFileEditor').then(file => ({ default: file.MarkdownFileEditor })));

/** Text files above this are shown read-only, so the editor never holds a huge file */
const EDIT_MAX = 2 * 1048576;

/**
 * One file from a disk project, shown the way the IDE shows it: images, video, audio, PDF, Markdown and binary files in
 * the IDE's previews (FilePreviewDispatcher), every other file as text in the code editor. A page (a .md file) opens in
 * the page editor when `rich`. Save writes text back to disk with fs.write.
 */
export function DiskFileView({ entry, onBack, study = false, onAddToChat, revision, rich = false, edge = true }: {
    entry: DiskEntry; onBack?: () => void; study?: boolean; onAddToChat?: () => void; revision: number;
    /** The file reaches the page's sides (the page has the Work page padding around it) */
    edge?: boolean;
    /** Markdown opens in the page editor and saves itself after each change */
    rich?: boolean;
}) {
    const [url, setUrl] = useState<string | null>(null);
    const [text, setText] = useState<string | null>(null);
    const [saved, setSaved] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [editing, setEditing] = useState(false);
    // Every file that is not media or binary is text, as in the IDE
    const editable = !isMediaOrBinaryFile(entry.name) && entry.length <= EDIT_MAX;
    const media = isMediaOrBinaryFile(entry.name);
    const readingNote = study && extOf(entry.name) === 'md';
    const page = rich && extOf(entry.name) === 'md';
    /** Markdown outside the page editor: the IDE's preview, or its text in the code editor; the switch is in this header */
    const markdown = !page && !study && isMarkdownFile(entry.name);
    const [view, setView] = useState<'preview' | 'code'>('preview');
    const dirty = text !== null && text !== saved;

    useEffect(() => {
        if (dirty || saving) return;
        const stop = new AbortController();
        let made: string | null = null;
        const onError = (error: unknown) => {
            if (!stop.signal.aborted) setError(errorText(error));
        };
        if (media && isPreviewable(entry.name)) {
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

    const pending = useRef<string | null>(null);
    // Every text file saves itself shortly after each change, as a page does: there is no Save button
    pending.current = dirty && !saving ? text : null;
    useEffect(() => {
        if (!dirty || saving || error) return;
        const timer = setTimeout(() => void save(), 800);
        return () => clearTimeout(timer);
    }, [page, dirty, saving, error, text]); // eslint-disable-line react-hooks/exhaustive-deps
    // Leaving the page within that time still writes the last change
    useEffect(() => () => { if (pending.current !== null) void writeText(entry.path, pending.current).catch(() => {}); }, [entry.path]);

    return <div className="flex h-full min-h-0 flex-col">
        {/* 40px high, so the 16px back arrow has the same 12px on every side (the page edge gives the left 12px) */}
        <div className="flex h-10 shrink-0 items-center justify-between gap-md border-b border-[var(--border-color)]/60">
            <div className="flex min-w-0 items-center gap-sm">
                {onBack && <Tooltip title="Back" position="bottom">
                    <BackButton onClick={onBack} />
                </Tooltip>}
                <span className="flex shrink-0"><WorkItemIcon name={entry.name} size={16} /></span>
                <span className="truncate text-base font-semibold text-[var(--text-primary)]" title={entry.path}>{entry.name}</span>
            </div>
            {(text !== null || onAddToChat) && <div className="flex shrink-0 items-center gap-sm">
                {markdown && text !== null && <Tabs<'preview' | 'code'> variant="segment" size="sm" aria-label="View" value={view} onChange={setView} overflow={false}
                    items={[{ id: 'preview', label: 'Preview' }, { id: 'code', label: 'Code' }]} />}
                {onAddToChat && <Button size="sm" variant="secondary" onClick={onAddToChat}
                    aria-label="Add file to chat" title="Add file to chat"><NotebookIcons.MessageSquare size={15} aria-hidden="true" /></Button>}
                {readingNote && <Button size="sm" variant="secondary" onClick={() => setEditing(!editing)}>{editing ? 'Preview' : 'Edit note'}</Button>}
            </div>}
        </div>
        {error && <p className="mt-md rounded-[var(--radius-md)] border border-[var(--status-error)]/30 bg-[var(--status-error)]/10 px-md py-sm text-sm text-[var(--status-error)]">{error}</p>}
        {/* Edge to edge under the header: no gap, border or rounding around what is shown */}
        <div className={`${edge ? '-mx-md' : ''} min-h-0 flex-1 overflow-y-auto`}>
            {media ? <FilePreviewDispatcher filePath={entry.path} fileName={entry.name} content={url ?? ''} hideHeader />
                : text !== null ? page
                    ? <div className="mx-auto max-w-[900px] px-md" onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); void save(); } }}>
                        <Suspense fallback={<p className="py-12 text-center text-base text-[var(--text-muted)]">Opening…</p>}>
                            <MarkdownFileEditor text={text} onChange={setText} name={entry.name} />
                        </Suspense>
                    </div>
                    : readingNote && !editing
                    ? <article className="h-full overflow-y-auto px-md py-sm" aria-label="Note preview">
                        <MarkdownRenderer content={text} allowWorkspaceOpen={false} />
                    </article>
                    : markdown && view === 'preview'
                    ? <MarkdownPreview filePath={entry.path} fileName={entry.name} content={text} hideHeader allowCode={false} readOnly />
                    : <div className="h-full" aria-label={readingNote ? 'Note text' : undefined}
                        onKeyDownCapture={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); e.stopPropagation(); void save(); } }}>
                        <CodeEditor value={text} onChange={setText} language={(extOf(entry.name) || 'plaintext') as CodeEditorLanguage}
                            filePath={entry.path} fileName={entry.name} height="100%" showToolbar={false} />
                    </div>
                : !error && editable
                    ? <p className="py-12 text-center text-base text-[var(--text-muted)]">Opening…</p>
                    : <p className="py-12 text-center text-base text-[var(--text-muted)]">This file is too large to open as text here. It is at <span className="font-mono">{entry.path}</span></p>}
        </div>
    </div>;
}
