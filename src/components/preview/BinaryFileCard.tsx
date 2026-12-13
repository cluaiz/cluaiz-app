import React from 'react';
import { Archive, Binary, FileBox } from '../../../packages/sdk/src/icons/animated/named';
import { isArchiveFile, isExecutableFile } from '../../utils/mediaResolver';

interface BinaryFileCardProps {
    filePath: string;
    fileName: string;
    rootPath?: string;
    content?: string;
}

export const BinaryFileCard: React.FC<BinaryFileCardProps> = ({
    fileName,
}) => {
    const isArchive = isArchiveFile(fileName);
    const isExe = isExecutableFile(fileName);

    return (
        <div className="h-full w-full flex flex-col items-center justify-center p-xl bg-[var(--bg-primary)] select-none font-sans text-center">
            <div className="flex flex-col items-center max-w-sm px-lg">
                {/* Minimal Icon */}
                <div className="w-14 h-14 rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] border border-[var(--border-color)] flex items-center justify-center mb-lg text-[var(--text-muted)] shadow-[var(--shadow-sm)]">
                    {isArchive ? (
                        <Archive className="w-6 h-6 text-[var(--status-warning)]/80" />
                    ) : isExe ? (
                        <Binary className="w-6 h-6 text-cyan-400/80" />
                    ) : (
                        <FileBox className="w-6 h-6 text-[var(--text-muted)]" />
                    )}
                </div>

                {/* File Name */}
                <h3 className="text-base font-semibold text-[var(--text-primary)] mb-sm truncate max-w-xs" title={fileName}>
                    {fileName}
                </h3>

                {/* Minimal VS Code style text */}
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                    The file cannot be displayed in the text editor because it is either binary or uses an unsupported format.
                </p>
            </div>
        </div>
    );
};
