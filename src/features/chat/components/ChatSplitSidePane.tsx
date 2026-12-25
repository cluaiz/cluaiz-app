import React from 'react';
import { Lucide } from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { SidebarToggleIcon } from '../../../components/layout/SidebarToggleIcon';
import { ResizableDivider } from '@cluaiz/ui/layout';
import { StandaloneBrowserPane, useBrowserStore } from '../../browser';
import { WorkspaceEditorPane } from '../../workspace';
import { ArtifactPane } from '../../../components/connected/Artifact';
const ArrowLeftRight = Lucide.ArrowLeftRight;

const WORKSPACE_MIN_PX = 320;

interface ChatSplitSidePaneProps {
    visibleSplitPaneWidth: number;
    hideDivider?: boolean;
    hasProjectFiles: boolean;
    projectFilesOpen: boolean;
    overlayProjectFiles: boolean;
    projectFiles?: React.ReactNode;
    resolvedWorkspace?: React.ReactNode;
    /** A page or document of this chat's answers is open */
    artifactOpen?: boolean;
    splitReversed: boolean;
    onStartDrag: () => void;
    onToggleSwap: () => void;
    onHideProjectFiles: () => void;
}

/** Resizable divider and right/left side pane for project files, code workspace, or standalone inbuilt browser. */
export const ChatSplitSidePane: React.FC<ChatSplitSidePaneProps> = ({
    visibleSplitPaneWidth,
    hideDivider = false,
    hasProjectFiles,
    projectFilesOpen,
    overlayProjectFiles,
    projectFiles,
    resolvedWorkspace,
    artifactOpen = false,
    splitReversed,
    onStartDrag,
    onToggleSwap,
    onHideProjectFiles,
}) => {
    const standaloneBrowserOpen = useBrowserStore((s) => s.standaloneOpen && s.tabs.length > 0);

    return (
        <>
            {visibleSplitPaneWidth < 100 && !hideDivider && (
                <ResizableDivider
                    onMouseDown={(e) => {
                        e.preventDefault();
                        onStartDrag();
                    }}
                    centerAction={{
                        icon: <ArrowLeftRight className="w-3.5 h-3.5" />,
                        tooltip: splitReversed ? "Swap Layout (Chat on Left)" : "Swap Layout (Chat on Right)",
                        onClick: onToggleSwap,
                    }}
                />
            )}
            {hasProjectFiles ? (
                <aside
                    aria-label="Project files"
                    hidden={!projectFilesOpen}
                    style={overlayProjectFiles ? undefined : { minWidth: WORKSPACE_MIN_PX }}
                    className={projectFilesOpen ? `flex h-full min-h-0 flex-col overflow-hidden bg-[var(--bg-secondary)] ${overlayProjectFiles ? 'absolute inset-0 z-40' : 'flex-1 min-w-0'}` : undefined}
                >
                    <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-color)] px-md py-1.5">
                        <h2 className="text-base font-semibold">Project files</h2>
                        {overlayProjectFiles && (
                            <Button variant="ghost" size="icon" aria-label="Hide project files" onClick={onHideProjectFiles}>
                                <SidebarToggleIcon side={splitReversed ? 'left' : 'right'} open size={16} />
                            </Button>
                        )}
                    </div>
                    <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-md">{projectFiles}</div>
                </aside>
            ) : visibleSplitPaneWidth < 100 && (
                <div
                    style={{ minWidth: WORKSPACE_MIN_PX }}
                    className="flex-1 min-w-0 h-full flex flex-col bg-[var(--bg-secondary)] overflow-hidden"
                >
                    {resolvedWorkspace ?? (artifactOpen ? <ArtifactPane /> : standaloneBrowserOpen ? <StandaloneBrowserPane /> : <WorkspaceEditorPane />)}
                </div>
            )}
        </>
    );
};
