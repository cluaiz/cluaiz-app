import React from 'react';
import { FolderGit2 } from '../icon';
import { FileIcon } from 'react-material-icon-theme';

function getFileExtension(name: string) {
    return name.includes('.') ? name.split('.').pop()?.toLowerCase() : undefined;
}

export function CodeBreadcrumbs({ projectName = 'Workspace', path }: { projectName?: string; path: string }) {
    return (
        <div className="h-6 border-b border-[var(--border-color)]/60 bg-[var(--bg-secondary)]/40 flex items-center px-md text-xs font-mono text-[var(--text-muted)] gap-1.5 flex-shrink-0 select-none overflow-x-auto custom-scrollbar">
            <span className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors flex items-center gap-xs">
                <FolderGit2 className="w-3 h-3 text-[var(--accent-color)]" />
                {projectName}
            </span>
            {path.split(/[\\/]/).map((seg, idx, arr) => {
                const isLast = idx === arr.length - 1;
                return (
                    <React.Fragment key={idx}>
                        <span className="text-[var(--text-muted)]/50">/</span>
                        <span className={isLast ? 'text-[var(--text-primary)] font-medium flex items-center gap-xs' : 'text-[var(--text-muted)]'}>
                            {isLast && <FileIcon fileName={seg} fileExtension={getFileExtension(seg)} languageId={getFileExtension(seg)} size={12} />}
                            {seg}
                        </span>
                    </React.Fragment>
                );
            })}
        </div>
    );
}
