import React from 'react';
import { Icons } from '../../components/animate-ui/icons';
import { useChatProjectsStore, type ChatProject } from '../../store/chat/useChatProjectsStore';
import { useChatStore } from '../../store/chat/useChatStore';
import { ProjectHeader, ProjectHeaderIconButton, ProjectInstructionsCard } from './ProjectParts';
import { ProjectFilesPanel } from './ProjectFiles';

interface ProjectWorkspacePaneProps {
    /**
     * - `full`: the project page (composer, instructions, files), shown while no chat of the project is
     *   open; the project's chats are in the normal sidebar chat list
     * - `split`: the right pane next to an open project chat (instructions and files)
     */
    mode: 'full' | 'split';
    project: ChatProject;
    /** The chat composer for a new chat in this project (used in `full` mode). */
    composerSlot?: React.ReactNode;
}

export const ProjectWorkspacePane: React.FC<ProjectWorkspacePaneProps> = ({ mode, project, composerSlot }) => {
    if (mode === 'split') {
        return (
            <div className="flex flex-col h-full bg-[var(--bg-secondary)] text-[var(--text-primary)] overflow-hidden font-[family-name:var(--font-family)]">
                <ProjectHeader
                    project={project}
                    compact
                    actions={
                        <>
                            <ProjectHeaderIconButton
                                title="Open project page"
                                onClick={() => {
                                    useChatProjectsStore.getState().openProject(project.id);
                                    void useChatStore.getState().switchSession(null);
                                }}
                            >
                                <Icons.FolderOpen className="w-4 h-4" />
                            </ProjectHeaderIconButton>
                            <ProjectHeaderIconButton title="Hide project pane" onClick={() => useChatProjectsStore.getState().setProjectPaneOpen(false)}>
                                <Icons.X className="w-4 h-4" />
                            </ProjectHeaderIconButton>
                        </>
                    }
                />
                <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                    <ProjectInstructionsCard project={project} />
                    <ProjectFilesPanel project={project} />
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 h-full flex flex-col bg-[var(--bg-primary)] text-[var(--text-primary)] overflow-hidden font-[family-name:var(--font-family)]">
            <ProjectHeader
                project={project}
                actions={
                    <ProjectHeaderIconButton title="Close project" onClick={() => useChatProjectsStore.getState().closeProject()}>
                        <Icons.X className="w-4 h-4" />
                    </ProjectHeaderIconButton>
                }
            />
            <div className="flex-1 overflow-y-auto custom-scrollbar">
                <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
                    {/* The sidebar's "+" on a project focuses this composer (see openProjectPage) */}
                    <div data-project-composer>{composerSlot}</div>
                    <ProjectInstructionsCard project={project} />
                    <ProjectFilesPanel project={project} />
                </div>
            </div>
        </div>
    );
};
