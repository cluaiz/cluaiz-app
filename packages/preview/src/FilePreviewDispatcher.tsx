import React from 'react';
import * as Lucide from '@cluaiz/ui/icon/lucide';
import { CodeEditor, normalizeLanguage } from '@cluaiz/ui/code';
import { ImagePreview } from './ImagePreview';
import { VideoPreview } from './VideoPreview';
import { AudioPreview } from './AudioPreview';
import { PdfPreview } from './PdfPreview';
import { MarkdownPreview, type MarkdownPreviewProps } from './MarkdownPreview';
import { BinaryFileCard } from './BinaryFileCard';
import { PreviewShell } from './PreviewShell';
import {
    isImageFile,
    isVideoFile,
    isAudioFile,
    isPdfFile,
    isMarkdownFile,
    isBinaryUnsupportedFile,
    isPreviewableFile,
} from './fileKinds';
import type { MediaResolver, PreviewHeaderOptions } from './types';

export { isImageFile, isVideoFile, isAudioFile, isPdfFile, isMarkdownFile, isBinaryUnsupportedFile, isPreviewableFile };

export interface FilePreviewDispatcherProps extends PreviewHeaderOptions {
    filePath: string;
    fileName: string;
    content: string;
    rootPath?: string;
    onChangeContent?: (newContent: string) => void;
    allowCode?: boolean;
    /** Fall back to read-only CodeEditor for code/text files when true. */
    allowCodeFallback?: boolean;
    resolver?: MediaResolver;
    onOpenExternal?: (url: string) => void;
    renderMarkdown?: MarkdownPreviewProps['renderMarkdown'];
    onAskAi?: MarkdownPreviewProps['onAskAi'];
}

export const FilePreviewDispatcher: React.FC<FilePreviewDispatcherProps> = ({
    filePath,
    fileName,
    content,
    rootPath,
    onChangeContent,
    allowCode = true,
    allowCodeFallback = false,
    resolver,
    onOpenExternal,
    renderMarkdown,
    onAskAi,
    ...headerOpts
}) => {
    if (isImageFile(fileName)) {
        return (
            <ImagePreview
                {...headerOpts}
                filePath={filePath}
                fileName={fileName}
                content={content}
                rootPath={rootPath}
                onChangeContent={onChangeContent}
                resolver={resolver}
            />
        );
    }
    if (isVideoFile(fileName)) {
        return (
            <VideoPreview
                {...headerOpts}
                filePath={filePath}
                fileName={fileName}
                rootPath={rootPath}
                content={content}
                resolver={resolver}
            />
        );
    }
    if (isAudioFile(fileName)) {
        return (
            <AudioPreview
                {...headerOpts}
                filePath={filePath}
                fileName={fileName}
                rootPath={rootPath}
                content={content}
                resolver={resolver}
            />
        );
    }
    if (isPdfFile(fileName)) {
        return (
            <PdfPreview
                {...headerOpts}
                filePath={filePath}
                fileName={fileName}
                content={content}
                rootPath={rootPath}
                resolver={resolver}
                onOpenExternal={onOpenExternal}
            />
        );
    }
    if (isMarkdownFile(fileName)) {
        return (
            <MarkdownPreview
                {...headerOpts}
                filePath={filePath}
                fileName={fileName}
                content={content}
                onChange={onChangeContent}
                allowCode={allowCode}
                hideHeader={headerOpts.hideHeader && !allowCode}
                readOnly={headerOpts.hideHeader || headerOpts.showHeader === false}
                renderMarkdown={renderMarkdown}
                onAskAi={onAskAi}
            />
        );
    }
    if (isBinaryUnsupportedFile(fileName)) {
        return (
            <BinaryFileCard
                {...headerOpts}
                filePath={filePath}
                fileName={fileName}
                rootPath={rootPath}
                content={content}
            />
        );
    }
    if (allowCodeFallback) {
        const rawExt = fileName.includes('.') ? (fileName.split('.').pop() || 'plaintext') : 'plaintext';
        const language = normalizeLanguage(rawExt.toLowerCase());
        return (
            <PreviewShell
                {...headerOpts}
                fileName={fileName}
                headerIcon={<Lucide.FileCode className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />}
                headerMeta={headerOpts.headerMeta ?? rawExt.toUpperCase()}
                downloadText={content}
            >
                <CodeEditor
                    value={content}
                    language={language}
                    filePath={filePath}
                    fileName={fileName}
                    readOnly={!onChangeContent}
                    onChange={onChangeContent}
                    height="100%"
                    showToolbar={false}
                />
            </PreviewShell>
        );
    }
    return null;
};

export const FilePreview = FilePreviewDispatcher;
