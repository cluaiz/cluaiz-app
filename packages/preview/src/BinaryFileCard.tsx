import React from 'react';
import * as Lucide from '@cluaiz/ui/icon/lucide';
import { isArchiveFile, isExecutableFile } from './fileKinds';
import { PreviewShell } from './PreviewShell';
import type { PreviewHeaderOptions } from './types';

export interface BinaryFileCardProps extends PreviewHeaderOptions {
    filePath: string;
    fileName: string;
    rootPath?: string;
    content?: string;
}

export const BinaryFileCard: React.FC<BinaryFileCardProps> = ({
    fileName,
    content,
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
    const isArchive = isArchiveFile(fileName);
    const isExe = isExecutableFile(fileName);
    const ext = fileName.split('.').pop()?.toUpperCase() || 'BINARY';
    const downloadUrl = content && /^(data:|blob:|https?:\/\/)/i.test(content.trim()) ? content.trim() : undefined;

    const icon = isArchive ? (
        <Lucide.Archive className="h-3.5 w-3.5 text-[var(--status-warning)]" aria-hidden="true" />
    ) : isExe ? (
        <Lucide.Binary className="h-3.5 w-3.5 text-[var(--accent-color)]" aria-hidden="true" />
    ) : (
        <Lucide.FileBox className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
    );

    return (
        <PreviewShell
            fileName={fileName}
            headerIcon={icon}
            headerTitle={headerTitle}
            headerMeta={headerMeta ?? ext}
            headerLeft={headerLeft}
            headerActions={headerActions}
            showHeader={showHeader}
            hideHeader={hideHeader}
            showFullscreen={showFullscreen}
            showPopup={showPopup}
            showDownload={showDownload}
            onDownload={onDownload}
            onOpenPopup={onOpenPopup}
            downloadUrl={downloadUrl}
            className="select-none font-sans"
        >
            <div className="flex h-full w-full flex-col items-center justify-center bg-[var(--bg-primary)] p-xl text-center">
                <div className="flex max-w-sm flex-col items-center px-lg">
                    <div className="mb-lg flex h-14 w-14 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-muted)] shadow-[var(--shadow-sm)]">
                        {isArchive ? (
                            <Lucide.Archive className="h-6 w-6 text-[var(--status-warning)]" aria-hidden="true" />
                        ) : isExe ? (
                            <Lucide.Binary className="h-6 w-6 text-[var(--accent-color)]" aria-hidden="true" />
                        ) : (
                            <Lucide.FileBox className="h-6 w-6 text-[var(--text-muted)]" aria-hidden="true" />
                        )}
                    </div>

                    <h3 className="mb-sm max-w-xs truncate text-base font-semibold text-[var(--text-primary)]" title={fileName}>
                        {fileName}
                    </h3>

                    <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                        This file is binary or uses an unsupported format for inline text editing.
                    </p>
                </div>
            </div>
        </PreviewShell>
    );
};
