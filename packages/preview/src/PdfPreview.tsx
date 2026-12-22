import React, { useState, useMemo, useEffect } from 'react';
import * as Lucide from '@cluaiz/ui/icon/lucide';
import { IconButton } from '@cluaiz/ui/button';
import { PreviewShell } from './PreviewShell';
import {
    defaultResolveMedia,
    defaultResolveMediaSync,
    type MediaResolver,
    type PreviewHeaderOptions,
} from './types';

export interface PdfPreviewProps extends PreviewHeaderOptions {
    filePath: string;
    fileName: string;
    content: string;
    rootPath?: string;
    resolver?: MediaResolver;
    onOpenExternal?: (url: string) => void;
}

export const PdfPreview: React.FC<PdfPreviewProps> = ({
    filePath,
    fileName,
    content,
    rootPath,
    resolver,
    onOpenExternal,
    showHeader,
    hideHeader = false,
    headerTitle,
    headerMeta,
    headerLeft,
    headerActions,
    showFullscreen,
    showPopup,
    showDownload,
    onDownload,
    onOpenPopup,
}) => {
    const resolveSync = resolver?.resolveSync ?? defaultResolveMediaSync;
    const resolveAsync = resolver?.resolve ?? defaultResolveMedia;

    const initialSyncUri = useMemo(() => resolveSync(rootPath, filePath, content), [rootPath, filePath, content, resolveSync]);
    const [pdfUrl, setPdfUrl] = useState<string>(initialSyncUri);
    const [isLoading, setIsLoading] = useState<boolean>(!initialSyncUri);

    useEffect(() => {
        let isMounted = true;
        if (initialSyncUri) { setPdfUrl(initialSyncUri); setIsLoading(false); return; }
        setIsLoading(true);
        resolveAsync(rootPath, filePath, content)
            .then((url) => { if (isMounted) setPdfUrl(url); })
            .catch(() => {})
            .finally(() => { if (isMounted) setIsLoading(false); });
        return () => { isMounted = false; };
    }, [rootPath, filePath, content, initialSyncUri, resolveAsync]);

    const handleOpenExternal = () => {
        if (!pdfUrl) return;
        if (onOpenExternal) { onOpenExternal(pdfUrl); return; }
        window.open(pdfUrl, '_blank');
    };

    const openTabAction = pdfUrl ? (
        <IconButton size="xs" iconSize={14} onClick={handleOpenExternal} aria-label="Open in new tab" title="Open in new tab">
            <Lucide.ArrowUpRight aria-hidden="true" />
        </IconButton>
    ) : null;

    return (
        <PreviewShell
            fileName={fileName}
            headerIcon={<Lucide.FileText className="h-3.5 w-3.5 text-[var(--status-error)]" aria-hidden="true" />}
            headerTitle={headerTitle}
            headerMeta={headerMeta ?? 'PDF'}
            headerLeft={headerLeft}
            headerActions={headerActions}
            viewActions={openTabAction}
            showHeader={showHeader}
            hideHeader={hideHeader}
            showFullscreen={showFullscreen}
            showPopup={showPopup}
            showDownload={showDownload}
            onDownload={onDownload}
            onOpenPopup={onOpenPopup}
            downloadUrl={pdfUrl || undefined}
            className="select-none font-sans"
        >
            <div className="relative h-full w-full flex-1 overflow-hidden bg-[var(--bg-primary)]">
                {pdfUrl ? (
                    <iframe src={`${pdfUrl}#toolbar=1&navpanes=1&scrollbar=1`} title={fileName} className="h-full w-full border-0" />
                ) : (
                    <div className="flex h-full w-full items-center justify-center font-mono text-sm text-[var(--text-muted)]">
                        {isLoading ? 'Loading PDF content...' : 'This PDF could not be opened here.'}
                    </div>
                )}
            </div>
        </PreviewShell>
    );
};
