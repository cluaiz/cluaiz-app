import React from 'react';
import {
    ContextChip as SdkContextChip,
    type ContextChipProps,
} from '../../../packages/sdk/src/ui/context-chip/ContextChip';
import { readProjectPreview } from './RichHoverCard';
import { extractBaseName, getFileExtension, parseLineRange, getRelativeWorkspacePath } from '../../utils/filePath';
import { useProjectStore } from '../../store/workspace/useProjectStore';
import { useLayoutStore } from '../../store/ui/useLayoutStore';

export type { ContextChipProps, ContextChipType } from '../../../packages/sdk/src/ui/context-chip/ContextChip';

/** Makes sure the split pane with the workspace is visible. */
function revealSplitPane() {
    const layout = useLayoutStore.getState();
    if (layout.splitPaneWidth >= 95 || layout.splitPaneWidth <= 5) {
        layout.setSplitPaneWidth(50);
    }
}

function openFolder(fullPath: string) {
    useProjectStore.getState().openFolder(fullPath);
    revealSplitPane();
}

function openFile(fullPath: string, lineRange?: string) {
    revealSplitPane();

    const projectStore = useProjectStore.getState();
    const activeId = projectStore.activeProjectId;
    const activeProj = projectStore.getActiveProject();
    const rootPath = activeProj?.rootPath;
    const relPath = getRelativeWorkspacePath(fullPath, rootPath);
    const targetPath = relPath || fullPath;

    // Ensure file exists in project store state so setActiveFile doesn't silently reject it
    if (activeId && activeProj && !activeProj.files[targetPath]) {
        const fileName = extractBaseName(targetPath);
        useProjectStore.setState((state) => {
            const cur = state.projects[activeId];
            if (!cur) return state;
            return {
                projects: {
                    ...state.projects,
                    [activeId]: {
                        ...cur,
                        files: {
                            ...cur.files,
                            [targetPath]: {
                                path: targetPath,
                                name: fileName,
                                content: '',
                                language: getFileExtension(fileName) || 'text',
                                isModified: false
                            }
                        }
                    }
                }
            };
        });
    }

    projectStore.openFile(targetPath);

    const parsedRange = parseLineRange(lineRange);
    document.dispatchEvent(new CustomEvent('workspace-navigate-file', {
        detail: {
            path: targetPath,
            rawPath: fullPath,
            lineRange,
            startLine: parsedRange?.startLine,
            endLine: parsedRange?.endLine
        }
    }));
}

/** App wrapper: file and folder chips open in the App workspace. */
export const ContextChip: React.FC<ContextChipProps> = (props) => (
    <SdkContextChip onOpenFile={openFile} onOpenFolder={openFolder} loadPreview={readProjectPreview} {...props} />
);
