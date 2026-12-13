import React, { useState } from 'react';
import { FileIcon, FolderIcon } from 'react-material-icon-theme';
import { fsApi } from '../../../api/engine/fs';
import type { DiskItemDto } from '../../../api/engine/fs/fs.types';
import { isMarkdownFile, isMediaOrBinaryFile, isPdfFile } from '../../../utils/mediaResolver';
import { base64ToBlob, sniffMimeType } from '../../../utils/mimeSniffer';
import { getFileExtension } from '../../../utils/filePath';
import { LibraryAsset } from '../types';
import { CodeEditor } from '../../../components/ui/CodeEditor/CodeEditor';
import { FilePreviewDispatcher, isPreviewableFile } from '../../../components/preview/FilePreviewDispatcher';
import { detectLanguageFromPath } from '../../../store/workspace/useProjectStore';
import { Tooltip } from '@cluaiz/ui/feedback';
import { toast } from '@cluaiz/ui/feedback';
import { Button } from '@cluaiz/ui/button';
import { CODE_WORKSPACE_ENABLED } from '../../../store/workspace/useProjectStore';
import { X, ExternalLink, Download, Copy, Check, MessageSquare, ArrowUpRight, Maximize2, Minimize2 } from '../../../../packages/sdk/src/icons/animated/named';

interface AssetPreviewModalProps {
    asset: LibraryAsset | null;
    onClose: () => void;
    onOpenInWorkspace: (asset: LibraryAsset) => void;
    onJumpToChat: (sessionId: string) => void;
}

function formatBytes(bytes?: number | null): string {
    if (!bytes || bytes <= 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

function formatDate(timestamp: number): string {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export const AssetPreviewModal: React.FC<AssetPreviewModalProps> = ({
    asset,
    onClose,
    onOpenInWorkspace,
    onJumpToChat
}) => {
    const [copied, setCopied] = useState(false);
    const [expanded, setExpanded] = useState(false);
    React.useEffect(() => setExpanded(false), [asset]);
    const [referenceResult, setReferenceResult] = useState<{
        source: LibraryAsset;
        entries?: DiskItemDto[];
        content?: string;
        url?: string;
        error?: string;
    }>();
    React.useEffect(() => {
        if (!asset) return;
        if (!asset.reference) {
            const data = asset.previewUrl ?? asset.content;
            if (isPdfFile(asset.name) && data?.startsWith('data:')) {
                try {
                    const url = URL.createObjectURL(base64ToBlob(data, 'application/pdf'));
                    setReferenceResult({ source: asset, url });
                    return () => URL.revokeObjectURL(url);
                } catch { /* The normal preview reports unreadable PDF content. */ }
            }
            return;
        }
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

    const handleCopy = () => {
        if (!resolvedContent) return;
        navigator.clipboard.writeText(resolvedContent);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        toast.success('Code copied to clipboard');
    };

    const handleDownload = () => {
        if (resolvedContent) {
            const blob = new Blob([resolvedContent], { type: asset.type || 'text/plain;charset=utf-8' });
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
        <div
            className={`fixed left-0 top-0 z-dropdown flex h-[calc(100dvh/var(--app-zoom,1))] w-[calc(100dvw/var(--app-zoom,1))] items-center justify-center bg-black/75 backdrop-blur-sm animate-in fade-in duration-fast ${expanded ? '' : 'p-lg sm:p-xl'}`}
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={`Preview ${asset.name}`}
                className={`w-full flex flex-col bg-[var(--bg-secondary)] shadow-[var(--shadow-overlay)] overflow-hidden animate-in zoom-in-95 duration-fast select-text ${expanded
                    ? 'h-full'
                    : 'max-w-5xl h-[calc(85dvh/var(--app-zoom,1))] max-h-[900px] rounded-xl border border-[var(--border-color)]'}`}
                onClick={(e) => e.stopPropagation()}
                style={{ fontFamily: 'var(--font-family)' }}
            >
                {/* Modal Header */}
                <header className="h-14 px-5 border-b border-[var(--border-color)]/70 flex items-center justify-between flex-shrink-0 bg-[var(--bg-tertiary)]/50">
                    <div className="flex items-center gap-md min-w-0">
                        <div className="shrink-0 flex items-center justify-center w-8 h-8 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-color)]">
                            {isFolder ? <FolderIcon folderName={asset.name} size={20} /> : <FileIcon
                                fileName={asset.name}
                                fileExtension={asset.extension || 'file'}
                                size={20}
                            />}
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-base font-bold text-[var(--text-primary)] truncate" title={asset.name}>
                                {asset.name}
                            </h2>
                            <div className="flex items-center gap-sm text-px-10.5 font-mono text-[var(--text-muted)]">
                                {!asset.reference && <>
                                    <span>{formatBytes(asset.size)}</span>
                                    <span>•</span>
                                    <span>{formatDate(asset.latestTimestamp)}</span>
                                </>}
                                <span className="uppercase text-px-9 px-1.5 py-0.2 rounded-sm bg-[var(--bg-primary)] border border-[var(--border-color)]">
                                    {isFolder ? 'Folder' : asset.extension || asset.category}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Header Action Buttons */}
                    <div className="flex items-center gap-sm shrink-0">
                        {resolvedContent && (
                            <Tooltip title="Copy Code" position="bottom">
                                <Button variant="bare"
                                    type="button"
                                    onClick={handleCopy}
                                    className="p-1.5 rounded-lg border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
                                >
                                    {copied ? <Check className="w-4 h-4 text-[var(--status-success)]" /> : <Copy className="w-4 h-4" />}
                                </Button>
                            </Tooltip>
                        )}

                        {CODE_WORKSPACE_ENABLED && !asset.reference && (
                        <Tooltip title="Open in Workspace Editor" position="bottom">
                            <Button variant="bare"
                                type="button"
                                onClick={() => {
                                    onOpenInWorkspace({
                                        ...asset,
                                        content: resolvedContent
                                    });
                                    onClose();
                                }}
                                className="flex items-center gap-1.5 px-md py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-sm text-[var(--text-primary)] font-medium transition-colors cursor-pointer shadow-xs"
                            >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Workspace</span>
                            </Button>
                        </Tooltip>
                        )}

                        {/* No download button: the file is already on this computer (owner, 2026-11-27) */}

                        <Tooltip title={expanded ? 'Restore preview size' : 'Expand preview'} position="bottom">
                            <Button variant="bare"
                                type="button"
                                aria-label={expanded ? 'Restore preview size' : 'Expand preview'}
                                onClick={() => setExpanded(isExpanded => !isExpanded)}
                                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
                            >
                                {expanded ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
                            </Button>
                        </Tooltip>
                        <Button variant="bare"
                            type="button"
                            aria-label="Close preview"
                            onClick={onClose}
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer ml-xs"
                        >
                            <X className="w-4 h-4" />
                        </Button>
                    </div>
                </header>

                {/* Modal Body: 100% Reused Existing Components (FilePreviewDispatcher or CodeEditor) */}
                <div className="flex-1 w-full h-full min-h-0 overflow-hidden bg-[var(--bg-primary)] flex flex-col relative">
                    {asset.reference && !reference ? (
                        <p role="status" className="p-5 text-base text-[var(--text-muted)]">Loading preview…</p>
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
                    ) : isPreviewableFile(asset.name) ? (
                        <FilePreviewDispatcher
                            filePath={asset.name}
                            fileName={asset.name}
                            content={isMarkdownFile(asset.name) ? resolvedContent : (previewUrl || resolvedContent)}
                            hideHeader
                            allowCode={Boolean(asset.staged)}
                        />
                    ) : (
                        <CodeEditor
                            value={resolvedContent}
                            language={language}
                            filePath={asset.name}
                            fileName={asset.name}
                            readOnly={true}
                            height="100%"
                            className="h-full border-0 rounded-none shadow-none"
                            showToolbar={false}
                            showMinimap={true}
                            showLineNumbers={true}
                        />
                    )}
                </div>

                {/* Modal Footer: Referenced Chats */}
                <footer className="px-5 py-md border-t border-[var(--border-color)]/70 bg-[var(--bg-tertiary)]/50 flex flex-wrap items-center justify-between gap-md text-sm select-none shrink-0">
                    <div className="flex items-center gap-sm text-[var(--text-muted)] text-xs">
                        {Array.isArray(asset.usages) && asset.usages.length > 0 ? (
                            <>
                                <span>Referenced in:</span>
                                <div className="flex flex-wrap items-center gap-1.5">
                                    {asset.usages.map((u, uIdx) => (
                                        <Button variant="bare"
                                            key={`${u.sessionId}_${uIdx}`}
                                            type="button"
                                            onClick={() => {
                                                onJumpToChat(u.sessionId);
                                                onClose();
                                            }}
                                            className="flex items-center gap-xs px-2.5 py-xs rounded-lg bg-[var(--bg-secondary)] hover:bg-[var(--accent-color)]/15 border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--accent-color)] text-xs font-medium transition-colors cursor-pointer"
                                            title={`Jump to chat: ${u.sessionTitle}`}
                                        >
                                            <MessageSquare className="w-3 h-3 text-[var(--accent-color)]" />
                                            <span className="truncate max-w-[140px]">{u.sessionTitle}</span>
                                            <ArrowUpRight className="w-3 h-3 opacity-50" />
                                        </Button>
                                    ))}
                                </div>
                            </>
                        ) : (
                            <span className="text-[var(--text-muted)] opacity-70">Direct attachment / No linked chats</span>
                        )}
                    </div>

                    <span className="text-2xs text-[var(--text-muted)] font-mono">
                        Press ESC or click outside to close
                    </span>
                </footer>
            </div>
        </div>
    );
};
