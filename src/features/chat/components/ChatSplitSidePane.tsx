import React from 'react';
import { Icons as AnimatedIcons } from '../../../components/animate-ui/icons';
import { Button } from '../../../components/ui/Button';
import { SidebarToggleIcon } from '../../../components/layout/SidebarToggleIcon';
import { ResizableDivider } from '../../../components/ui/ResizableDivider';
import { WorkspaceEditorPane } from '../../workspace';

const { ArrowLeftRight } = AnimatedIcons;
const WORKSPACE_MIN_PX = 320;

interface ChatSplitSidePaneProps {
    visibleSplitPaneWidth: number;
    hasProjectFiles: boolean;
    projectFilesOpen: boolean;
    overlayProjectFiles: boolean;
    projectFiles?: React.ReactNode;
    resolvedWorkspace?: React.ReactNode;
    splitReversed: boolean;
    onStartDrag: () => void;
    onToggleSwap: () => void;
    onHideProjectFiles: () => void;
}

/** Resizable divider and right/left side pane for project files or the code workspace. */
export const ChatSplitSidePane: React.FC<ChatSplitSidePaneProps> = ({
    visibleSplitPaneWidth,
    hasProjectFiles,
    projectFilesOpen,
    overlayProjectFiles,
    projectFiles,
    resolvedWorkspace,
    splitReversed,
    onStartDrag,
    onToggleSwap,
    onHideProjectFiles,
}) => (
    <>
        {visibleSplitPaneWidth < 100 && (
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
                style={overlayProjectFiles ? undefined : { width: `${100 - visibleSplitPaneWidth}%`, minWidth: WORKSPACE_MIN_PX }}
                className={projectFilesOpen ? `flex h-full min-h-0 flex-col overflow-hidden bg-[var(--bg-secondary)] ${overlayProjectFiles ? 'absolute inset-0 z-40' : ''}` : undefined}
            >
                <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-color)] px-3 py-1.5">
                    <h2 className="text-sm font-semibold">Project files</h2>
                    <Button variant="ghost" size="icon" aria-label="Hide project files" onClick={onHideProjectFiles}>
                        <SidebarToggleIcon side={splitReversed ? 'left' : 'right'} open size={16} />
                    </Button>
                </div>
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-3">{projectFiles}</div>
            </aside>
        ) : visibleSplitPaneWidth < 100 && (
            <div
                style={{ width: `${100 - visibleSplitPaneWidth}%`, minWidth: WORKSPACE_MIN_PX }}
                className="h-full flex flex-col bg-[var(--bg-secondary)] overflow-hidden"
            >
                {resolvedWorkspace ?? <WorkspaceEditorPane />}
            </div>
        )}
    </>
);
