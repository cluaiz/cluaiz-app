import './FolderArtwork.css';
import type { ReactNode } from 'react';
import { WorkItemIcon } from './WorkItemIcon';

/**
 * Solid flap geometry adapted from React Bits Folder (224 × 176, raised tab,
 * front beginning 30% down, and a −64° open flap).
 * Copyright (c) 2026 David Haz. See ReactBitsFolder.LICENSE.md.
 */
export function FolderArtwork({ files, status, statusDetail, summary, folderFallback }: {
    files: { name: string; preview?: ReactNode }[];
    status: string;
    statusDetail?: string;
    summary?: { files: number; folders: number };
    folderFallback?: string;
}) {
    const label = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
    const note = summary ? `${label(summary.files, 'file')} · ${label(summary.folders, 'folder')}` : status;
    return (
        <div className="work-folder-preview flex h-32 items-end justify-center" data-folder-preview>
            {folderFallback ? (
                <div className="grid h-full place-items-center" title={statusDetail ?? status}>
                    <WorkItemIcon name={folderFallback} folder size={54} />
                </div>
            ) : <>
            <div className="work-folder-art">
                <div className="work-folder-back" />
                <div className="work-folder-papers">
                    {files.map(({ name, preview }, index) => (
                        <div key={name} className="work-folder-paper" style={{ '--sheet': index - (files.length - 1) / 2 } as React.CSSProperties}>
                            {preview}
                        </div>
                    ))}
                    {!files.length && summary && (
                        <div className="work-folder-paper work-folder-summary flex flex-col items-center justify-center">
                            <span>{label(summary.files, 'file')}</span>
                            <span>{label(summary.folders, 'folder')}</span>
                        </div>
                    )}
                </div>
                <div className="work-folder-flap" />
            </div>
            {(files.length > 0 || !summary) && <span className="work-folder-count text-px-10 text-[var(--text-muted)]" title={statusDetail}>{note}</span>}
            </>}
        </div>
    );
}
