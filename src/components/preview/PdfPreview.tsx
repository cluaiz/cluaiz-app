import React, { useState, useMemo, useEffect } from 'react';
import { ExternalLink, FileText, Loader2, Maximize2, Minimize2 } from '../../../packages/sdk/src/icons/animated/named';
import { resolveMediaUrl, resolveMediaUrlSync } from '../../utils/mediaResolver';

interface PdfPreviewProps {
    filePath: string;
    fileName: string;
    content: string; // base64, data URI, or binary string
    rootPath?: string;
    /** Inside a window that already shows the file's name and actions: no second header */
    hideHeader?: boolean;
}

export const PdfPreview: React.FC<PdfPreviewProps> = ({
    filePath,
    fileName,
    content,
    rootPath,
    hideHeader = false,
}) => {
    const initialSyncUri = useMemo(() => {
        return resolveMediaUrlSync(rootPath, filePath, content);
    }, [rootPath, filePath, content]);

    const [isFullscreen, setIsFullscreen] = useState(false);
    const [pdfUrl, setPdfUrl] = useState<string>(initialSyncUri);
    const [isLoading, setIsLoading] = useState<boolean>(!initialSyncUri);

    useEffect(() => {
        let isMounted = true;

        if (initialSyncUri) {
            setPdfUrl(initialSyncUri);
            setIsLoading(false);
            return;
        }

        setIsLoading(true);

        resolveMediaUrl(rootPath, filePath, content)
            .then((url) => {
                if (!isMounted) return;
                setPdfUrl(url);
            })
            .catch(() => {})
            .finally(() => {
                if (isMounted) setIsLoading(false);
            });

        return () => {
            isMounted = false;
        };
    }, [rootPath, filePath, content, initialSyncUri]);



    const handleOpenExternal = () => {
        if (!pdfUrl) return;
        window.open(pdfUrl, '_blank');
    };

    return (
        <div className={`h-full w-full flex flex-col bg-[var(--bg-primary)] select-none font-sans overflow-hidden ${
            isFullscreen ? 'fixed inset-0 z-dropdown' : 'relative'
        }`}>
            {/* Top Toolbar */}
            {!hideHeader && <div className="h-10 border-b border-[var(--border-color)] bg-[var(--bg-secondary)] px-lg flex items-center justify-between flex-shrink-0">
                <div className="flex items-center gap-sm">
                    <FileText className="w-4 h-4 text-[var(--status-error)]" />
                    <span className="text-sm font-semibold text-[var(--text-primary)] truncate max-w-[250px]">{fileName}</span>
                    <span className="text-2xs font-mono bg-[var(--status-error)]/10 text-[var(--status-error)] px-1.5 py-0.5 rounded-sm border border-[var(--status-error)]/20">
                        PDF
                    </span>
                </div>

                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={handleOpenExternal}
                        className="flex items-center gap-xs px-2.5 py-xs rounded-sm bg-[var(--bg-tertiary)] hover:bg-[var(--border-color)] text-sm text-[var(--text-primary)] transition-colors border border-[var(--border-color)] cursor-pointer"
                        title="Open in Browser Tab"
                    >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open Tab</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setIsFullscreen(prev => !prev)}
                        className="p-1.5 rounded-sm hover:bg-[var(--state-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                        title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
                    >
                        {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                    </button>
                </div>
            </div>}

            {/* Embedded Native PDF Viewer */}
            <div className="flex-1 w-full h-full bg-[var(--bg-primary)] overflow-hidden relative">
                {pdfUrl ? (
                    <iframe
                        src={`${pdfUrl}#toolbar=1&navpanes=1&scrollbar=1`}
                        title={fileName}
                        className="w-full h-full border-0"
                    />
                ) : (
                    <div className="h-full w-full flex items-center justify-center text-[var(--text-muted)] text-sm font-mono">
                        {isLoading ? 'Loading PDF content...' : 'This PDF could not be opened here.'}
                    </div>
                )}
            </div>
        </div>
    );
};
