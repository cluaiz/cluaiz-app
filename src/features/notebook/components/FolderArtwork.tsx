import './FolderArtwork.css';
import type { ComponentType, CSSProperties, ReactNode } from 'react';
import { WorkItemIcon } from './WorkItemIcon';

/**
 * Solid flap geometry adapted from React Bits Folder (224 × 176, raised tab,
 * front beginning 30% down, and a −64° open flap).
 * Copyright (c) 2026 David Haz. See ReactBitsFolder.LICENSE.md.
 */
export function FolderArtwork({ files, status, statusDetail, summary, folderFallback, icon: Icon, iconColor, color }: {
    files: { name: string; preview?: ReactNode }[];
    status: string;
    statusDetail?: string;
    /** What is inside: counted files and folders, or lines in the folder's own words */
    summary?: { files: number; folders: number } | string[];
    folderFallback?: string;
    /** An icon in the centre of the folder's front, in any colour (default: the text colour) */
    icon?: ComponentType<{ className?: string }>;
    iconColor?: string;
    /** The folder's own colour (default: the theme's folder colour) */
    color?: string;
}) {
    const label = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
    const lines = Array.isArray(summary) ? summary : summary && [label(summary.files, 'file'), label(summary.folders, 'folder')];
    const note = lines ? lines.join(' · ') : status;
    return (
        <div className="work-folder-preview flex h-32 items-end justify-center" data-folder-preview
            style={color ? { '--folder-color': color } as CSSProperties : undefined}>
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
                    {!files.length && lines && (
                        <div className="work-folder-paper work-folder-summary flex flex-col items-center justify-center">
                            {lines.map(line => <span key={line}>{line}</span>)}
                        </div>
                    )}
                </div>
                <div className="work-folder-flap">
                    {Icon && <span className="work-folder-icon" data-folder-icon style={iconColor ? { color: iconColor } : undefined}><Icon className="h-7 w-7" /></span>}
                </div>
            </div>
            {(files.length > 0 || !lines) && <span className="work-folder-count text-2xs text-[var(--text-muted)]" title={statusDetail}>{note}</span>}
            </>}
        </div>
    );
}
