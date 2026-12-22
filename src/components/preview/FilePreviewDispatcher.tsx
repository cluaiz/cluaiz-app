import React from 'react';
import {
    FilePreviewDispatcher as BaseFilePreviewDispatcher,
    isImageFile,
    isVideoFile,
    isAudioFile,
    isPdfFile,
    isMarkdownFile,
    isBinaryUnsupportedFile,
    isPreviewableFile,
    type FilePreviewDispatcherProps as BaseProps,
} from '../../../packages/preview/src/FilePreviewDispatcher';
import { resolveMediaUrl, resolveMediaUrlSync } from '../../utils/mediaResolver';
import { MarkdownRenderer } from '../connected/MarkdownRenderer';

export { isImageFile, isVideoFile, isAudioFile, isPdfFile, isMarkdownFile, isBinaryUnsupportedFile, isPreviewableFile };

const APP_RESOLVER = { resolveSync: resolveMediaUrlSync, resolve: resolveMediaUrl };

const openExternal = (url: string) => {
    if (/^https?:\/\//i.test(url)) {
        document.dispatchEvent(new CustomEvent('cluaiz:open-browser', { cancelable: true, detail: { url } }));
        return;
    }
    window.open(url, '_blank');
};

const handleAskAi = (selection: { path: string; name: string; selectedText: string; language: string }) => {
    document.dispatchEvent(new CustomEvent('insert-chat-context', { detail: selection }));
};

export const FilePreviewDispatcher: React.FC<Omit<BaseProps, 'resolver' | 'onOpenExternal' | 'renderMarkdown' | 'onAskAi'>> = (props) => (
    <BaseFilePreviewDispatcher
        {...props}
        resolver={APP_RESOLVER}
        onOpenExternal={openExternal}
        renderMarkdown={(content) => <MarkdownRenderer content={content} />}
        onAskAi={handleAskAi}
    />
);
