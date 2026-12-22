import React from 'react';
import {
    MarkdownPreview as BaseMarkdownPreview,
    type MarkdownPreviewProps as BaseMarkdownPreviewProps,
} from '../../../packages/preview/src/MarkdownPreview';
import { MarkdownRenderer } from '../connected/MarkdownRenderer';

const handleAskAi = (selection: { path: string; name: string; selectedText: string; language: string }) => {
    document.dispatchEvent(new CustomEvent('insert-chat-context', { detail: selection }));
};

export const MarkdownPreview: React.FC<Omit<BaseMarkdownPreviewProps, 'renderMarkdown' | 'onAskAi'>> = (props) => (
    <BaseMarkdownPreview
        {...props}
        renderMarkdown={(content) => <MarkdownRenderer content={content} />}
        onAskAi={handleAskAi}
    />
);
