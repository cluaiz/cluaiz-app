import React, { createContext, useCallback, useContext } from 'react';
import { MarkdownRenderer as SdkMarkdownRenderer, type MarkdownReference } from '@cluaiz/ui/markdown';
import { useProjectStore } from '../../store/workspace/useProjectStore';
import { rowOf } from '../../store/chat/temporaryRow';
import { ContextChip } from './ContextChip';
import { CodeBlock } from './MarkdownCodeBlock';

export { parseMarkdownWithFrontmatter } from '@cluaiz/ui/markdown';
export type { MarkdownFrontmatterMetadata } from '@cluaiz/ui/markdown';

export interface MarkdownRendererProps {
    content: string;
    className?: string;
    allowWorkspaceOpen?: boolean;
    onPreviewReference?: (path: string, isFolder: boolean) => void;
    messageId?: string;
    /** Lines of the message before `content`, when it is one part of it */
    linesBefore?: number;
}

/** What a page draws in place of a code block of this language in the answers of its chat. Keep the object: another one draws the answers again. */
export const OwnBlocks = createContext<Record<string, (value: string) => React.ReactNode>>({});

/** The language is what the model wrote, so a name that every object has (`constructor`) is none of the page's */
export const ownBlock = (own: React.ContextType<typeof OwnBlocks>, language: string) => (Object.prototype.hasOwnProperty.call(own, language) ? own[language] : undefined);

const renderMermaid = (content: string) => <CodeBlock language="mermaid" value={content} />;
const isKnownFile = (path: string) => {
    const project = useProjectStore.getState().getActiveProject();
    return Boolean(project?.files && project.files[path]);
};

/** App wrapper: file chips, workspace code blocks and theme-aware diagrams for the SDK renderer. */
const MarkdownRendererComponent: React.FC<MarkdownRendererProps> = ({ content, className, allowWorkspaceOpen = false, onPreviewReference, messageId, linesBefore = 0 }) => {
    // A spoken answer gets another id when it is logged; its row stays, and so does the page that was opened from it
    const row = messageId && (rowOf(messageId) ?? messageId);
    const own = useContext(OwnBlocks);
    const renderCodeBlock = useCallback(({ line, ...block }: { language: string; value: string; line?: number }) => {
        const draw = messageId ? ownBlock(own, block.language) : undefined;
        return draw ? draw(block.value) : <CodeBlock {...block} place={row && line ? `${row}:${linesBefore + line}` : undefined} allowWorkspaceOpen={allowWorkspaceOpen} />;
    },
    [allowWorkspaceOpen, row, linesBefore, messageId, own]);
    const renderReference = useCallback((ref: MarkdownReference) => ref.kind === 'mention'
        ? <ContextChip id={ref.path} rawPath={ref.path} type={ref.isFolder ? 'folder' : 'file'} lineRange={ref.lineRange}
            onPreview={onPreviewReference ? () => onPreviewReference(ref.path, ref.isFolder) : undefined} />
        : <ContextChip id={ref.path} rawPath={ref.path} name={ref.name} lineRange={ref.lineRange}
            className="inline-flex align-middle mx-xs my-0.5 shadow-xs" />, [onPreviewReference]);
    return <SdkMarkdownRenderer content={content} className={className} renderCodeBlock={renderCodeBlock}
        renderMermaid={renderMermaid} renderReference={renderReference} isKnownFile={isKnownFile} />;
};

export const MarkdownRenderer = React.memo(MarkdownRendererComponent, (prev, next) => {
    return (
        prev.content === next.content &&
        prev.className === next.className &&
        prev.allowWorkspaceOpen === next.allowWorkspaceOpen &&
        prev.onPreviewReference === next.onPreviewReference &&
        prev.messageId === next.messageId &&
        prev.linesBefore === next.linesBefore
    );
});
