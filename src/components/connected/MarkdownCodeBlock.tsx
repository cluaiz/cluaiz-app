import React, { useMemo } from 'react';
import { CodeBlock as SdkCodeBlock } from '../../../packages/sdk/src/ui/markdown/CodeBlock';
import { ProjectCard } from '../../features/workspace/components/ProjectCard';
import { useProjectStore, CODE_WORKSPACE_ENABLED } from '../../store/workspace/useProjectStore';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { isFlowText, useFlowApplyTarget } from '../../features/automation/applyTarget';
import { releaseFeatures } from '../../core/releaseFeatures';

interface CodeBlockProps {
    language: string;
    value: string;
    allowWorkspaceOpen?: boolean;
}

/** App wrapper: wires the SDK code block to the workspace, layout and flow builder stores. */
export const CodeBlock: React.FC<CodeBlockProps> = ({ language, value, allowWorkspaceOpen: allowWorkspaceProp = false }) => {
    // No "Open in Workspace" button or project card while the code workspace is hidden
    const allowWorkspaceOpen = allowWorkspaceProp && CODE_WORKSPACE_ENABLED;
    const { setSplitPaneWidth } = useLayoutStore();
    const flowTarget = useFlowApplyTarget(state => state.target);
    const isFlow = useMemo(() => Boolean(flowTarget) && /^(ya?ml|json)$/i.test(language) && isFlowText(value), [flowTarget, language, value]);

    // Multi-file project manifest block
    if (allowWorkspaceOpen && (language === 'project' || language === 'workspace')) {
        try {
            const parsed = JSON.parse(value);
            if (parsed && parsed.files && typeof parsed.files === 'object') {
                return (
                    <ProjectCard
                        id={parsed.id || `proj_${Date.now()}`}
                        name={parsed.name || 'Application Project'}
                        description={parsed.description}
                        files={parsed.files}
                    />
                );
            }
        } catch {}
    }

    const openInWorkspace = async (code: string, filename: string) => {
        try {
            const store = useProjectStore.getState();
            const activeProj = store.getActiveProject();
            if (activeProj) {
                await store.createFile(filename, code);
                store.setActiveFile(filename);
                store.openWorkspace();
            } else {
                const projId = `workspace_snippet_${Date.now()}`;
                await store.createOrUpdateProject(projId, 'Scratch Workspace', { [filename]: code }, 'Created from chat snippet');
                store.openWorkspace(projId);
                store.setActiveFile(filename);
            }
            setSplitPaneWidth(50);
        } catch (err) {
            console.error('Failed to open snippet in workspace:', err);
        }
    };

    const flowAction = releaseFeatures.automation && isFlow && flowTarget ? flowTarget : null;
    return <SdkCodeBlock language={language} value={value}
        onOpenInWorkspace={allowWorkspaceOpen ? openInWorkspace : undefined} flowAction={flowAction} />;
};
