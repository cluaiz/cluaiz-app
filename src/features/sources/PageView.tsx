import { useEffect, useState } from 'react';
import { IconButton } from '@cluaiz/ui/button';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { ExternalLink, Pencil } from '@cluaiz/ui/icon';
import { PageBar } from '@cluaiz/ui/layout';
import { MarkdownRenderer } from '@cluaiz/ui/markdown';
import { MarkdownPreview } from '../../../packages/preview/src/MarkdownPreview';
import { errorMessage } from '../../api/client/errors';
import { ago } from '../automation/home/homeText';
import { WorkItemIcon } from '../notebook/components/WorkItemIcon';
import { readText } from '../notebook/disk/diskApi';
import { openSite } from './openSite';
import { pageBody } from './pageText';
import type { SavedPage } from './record';

const plain = (content: string) => <pre className="whitespace-pre-wrap font-mono text-xs">{content}</pre>;
/** A website's text: no HTML, no pictures loaded from it and no diagrams drawn from it */
const safely = (content: string) => <MarkdownRenderer content={content} renderMermaid={plain} />;

/** The copy chats read, shown like any other document but not to edit: the next refresh writes it again */
export function PageView({ path, page, onBack, onNote }: { path: string; page: SavedPage; onBack: () => void; onNote: () => void }) {
    const [text, setText] = useState<string | null>(null);
    const [error, setError] = useState('');
    useEffect(() => { readText(path).then(content => { setText(pageBody(content)); setError(''); }, reason => setError(errorMessage(reason))); }, [path, page.checked]);
    return <div className="flex h-full min-h-0 flex-col">
        <PageBar className="-mx-md" onBack={onBack} icon={<WorkItemIcon name={page.file} size={16} />} title={<span title={page.url}>{page.title}</span>}
            actions={<>
                <IconButton size="xs" aria-label={`Note for ${page.title}`} title="Note" onClick={onNote}><Pencil aria-hidden="true" /></IconButton>
                <IconButton size="xs" aria-label="Open the website" title="Open the website" onClick={() => openSite(page.url)}><ExternalLink aria-hidden="true" /></IconButton>
            </>} />
        <p className="truncate py-xs text-xs text-[var(--text-muted)]">{[`Copy of ${page.url}`, page.checked && `read ${ago(page.checked)}`, page.note].filter(Boolean).join(' · ')}</p>
        {error ? <p role="alert" className="py-md text-sm text-[var(--status-error)]">{error} Go back and choose Refresh now to copy the page again.</p>
            : text === null ? <PageSkeleton variant="document" label="Reading the copy" />
            : <div className="-mx-md min-h-0 flex-1 overflow-y-auto"><MarkdownPreview fileName={page.file} content={text} renderMarkdown={safely} hideHeader allowCode={false} readOnly /></div>}
    </div>;
}
