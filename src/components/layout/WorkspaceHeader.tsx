import React from 'react';
import { ArrowLeft } from '../../../packages/sdk/src/icons/animated/named';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { pushViewRoute } from '../../core/router';

interface WorkspaceHeaderProps {
    icon: React.ComponentType<{ className?: string }>;
    title: string;
    description: string;
    actions?: React.ReactNode;
}

/** Top bar of a full-page workspace: back to chat, its name, and its own actions. */
export const WorkspaceHeader: React.FC<WorkspaceHeaderProps> = ({ icon: Icon, title, description, actions }) => {
    const backToChat = () => {
        useLayoutStore.getState().setActiveView('chat');
        pushViewRoute('chat');
    };

    return (
        <header className="h-14 border-b border-[var(--border-color)]/80 bg-[var(--bg-secondary)]/60 backdrop-blur-md px-xl flex items-center justify-between flex-shrink-0 z-sticky">
            <div className="flex items-center gap-md">
                <button
                    type="button"
                    onClick={backToChat}
                    className="p-1.5 rounded-[var(--radius-md)] border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
                    title="Back to Chat"
                >
                    <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="h-4 w-px bg-[var(--border-color)]" />
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-[var(--radius-lg)] bg-[var(--accent-color)]/10 border border-[var(--accent-color)]/25 flex items-center justify-center text-[var(--accent-color)]">
                        <Icon className="w-4 h-4" />
                    </div>
                    <div>
                        <div className="flex items-center gap-sm">
                            <h1 className="text-base font-bold text-[var(--text-primary)] tracking-tight">{title}</h1>
                            <span className="text-2xs font-mono font-bold px-1.5 py-0.5 rounded-sm bg-[var(--accent-color)]/10 text-[var(--accent-color)] border border-[var(--accent-color)]/20 uppercase tracking-wider">
                                Workspace
                            </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)] line-clamp-1">{description}</p>
                    </div>
                </div>
            </div>
            {actions && <div className="flex items-center gap-sm">{actions}</div>}
        </header>
    );
};
