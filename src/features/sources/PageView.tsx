import { useEffect, useState } from 'react';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { MarkdownRenderer } from '@cluaiz/ui/markdown';
import { Dialog } from '@cluaiz/ui/overlay';
import { errorMessage } from '../../api/client/errors';
import { joinPath, readText } from '../notebook/disk/diskApi';
import { openSite } from './openSite';
import type { SavedPage } from './record';
import { pageBody } from './skillText';

const plain = (content: string) => <pre className="whitespace-pre-wrap font-mono text-xs">{content}</pre>;

/** The copy chats read. It is a website's text: no HTML, no pictures loaded from it and no diagrams drawn from it */
export function PageView({ folder, page, onClose }: { folder: string; page: SavedPage; onClose: () => void }) {
    const [text, setText] = useState<string | null>(null);
    const [error, setError] = useState('');
    useEffect(() => { readText(joinPath(folder, 'pages', page.file)).then(content => setText(pageBody(content)), reason => setError(errorMessage(reason))); }, [folder, page.file]);
    return <Dialog open size="lg" onClose={onClose} title={page.title} description={page.url}
        actions={[{ label: 'Open the website', onClick: () => openSite(page.url) }, { label: 'Close', onClick: onClose }]}>
        {error ? <p role="alert" className="text-sm text-[var(--status-error)]">{error} Close this and choose Refresh now to copy the page again.</p>
            : text === null ? <PageSkeleton variant="document" label="Reading the copy" />
            : <div className="max-h-[60vh] overflow-y-auto break-words" tabIndex={0} aria-label="Copy of the page"><MarkdownRenderer content={text} renderMermaid={plain} /></div>}
    </Dialog>;
}
