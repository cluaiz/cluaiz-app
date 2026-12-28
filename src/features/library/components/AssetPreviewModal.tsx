import React, { useState } from 'react';
import { FileIcon, FolderIcon } from 'react-material-icon-theme';
import { fsApi } from '../../../api/engine/fs';
import type { DiskItemDto } from '../../../api/engine/fs/fs.types';
import { isMarkdownFile, isMediaOrBinaryFile } from '../../../utils/mediaResolver';
import { base64ToBlob, sniffMimeType } from '../../../utils/mimeSniffer';
import { getFileExtension } from '../../../utils/filePath';
import { LibraryAsset } from '../types';
import { FileView, fileKind } from './FileView';
import { CodeEditor } from '@cluaiz/ui/code';
import { FilePreviewDispatcher, isPreviewableFile } from '../../../components/preview/FilePreviewDispatcher';
import { detectLanguageFromPath } from '../../../store/workspace/useProjectStore';
import { PageSkeleton, toast, Tooltip } from '@cluaiz/ui/feedback';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Dialog } from '@cluaiz/ui/overlay';
import { Lucide } from '@cluaiz/ui/icon';

interface AssetPreviewModalProps {
    asset: LibraryAsset | null;
    onClose: () => void;
    onOpenInWorkspace?: (asset: LibraryAsset) => void;
    onJumpToChat: (sessionId: string) => void;
}

function formatBytes(bytes?: number | null): string {
    if (!bytes || bytes <= 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export const AssetPreviewModal: React.FC<AssetPreviewModalProps> = ({
    asset,
    onClose,
    onJumpToChat
}) => {
    const [copied, setCopied] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [draftContent, setDraftContent] = useState<string | null>(null);
    React.useEffect(() => {
        setExpanded(false);
        setDraftContent(null);
    }, [asset]);
    const [referenceResult, setReferenceResult] = useState<{
        source: LibraryAsset;
        entries?: DiskItemDto[];
        content?: string;
        url?: string;
        error?: string;
    }>();
    React.useEffect(() => {
        if (!asset?.reference) return;
        const { path, isFolder } = asset.reference;
        const controller = new AbortController();
        let url: string | undefined;
        const load = async () => {
            if (isFolder) return { entries: (await fsApi.listDir({ dir_path: path })).items };
            const binary = isMediaOrBinaryFile(asset.name);
            try {
                const file = await fsApi.readFile({ path, is_binary: binary }, controller.signal);
                if (controller.signal.aborted) return {};
                if (!binary) return { content: file.content };
                url = URL.createObjectURL(base64ToBlob(file.content, sniffMimeType(file.content, asset.extension)));
                return { url };
            } catch (fileError) {
                // Older messages saved folder paths without a trailing separator.
                if (!controller.signal.aborted) {
                    try { return { entries: (await fsApi.listDir({ dir_path: path })).items }; }
                    catch { /* Keep the original read error. */ }
                }
                throw fileError;
            }
        };
        void load().then(result => {
            if (!controller.signal.aborted) setReferenceResult({ source: asset, ...result });
        }).catch(error => {
            if (!controller.signal.aborted) setReferenceResult({
                source: asset, error: error instanceof Error ? error.message : String(error),
            });
        });
        return () => {
            controller.abort();
            if (url) URL.revokeObjectURL(url);
        };
    }, [asset]);
    const reference = referenceResult?.source === asset ? referenceResult : undefined;
    const previewUrl = reference?.url ?? asset?.previewUrl;
    const ending = getFileExtension(asset?.name) ?? '', kind = fileKind(ending);
    // A file on another website cannot be read here, only shown
    const fileUrl = previewUrl ?? (asset?.content?.startsWith('data:') ? asset.content : undefined), here = !fileUrl?.startsWith('http');
    const isFolder = Boolean(asset?.reference?.isFolder || reference?.entries);

    const resolvedContent = React.useMemo(() => {
        if (reference?.content !== undefined) return reference.content;
        if (!asset || isMediaOrBinaryFile(asset.name)) return '';
        // A sent text file comes back as a data URI (`data:text/markdown;base64,...`): show its text
        const dataUri = asset.content?.startsWith('data:') ? asset.content
            : !asset.content && asset.previewUrl?.startsWith('data:') ? asset.previewUrl : undefined;
        if (asset.content && !dataUri) return asset.content;
        if (dataUri) {
            try {
                const base64 = dataUri.split(',')[1];
                if (base64) {
                    const binaryString = atob(base64);
                    const bytes = new Uint8Array(binaryString.length);
                    for (let i = 0; i < binaryString.length; i++) {
                        bytes[i] = binaryString.charCodeAt(i);
                    }
                    return new TextDecoder('utf-8').decode(bytes);
                }
            } catch {
                try {
                    return atob(dataUri.split(',')[1] || '');
                } catch {}
            }
        }
        return '';
    }, [asset, reference?.content]);

    if (!asset) return null;

    const canEdit = Boolean(asset.staged && asset.onUpdateContent);
    const activeContent = canEdit && draftContent !== null ? draftContent : resolvedContent;
    const displaySize = canEdit && draftContent !== null ? new TextEncoder().encode(activeContent).length : asset.size;

    const handleCopy = () => {
        if (!activeContent) return;
        navigator.clipboard.writeText(activeContent);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        toast.success('Code copied to clipboard');
    };

    const handleDownload = () => {
        if (activeContent) {
            const blob = new Blob([activeContent], { type: asset.type || 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = asset.name;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            toast.success(`Downloaded ${asset.name}`);
            return;
        }

        if (asset.previewUrl) {
            const a = document.createElement('a');
            a.href = asset.previewUrl;
            a.download = asset.name;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            toast.success(`Downloaded ${asset.name}`);
            return;
        }

        toast.info('No download available for this file.');
    };

    const language = detectLanguageFromPath(asset.name) as any;

    return (
        <Dialog open onClose={onClose} size={expanded ? 'full' : 'xl'} aria-label={`Preview ${asset.name}`}
            className={`select-text ${expanded ? '' : 'h-[calc(85dvh/var(--app-zoom,1))] max-h-[900px]'}`}
            title={
                <span className="flex items-center gap-sm min-w-0">
                    <span className="shrink-0 flex items-center">
                        {isFolder ? <FolderIcon folderName={asset.name} size={18} /> : <FileIcon
                            fileName={asset.name}
                            fileExtension={asset.extension || 'file'}
                            size={18}
                        />}
                    </span>
                    <span className="truncate font-semibold" title={asset.name}>{asset.name}</span>
                    {!asset.reference && (
                        <span className="text-xs font-mono font-normal text-[var(--text-muted)] shrink-0">
                            {formatBytes(displaySize)}
                        </span>
                    )}
                </span>
            }
            headerExtra={<div className="flex items-center gap-[var(--space-xs)] shrink-0">
                {activeContent && (
                    <Tooltip title={copied ? 'Copied' : 'Copy'} position="bottom">
                        <IconButton
                            size="sm"
                            aria-label={copied ? 'Copied' : 'Copy content'}
                            onClick={handleCopy}
                            className={copied ? 'text-[var(--status-success)] hover:text-[var(--status-success)]' : undefined}
                        >
                            {copied ? <Lucide.Check aria-hidden="true" /> : <Lucide.Copy aria-hidden="true" />}
                        </IconButton>
                    </Tooltip>
                )}

                {/* No download button: the file is already on this computer (owner, 2026-11-27) */}

                <Tooltip title={expanded ? 'Restore preview size' : 'Expand preview'} position="bottom">
                    <IconButton
                        size="sm"
                        aria-label={expanded ? 'Restore preview size' : 'Expand preview'}
                        onClick={() => setExpanded(isExpanded => !isExpanded)}
                    >
                        {expanded ? <Lucide.Minimize2 aria-hidden="true" /> : <Lucide.Maximize2 aria-hidden="true" />}
                    </IconButton>
                </Tooltip>
            </div>}
            scrollBody={false} bodyClassName="flex min-h-0 flex-1 flex-col p-0">
            {/* Modal Body: 100% Reused Existing Components (FilePreviewDispatcher or CodeEditor) */}
            <div className="flex-1 w-full h-full min-h-0 overflow-hidden bg-[var(--bg-primary)] flex flex-col relative">
                {asset.reference && !reference ? (
                    <PageSkeleton variant="media" label="Loading preview" />
                ) : reference?.error ? (
                    <p role="alert" className="p-5 text-base text-[var(--text-muted)]">{reference.error}</p>
                ) : reference?.entries ? (
                    <ul aria-label="Folder contents" className="overflow-auto p-lg">
                        {reference.entries.length === 0 && <li className="p-sm text-base text-[var(--text-muted)]">This folder is empty.</li>}
                        {reference.entries.map(entry => <li key={entry.path} className="flex items-center gap-sm px-sm py-1.5 text-base">
                            {entry.isFolder ? <FolderIcon folderName={entry.name} size={17} />
                                : <FileIcon fileName={entry.name} fileExtension={getFileExtension(entry.name)} size={17} />}
                            <bdi>{entry.name}</bdi>
                        </li>)}
                    </ul>
                ) : !canEdit && kind && here && (fileUrl || kind === 'table') ? (
                    <FileView key={asset.id} extension={ending} name={asset.name}
                        content={fileUrl ? { url: fileUrl } : { text: resolvedContent }} />
                ) : !canEdit && isPreviewableFile(asset.name) ? (
                    <FilePreviewDispatcher
                        filePath={asset.name}
                        fileName={asset.name}
                        content={isMarkdownFile(asset.name) ? resolvedContent : (previewUrl || resolvedContent)}
                        hideHeader
                        allowCode={Boolean(asset.staged)}
                    />
                ) : (
                    <CodeEditor
                        value={activeContent}
                        onChange={canEdit ? (next) => {
                            setDraftContent(next);
                            asset.onUpdateContent?.(next);
                        } : undefined}
                        language={language}
                        filePath={asset.name}
                        fileName={asset.name}
                        readOnly={!canEdit}
                        height="100%"
                        className="h-full border-0 rounded-none shadow-none"
                        showToolbar={false}
                        showMinimap={true}
                        showLineNumbers={true}
                    />
                )}
            </div>

            {/* Modal Footer: only shown when this asset is referenced in one or more chats */}
            {Array.isArray(asset.usages) && asset.usages.length > 0 && (
                <footer className="px-md py-sm border-t border-[var(--border-color)] bg-[var(--bg-secondary)] flex flex-wrap items-center gap-sm text-sm select-none shrink-0">
                    <span className="text-[var(--text-muted)] text-xs">Referenced in:</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                        {asset.usages.map((u, uIdx) => (
                            <Button variant="ghost"
                                size="sm"
                                key={`${u.sessionId}_${uIdx}`}
                                type="button"
                                onClick={() => {
                                    onJumpToChat(u.sessionId);
                                    onClose();
                                }}
                                className="gap-xs text-xs"
                                title={`Jump to chat: ${u.sessionTitle}`}
                            >
                                <Lucide.MessageSquare size={12} className="text-[var(--accent-color)]" aria-hidden="true" />
                                <span className="truncate max-w-[140px]">{u.sessionTitle}</span>
                                <Lucide.ArrowUpRight size={12} className="opacity-50" aria-hidden="true" />
                            </Button>
                        ))}
                    </div>
                </footer>
            )}
        </Dialog>
    );
};
