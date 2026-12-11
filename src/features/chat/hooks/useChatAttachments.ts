import React, { useEffect, useState } from 'react';
import { toast } from '../../../components/ui/toast';
import { extractBaseName } from '../../../utils/filePath';
import type { InlinePromptInputHandle } from '../../../components/ui/InlinePromptInput';
import type { StagedAttachment } from '../components/AttachmentStagingDeck';
import { BANNED_ARCHIVE_OR_BINARY_REGEX, formatBytes } from '../components/chatInputHelpers';
import { cloudAccepts, cloudAttachmentKind } from '../utils/cloudAttachments';

interface UseChatAttachmentsOptions {
    textOnly: boolean;
    inlineInputRef: React.RefObject<InlinePromptInputHandle | null>;
    maxAttachmentBytes?: number;
    cloudMetadata?: any;
    activeCloudInputs?: string[];
    isVisionSupported: boolean;
    currentModelShortName: string;
    onCloseAttachMenu: () => void;
}

/** Manages staged file/text attachments, drag-and-drop, and workspace context insertion for ChatInput. */
export function useChatAttachments({
    textOnly,
    inlineInputRef,
    maxAttachmentBytes,
    cloudMetadata,
    activeCloudInputs,
    isVisionSupported,
    currentModelShortName,
    onCloseAttachMenu,
}: UseChatAttachmentsOptions) {
    const [stagedAttachments, setStagedAttachments] = useState<StagedAttachment[]>([]);
    const [isDraggingOver, setIsDraggingOver] = useState(false);

    const handleStageFiles = (files: FileList | any[] | any) => {
        if (textOnly) { toast.info('Extension shared chat currently accepts text only.'); return; }
        if (!files || files.length === 0) return;
        const rawFiles = Array.from(files);

        const rejectedBanned: string[] = [];
        const rejectedVisuals: string[] = [];
        const acceptedFiles: any[] = [];

        for (const file of rawFiles as any[]) {
            const name = (file?.name as string) || 'attachment';
            const type = (file?.type as string) || '';

            if (BANNED_ARCHIVE_OR_BINARY_REGEX.test(name)) {
                rejectedBanned.push(name);
                continue;
            }
            if (maxAttachmentBytes && file.size > maxAttachmentBytes) {
                toast.error(`${name} is ${formatBytes(file.size)}. The App accepts up to ${formatBytes(maxAttachmentBytes)} per file.`);
                continue;
            }
            const kind = cloudAttachmentKind(name, type);
            if (cloudMetadata ? !cloudAccepts(activeCloudInputs, kind) : ((kind === 'image' || kind === 'video') && !isVisionSupported)) {
                rejectedVisuals.push(name);
            } else {
                acceptedFiles.push(file);
            }
        }

        if (rejectedBanned.length > 0) {
            toast.error(
                'Archive and executable files (.zip, .exe, etc.) are not supported. Only documents and supported model media can be attached.',
                { duration: 4500 }
            );
        }
        if (rejectedVisuals.length > 0) {
            toast.error(
                cloudMetadata ? `"${currentModelShortName}" does not accept these file types: ${rejectedVisuals.join(', ')}.`
                    : `"${currentModelShortName || 'Selected model'}" does not support visual attachments. Select a vision model (e.g. Gemma with mmproj) to process images.`,
                { duration: 4500 }
            );
        }
        if (acceptedFiles.length === 0) return;

        const newAttachments: StagedAttachment[] = acceptedFiles.map((file: any) => {
            const name = file.name || 'attachment';
            const size = typeof file.size === 'number' ? file.size : 0;
            const type = file.type || '';
            const isImg = type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|bmp|ico)$/i.test(name);
            const isVid = type.startsWith('video/') || /\.(mp4|mov|avi|mkv|webm)$/i.test(name);
            let previewUrl: string | undefined = undefined;
            if ((isImg || isVid) && typeof URL !== 'undefined' && URL.createObjectURL) {
                try { previewUrl = URL.createObjectURL(file as Blob); } catch {}
            }
            return {
                id: `${name}-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
                name, size, type: type || 'application/octet-stream',
                file: typeof file === 'object' ? file : undefined,
                previewUrl,
            };
        });
        setStagedAttachments(prev => [...newAttachments, ...prev]);
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;
        handleStageFiles(files);
        e.target.value = '';
        onCloseAttachMenu();
    };

    const handleRemoveAttachment = (id: string) => {
        setStagedAttachments(prev => {
            const target = prev.find(a => a.id === id);
            if (target?.previewUrl) {
                try { URL.revokeObjectURL(target.previewUrl); } catch {}
            }
            return prev.filter(a => a.id !== id);
        });
    };

    const handlePasteLargeText = (text: string, name?: string) => {
        if (textOnly) return false;
        const lines = text.split('\n').length;
        const snippetId = `snippet-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`;
        const firstLine = text.trim().split('\n')[0].slice(0, 24);
        const snippetName = name || (firstLine ? `Pasted: "${firstLine}..."` : `Pasted Document (${lines} lines)`);

        const newSnippet: StagedAttachment = {
            id: snippetId,
            name: snippetName,
            size: new Blob([text]).size,
            type: 'text/plain',
            isPastedText: true,
            pastedContent: text,
            lineCount: lines,
        };
        setStagedAttachments(prev => [newSnippet, ...prev]);
        return true;
    };

    const handleExpandPastedText = (item: StagedAttachment) => {
        if (item.pastedContent) {
            inlineInputRef.current?.insertText(item.pastedContent);
            setStagedAttachments(prev => prev.filter(a => a.id !== item.id));
        }
    };

    const addPathChip = (rawPath: string, isFolder: boolean, name?: string, lineRange?: string) => {
        if (!rawPath || rawPath.startsWith('http://') || rawPath.startsWith('https://')) return;
        const cleanPath = rawPath.trim();
        inlineInputRef.current?.insertChip({
            type: isFolder ? 'folder' : 'file',
            name: name || extractBaseName(cleanPath),
            rawPath: cleanPath,
            lineRange,
        });
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDraggingOver(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDraggingOver(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        if (textOnly) { setIsDraggingOver(false); return; }
        e.stopPropagation();
        setIsDraggingOver(false);

        const pastedSnippet = e.dataTransfer.getData('application/cluaiz-pasted-text');
        const snippetId = e.dataTransfer.getData('application/cluaiz-snippet-id');
        if (pastedSnippet) {
            inlineInputRef.current?.insertText(pastedSnippet);
            if (snippetId) handleRemoveAttachment(snippetId);
            return;
        }

        const customData = e.dataTransfer.getData('application/cluaiz-path');
        if (customData) {
            try {
                const parsed = JSON.parse(customData);
                if (parsed.path) {
                    addPathChip(parsed.path, Boolean(parsed.isFolder), parsed.name);
                    return;
                }
            } catch {}
        }

        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            handleStageFiles(e.dataTransfer.files);
            return;
        }

        const text = e.dataTransfer.getData('text/plain');
        if (text) {
            const trimmed = text.trim();
            if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://') &&
                (trimmed.match(/^[a-zA-Z]:[\\/]/) || trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('.\\'))) {
                addPathChip(trimmed, false);
            } else {
                inlineInputRef.current?.insertText(trimmed);
                if (snippetId) handleRemoveAttachment(snippetId);
            }
        }
    };

    useEffect(() => {
        if (textOnly) return;
        const handleInsertContext = (e: any) => {
            const detail = e.detail;
            if (!detail) return;
            if (typeof detail.text === 'string') {
                handlePasteLargeText(detail.text, detail.name);
            } else if (detail.path) {
                addPathChip(detail.path, Boolean(detail.isFolder), detail.name, detail.lineRange);
            }
            inlineInputRef.current?.focus();
        };
        document.addEventListener('insert-chat-context', handleInsertContext);
        return () => document.removeEventListener('insert-chat-context', handleInsertContext);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [textOnly]);

    return {
        stagedAttachments,
        setStagedAttachments,
        isDraggingOver,
        handleStageFiles,
        handleFileSelect,
        handleRemoveAttachment,
        handlePasteLargeText,
        handleExpandPastedText,
        handleDragOver,
        handleDragLeave,
        handleDrop,
    };
}
