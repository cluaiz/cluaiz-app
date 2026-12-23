import { useEffect, useState } from 'react';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { Field } from '@cluaiz/ui/form';
import { ExternalLink, Pencil, FileText, Trash2 } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { MarkdownRenderer } from '@cluaiz/ui/markdown';
import { errorMessage } from '../../api/client/errors';
import { ago } from '../automation/home/homeText';
import { joinPath, readText } from '../notebook/disk/diskApi';
import { InlineForm, useSave } from './EditSource';
import { openSite } from './openSite';
import { pageBody } from './pageText';
import type { SavedPage } from './record';
import { Column, Menu, Problem } from './SourceParts';

const plain = (content: string) => <pre className="whitespace-pre-wrap font-mono text-sm">{content}</pre>;

/** The copy chats read. It is a website's text: no HTML, no pictures loaded from it and no diagrams drawn from it. It is not for editing: the next refresh writes it again */
export function PageView({ folder, title, page, onNote, onRemove }: { folder: string; title: string; page: SavedPage; onNote: (note: string) => Promise<void>; onRemove: () => void }) {
    const [text, setText] = useState<string | null>(null);
    const [failed, setFailed] = useState('');
    const [note, setNote] = useState<string | null>(null);
    const { busy, error, save } = useSave();
    useEffect(() => { readText(joinPath(folder, 'pages', page.file)).then(content => { setText(pageBody(content)); setFailed(''); }, reason => setFailed(errorMessage(reason))); }, [folder, page.file, page.checked]);
    // The page mostly starts with its own title, which stands above it already
    const body = text?.replace(/^# (.+)\n/, (line, first: string) => [page.title, title].includes(first.trim()) ? '' : line);
    return <Column label={title}>
        <header className="flex items-start gap-md">
            <div className="min-w-0 flex-1 space-y-xs">
                <h1 className="text-2xl font-bold text-[var(--text-primary)] [overflow-wrap:anywhere]">{title}</h1>
                <p className="truncate text-base text-[var(--text-secondary)]" title={page.url}>{page.url.replace(/^https:\/\//, '')}{page.checked && ` · copied ${ago(page.checked)}`}</p>
                {page.note && note === null && <p className="text-base text-[var(--text-secondary)]">Note: {page.note}</p>}
            </div>
            <Menu label="More for this page" options={[
                { value: 'site', label: 'Open on the website', icon: ExternalLink, onSelect: () => openSite(page.url) },
                { value: 'note', label: page.note ? 'Change the note' : 'Add a note', icon: Pencil, onSelect: () => setNote(page.note ?? '') },
                { type: 'separator' }, { value: 'remove', label: 'Remove', icon: Trash2, danger: true, onSelect: onRemove }]} />
        </header>
        {note !== null && <InlineForm label="Note" busy={busy} error={error} onCancel={() => setNote(null)} onSave={() => void save(async () => { await onNote(note.trim()); setNote(null); return null; })}>
            <Field label="Note" description="What chats should know about this page"><Input leftIcon={<FileText />} autoFocus value={note} maxLength={300} onChange={event => setNote(event.target.value)} /></Field>
        </InlineForm>}
        {failed ? <Problem>{failed} Go back and choose Refresh to copy the page again.</Problem>
            : body === undefined ? <PageSkeleton variant="document" label="Reading the copy" />
            : <div className="break-words text-base"><MarkdownRenderer content={body} renderMermaid={plain} /></div>}
    </Column>;
}
