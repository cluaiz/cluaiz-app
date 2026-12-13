import React, { useEffect, useState } from 'react';
import * as NotebookIcons from '../icons';
import { Button } from '@cluaiz/ui/button';
import { Tooltip } from '@cluaiz/ui/feedback';
import type { Notebook } from '../../../store/notebook/useNotebookStore';
import { readWorkFile } from '../../../store/notebook/workFiles';

const TEXT = /^(text\/|application\/(json|xml|x-yaml))/;
const TEXT_EXT = /\.(md|txt|csv|json|ya?ml|xml|log)$/i;

/**
 * An uploaded document opened inside the App: PDFs in the browser's PDF viewer, images as images, text files
 * as text. Kinds the browser cannot show (Word, PowerPoint, Excel) get a Download button instead.
 */
export const FilePreview: React.FC<{ page: Notebook; onBack: () => void }> = ({ page, onBack }) => {
    const file = page.file!;
    const [url, setUrl] = useState<string | null>(null);
    const [text, setText] = useState<string | null>(null);
    const [missing, setMissing] = useState(false);

    useEffect(() => {
        let made: string | null = null;
        setUrl(null); setText(null); setMissing(false);
        readWorkFile(file.id).then(async (blob) => {
            if (!blob) { setMissing(true); return; }
            made = URL.createObjectURL(blob);
            setUrl(made);
            if (TEXT.test(file.type) || TEXT_EXT.test(file.name)) setText(await blob.text());
        }).catch(() => setMissing(true));
        return () => { if (made) URL.revokeObjectURL(made); };
    }, [file.id, file.type, file.name]);

    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    const isImage = file.type.startsWith('image/');

    return <div className="flex h-full flex-col bg-[var(--bg-primary)]">
        <div className="flex items-center justify-between gap-md border-b border-[var(--border-color)]/60 px-xl py-sm">
            <div className="flex min-w-0 items-center gap-md">
                <Tooltip title="Back" position="bottom">
                    <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back" className="h-8 w-8 rounded-[var(--radius-md)]"><NotebookIcons.ArrowLeft size="sm" /></Button>
                </Tooltip>
                <NotebookIcons.FileText className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                <span className="truncate text-base font-semibold text-[var(--text-primary)]">{file.name}</span>
            </div>
            {url && <a href={url} download={file.name}><Button variant="outline"><NotebookIcons.Download size="sm" className="mr-1.5" />Download</Button></a>}
        </div>
        <div className="min-h-0 flex-1 overflow-auto">
            {missing ? <p className="p-10 text-center text-base text-[var(--text-muted)]">This file is not stored on this device.</p>
                : !url ? <p className="p-10 text-center text-base text-[var(--text-muted)]">Opening…</p>
                : isPdf ? <iframe title={file.name} src={url} className="h-full w-full border-0" />
                : isImage ? <div className="flex min-h-full items-center justify-center p-xl"><img src={url} alt={file.name} className="max-h-full max-w-full rounded-[var(--radius-lg)]" /></div>
                : text !== null ? <pre className="mx-auto max-w-4xl whitespace-pre-wrap p-2xl font-mono text-sm text-[var(--text-primary)] select-text">{text}</pre>
                : <div className="p-10 text-center">
                    <p className="text-base text-[var(--text-primary)]">{file.name}</p>
                    <p className="mt-xs text-sm text-[var(--text-muted)]">This kind of file opens in its own app. Download it to open it.</p>
                </div>}
        </div>
    </div>;
};
