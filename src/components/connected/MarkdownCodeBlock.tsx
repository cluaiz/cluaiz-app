import React, { useMemo } from 'react';
import { CodeBlock as SdkCodeBlock } from '@cluaiz/ui/markdown';
import { ChatVisual, VisualBoundary, blockKind, mayBeArtifact } from '@cluaiz/ui/chat';
import { Artifact } from './Artifact';
import { ProjectCard } from '../../features/workspace/components/ProjectCard';
import { useProjectStore, CODE_WORKSPACE_ENABLED } from '../../store/workspace/useProjectStore';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { useThemeStore } from '../../store/ui/useThemeStore';
import { isFlowText, useFlowApplyTarget } from '../../features/automation/applyTarget';
import { releaseFeatures } from '../../core/releaseFeatures';

interface CodeBlockProps {
    language: string;
    value: string;
    allowWorkspaceOpen?: boolean;
    /** Its message and line: the same block after its chat was left and opened again */
    place?: string;
}

/** App wrapper: wires the SDK code block to the workspace (only when a real project workspace is active/open), layout and flow builder stores. */
export const CodeBlock: React.FC<CodeBlockProps> = ({ language, value, allowWorkspaceOpen: allowWorkspaceProp = false, place }) => {
    const hasLinkedWorkspace = useProjectStore(state => Boolean(
        state.activeProjectId && state.projects[state.activeProjectId] && state.isWorkspaceOpen
    ));
    // Only show "Open in Workspace" when a real coding project is actually active and open alongside chat.
    const allowWorkspaceOpen = allowWorkspaceProp && CODE_WORKSPACE_ENABLED && hasLinkedWorkspace;
    const setSplitPaneWidth = useLayoutStore(state => state.setSplitPaneWidth);
    const theme = useThemeStore(state => state.theme);
    const visual = blockKind(language, value);
    const flowTarget = useFlowApplyTarget(state => state.target);
    const isFlow = useMemo(() => Boolean(flowTarget) && /^(ya?ml|json)$/i.test(language) && isFlowText(value), [flowTarget, language, value]);

    // Multi-file project manifest block
    if (allowWorkspaceProp && CODE_WORKSPACE_ENABLED && (language === 'project' || language === 'workspace')) {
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
            if (!activeProj || !store.isWorkspaceOpen) return;
            await store.createFile(filename, code);
            store.setActiveFile(filename);
            store.openWorkspace();
            setSplitPaneWidth(50);
        } catch (err) {
            console.error('Failed to open snippet in workspace:', err);
        }
    };

    const flowAction = releaseFeatures.automation && isFlow && flowTarget ? flowTarget : null;
    const code = <SdkCodeBlock language={language} value={value}
        onOpenInWorkspace={allowWorkspaceOpen ? openInWorkspace : undefined} flowAction={flowAction} />;
    if (visual) return <VisualBoundary value={value} fallback={code}><ChatVisual kind={visual} language={language} value={value} themeKey={theme} fallback={code} /></VisualBoundary>;
    return mayBeArtifact(language) ? <VisualBoundary value={value} fallback={code}><Artifact place={place} language={language} value={value} fallback={code} /></VisualBoundary> : code;
};
