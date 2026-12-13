import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { componentsApi } from '../../api';
import { errorMessage } from '../../api/client/errors';
import { toast } from '@cluaiz/ui/feedback';
import { MarkdownRenderer } from '../../components/ui/MarkdownRenderer';
import { AlertTriangle, Blocks, Check, ChevronRight, Code, Copy, Cpu, ExternalLink, Eye, FileCode, FileText, Folder, Loader2, Trash2, X, Zap } from '../../../packages/sdk/src/icons/animated/named';
import { openToolFile } from '../../api/engine/tools/files';
import { FileIcon, FolderIcon } from 'react-material-icon-theme';
import { CodeEditor } from '../../components/ui/CodeEditor';
import { getFileExtension } from '../workspace/components/WorkspaceFileTree';
import { detectLanguageFromPath } from '../../store/workspace/useProjectStore';
import { BINARY_FILE } from '../../utils/binaryFiles';
import { BinaryFileNotice } from './BinaryFileNotice';
import { Button } from '@cluaiz/ui/button';

export interface ToolComponent {
    id: string;
    name: string;
    category: 'skill' | 'plugin' | 'mcp' | string;
    description: string;
    version?: string;
    enabled: boolean;
    security_mode?: string;
    execution_mode?: 'auto' | 'manual' | string;
    semantic_triggers?: string[];
    tokens?: number;
    icon_svg?: string | null;
}

export interface ComponentFile {
    name: string;
    path: string;
    is_dir: boolean;
}

interface FileTreeNode {
    name: string;
    path: string;
    is_dir: boolean;
    children?: FileTreeNode[];
}

export interface CacheInfo {
    temp_bytes: number;
    all_bytes: number;
}

function formatBytes(bytes?: number | null) {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

interface ParsedSkillMetadata {
    name?: string;
    version?: string;
    description?: string;
    author?: string;
    triggers?: string[];
    allowedTools?: string[];
    [key: string]: any;
}

function parseMarkdownWithFrontmatter(text: string): {
    metadata: ParsedSkillMetadata | null;
    cleanBody: string;
} {
    const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
    if (!match) {
        return { metadata: null, cleanBody: text };
    }

    const rawYaml = match[1];
    const cleanBody = text.slice(match[0].length).trim();

    const metadata: ParsedSkillMetadata = {};
    const lines = rawYaml.split(/\r?\n/);
    let currentListKey = '';

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;

        if (line.startsWith('- ') && currentListKey) {
            const item = line.slice(2).trim().replace(/^["']|["']$/g, '');
            if (!Array.isArray(metadata[currentListKey])) {
                metadata[currentListKey] = [];
            }
            metadata[currentListKey].push(item);
            continue;
        }

        const colonIdx = line.indexOf(':');
        if (colonIdx !== -1) {
            const rawKey = line.slice(0, colonIdx).trim();
            const val = line.slice(colonIdx + 1).trim().replace(/^["']|["']$/g, '');
            const key = rawKey === 'allowed-tools' ? 'allowedTools' : 
                        rawKey === 'semantic' || rawKey === 'triggers' ? 'triggers' : rawKey;
            currentListKey = key;
            if (val) {
                metadata[key] = val;
            } else {
                metadata[key] = [];
            }
        }
    }

    return { metadata, cleanBody };
}

function buildFileHierarchy(files: ComponentFile[]): FileTreeNode[] {
    const rootNodes: FileTreeNode[] = [];
    const nodeMap = new Map<string, FileTreeNode>();

    files.forEach(f => {
        nodeMap.set(f.path, {
            name: f.name,
            path: f.path,
            is_dir: f.is_dir,
            children: f.is_dir ? [] : undefined
        });
    });

    files.forEach(f => {
        const node = nodeMap.get(f.path)!;
        const lastSlash = f.path.lastIndexOf('/');
        if (lastSlash !== -1) {
            const parentPath = f.path.substring(0, lastSlash);
            let parentNode = nodeMap.get(parentPath);
            if (!parentNode) {
                const parentName = parentPath.split('/').pop() || parentPath;
                parentNode = { name: parentName, path: parentPath, is_dir: true, children: [] };
                nodeMap.set(parentPath, parentNode);
                rootNodes.push(parentNode);
            }
            if (parentNode.children && !parentNode.children.some(c => c.path === f.path)) {
                parentNode.children.push(node);
            }
            return;
        }
        if (!rootNodes.some(r => r.path === f.path)) {
            rootNodes.push(node);
        }
    });

    const sortNodes = (nodes: FileTreeNode[]) => {
        nodes.sort((a, b) => {
            if (a.is_dir && !b.is_dir) return -1;
            if (!a.is_dir && b.is_dir) return 1;
            return a.name.localeCompare(b.name);
        });
        nodes.forEach(n => {
            if (n.children) sortNodes(n.children);
        });
    };

    sortNodes(rootNodes);
    return rootNodes;
}

interface ToolInspectorModalProps {
    tool: ToolComponent | null;
    onClose: () => void;
    onDeleteTool?: (tool: ToolComponent) => Promise<void> | void;
    getBaseUrl?: () => string;
    /** Shown in the page (the source tree and reader only) instead of a dialog */
    embedded?: boolean;
    /** Reads the files from elsewhere than the Engine (a published, not installed, package) */
    source?: PackageFiles;
}

/** Where a package's files are listed and read from */
export interface PackageFiles {
    list: (signal: AbortSignal) => Promise<ComponentFile[]>;
    read: (path: string, signal: AbortSignal) => Promise<string>;
}

export function ToolInspectorModal({ tool, onClose, onDeleteTool, embedded = false, source }: ToolInspectorModalProps) {
    const [files, setFiles] = useState<ComponentFile[]>([]);
    const [isLoadingFiles, setIsLoadingFiles] = useState(false);
    const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
    const [selectedFile, setSelectedFile] = useState<ComponentFile | null>(null);
    const [fileContent, setFileContent] = useState<string>('');
    /** The selected file holds bytes, not text: it is named and explained instead of printed */
    const [isBinary, setIsBinary] = useState(false);
    const [isLoadingContent, setIsLoadingContent] = useState(false);
    const [viewMode, setViewMode] = useState<'preview' | 'raw'>('preview');
    const [cacheInfo, setCacheInfo] = useState<CacheInfo>({ temp_bytes: 0, all_bytes: 0 });
    const [hasCopied, setHasCopied] = useState(false);
    const [realIconSvg, setRealIconSvg] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [isClearingCache, setIsClearingCache] = useState(false);
    const cacheScope = useRef(0);
    const fileRead = useRef<AbortController | null>(null);
    const [fileListingMessage, setFileListingMessage] = useState('');

    const toolId = tool?.id;
    const toolCategory = tool?.category;

    useEffect(() => {
        cacheScope.current++;
        fileRead.current?.abort();
        fileRead.current = null;
        setFiles([]);
        setFileListingMessage('');
        setIsLoadingContent(false);
        setCacheInfo({ temp_bytes: 0, all_bytes: 0 });
        setIsClearingCache(false);
        if (!toolId || !toolCategory) {
            setFiles([]);
            setSelectedFile(null);
            setIsBinary(false);
            setFileContent('');
            setRealIconSvg(null);
            return;
        }

        setSelectedFile(null);
        setIsBinary(false);
        setFileContent('');
        setRealIconSvg(tool?.icon_svg || null);
        setIsLoadingFiles(true);
        setShowDeleteConfirm(false);

        let isSubscribed = true;
        const controller = new AbortController();

        (source ? source.list(controller.signal).then(files => ({ status: 'success', files, cache: undefined, truncated: false, skipped: 0 }))
            : componentsApi.getFiles(toolCategory, toolId, controller.signal))
            .then(data => {
                if (!isSubscribed) return;
                if (data?.status === 'success' && Array.isArray(data.files)) {
                    setFiles(data.files);
                    if (data.cache) setCacheInfo(data.cache);
                    if (data.truncated || data.skipped) setFileListingMessage(`Partial listing; ${data.skipped} entries skipped.`);

                    const initialExpanded = new Set<string>();
                    data.files.forEach((f: ComponentFile) => {
                        if (f.is_dir) initialExpanded.add(f.path);
                    });
                    setExpandedFolders(initialExpanded);

                    const rootSkillMd = data.files.find((f: ComponentFile) => !f.is_dir && f.name.toLowerCase() === 'skill.md');
                    const rootReadme = data.files.find((f: ComponentFile) => !f.is_dir && f.name.toLowerCase() === 'readme.md');
                    const firstFile = rootSkillMd || rootReadme || data.files.find((f: ComponentFile) => !f.is_dir);
                    if (firstFile && isSubscribed) {
                        loadFileContent(firstFile);
                    }
                    // Loading an icon must not delay the initial file and override a later user selection.
                    const iconFile = data.files.find(f => !f.is_dir && f.name.toLowerCase() === 'icon.svg');
                    if (iconFile && !tool?.icon_svg) {
                        void readContent(iconFile.path, controller.signal)
                            .then(content => { if (isSubscribed && content) setRealIconSvg(content); })
                            .catch(() => {});
                    }
                }
            })
            .catch(err => {
                if (isSubscribed) setFileListingMessage(`Could not load tool files: ${errorMessage(err)}`);
            })
            .finally(() => {
                if (isSubscribed) setIsLoadingFiles(false);
            });

        return () => {
            isSubscribed = false;
            cacheScope.current++;
            controller.abort();
            fileRead.current?.abort();
            fileRead.current = null;
        };
    }, [toolId, toolCategory, source]);

    const readContent = (path: string, signal: AbortSignal) => source ? source.read(path, signal)
        : componentsApi.getFile(toolCategory!, toolId!, path, signal).then(data => data.content);

    const loadFileContent = async (file: ComponentFile) => {
        if (file.is_dir || !toolId || !toolCategory) return;
        fileRead.current?.abort();
        const controller = new AbortController();
        fileRead.current = controller;
        const scope = cacheScope.current;
        const current = () => scope === cacheScope.current && fileRead.current === controller && !controller.signal.aborted;
        setSelectedFile(file);
        setFileContent('');
        const isPicture = /\.(svg|png|jpe?g|webp|gif)$/i.test(file.name);
        setIsBinary(BINARY_FILE.test(file.name) && !isPicture);
        if (BINARY_FILE.test(file.name) && !isPicture) return;
        setIsLoadingContent(true);

        const isMd = file.name.toLowerCase().endsWith('.md');
        const isAsset = file.name.toLowerCase().endsWith('.svg') || /\.(png|jpe?g|webp|gif)$/i.test(file.name);
        setViewMode(isMd || isAsset ? 'preview' : 'raw');

        try {
            const content = await readContent(file.path, controller.signal);
            if (current()) setFileContent(content);
        } catch (err) {
            // A file the Engine cannot read as text is binary, not broken
            if (current() && /UTF-8/i.test(errorMessage(err))) setIsBinary(true);
            else if (current()) setFileContent(`Error: ${errorMessage(err)}`);
        } finally {
            if (current()) {
                setIsLoadingContent(false);
                fileRead.current = null;
            }
        }
    };

    const toggleFolder = (folderPath: string) => {
        setExpandedFolders(prev => {
            const next = new Set(prev);
            if (next.has(folderPath)) next.delete(folderPath);
            else next.add(folderPath);
            return next;
        });
    };

    const handleCopyContent = () => {
        if (!fileContent) return;
        navigator.clipboard.writeText(fileContent);
        setHasCopied(true);
        setTimeout(() => setHasCopied(false), 2000);
    };

    const handleClearCache = async () => {
        if (!tool || isClearingCache) return;
        const scope = cacheScope.current;
        setIsClearingCache(true);
        await toast.promise(
            async () => {
                await componentsApi.clearCache({
                    component_type: tool.category,
                    component_id: tool.id,
                    all: true,
                });
                const remaining = await componentsApi.getCache(tool.category, tool.id);
                if (scope === cacheScope.current) setCacheInfo(remaining);
            },
            {
                loading: `Clearing cache and refreshing usage for ${tool.name}...`,
                success: `Cache cleared for ${tool.name}`,
                error: (err: any) => `Cache clean failed: ${err?.message || 'Unknown error'}`
            }
        ).catch(() => {}).finally(() => {
            if (scope === cacheScope.current) setIsClearingCache(false);
        });
    };

    const handleConfirmDelete = async () => {
        if (!tool || !onDeleteTool) return;
        setIsDeleting(true);
        try {
            await onDeleteTool(tool);
            onClose();
        } catch {} finally {
            setIsDeleting(false);
            setShowDeleteConfirm(false);
        }
    };

    if (!tool) return null;

    const fileHierarchy = buildFileHierarchy(files);
    const isCurrentFileMarkdown = selectedFile?.name.toLowerCase().endsWith('.md');
    const isCurrentFileSvg = selectedFile?.name.toLowerCase().endsWith('.svg');
    const isCurrentFileImage = selectedFile ? /\.(png|jpe?g|webp|gif)$/i.test(selectedFile.name) : false;
    /** The code editor fills the reader edge to edge; previews keep their padding */
    const showsCode = Boolean(selectedFile) && !isLoadingContent
        && !((isCurrentFileMarkdown || isCurrentFileSvg || isCurrentFileImage) && viewMode === 'preview');

    const renderTreeNode = (node: FileTreeNode, depth = 0): React.ReactNode => {
        const isExpanded = expandedFolders.has(node.path);
        const isSelected = selectedFile?.path === node.path;
        const isSkillMd = !node.is_dir && node.name.toLowerCase() === 'skill.md';

        if (node.is_dir) {
            return (
                <div key={node.path} className="space-y-0.5">
                    <Button variant="bare"
                        type="button"
                        onClick={() => toggleFolder(node.path)}
                        style={{ paddingLeft: `${depth * 14 + 10}px` }}
                        className="w-full flex items-center gap-sm py-1.5 pr-sm rounded-lg text-left text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--text-primary)]/5 transition-all cursor-pointer"
                    >
                        <ChevronRight
                            size={13}
                            className={`shrink-0 text-[var(--text-muted)] transition-transform duration-normal ${isExpanded ? 'rotate-90' : ''}`}
                        />
                        <FolderIcon folderName={node.name} isOpen={isExpanded} size={15} />
                        <span className="truncate">{node.name}</span>
                    </Button>
                    {isExpanded && node.children && (
                        <div className="space-y-0.5">
                            {node.children.map(child => renderTreeNode(child, depth + 1))}
                        </div>
                    )}
                </div>
            );
        }

        return (
            <Button variant="bare"
                key={node.path}
                type="button"
                onClick={() => loadFileContent(node)}
                style={{ paddingLeft: `${depth * 14 + 14}px` }}
                className={`w-full flex items-center gap-sm py-1.5 pr-sm rounded-lg text-left text-sm transition-all cursor-pointer ${
                    isSelected
                        ? 'bg-[var(--accent-color)]/15 text-[var(--accent-color)] font-bold shadow-[var(--shadow-sm)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--text-primary)]/5'
                }`}
            >
                <FileIcon fileName={node.name} fileExtension={getFileExtension(node.name)} languageId={getFileExtension(node.name)} size={15} />
                <span className="truncate">{node.name}</span>
                {isSkillMd && (
                    <span className="ml-auto text-px-8 font-black uppercase tracking-wider px-1.5 py-0.5 rounded-sm bg-[var(--status-success)]/10 text-[var(--status-success)] border border-[var(--status-success)]/20 shrink-0">
                        DOC
                    </span>
                )}
            </Button>
        );
    };

    /* Source tree beside the selected file: inside the dialog, or embedded in a package page */
    const body = (
    <div className="flex-1 flex overflow-hidden">
        {/* Source Tree */}
        <div className="w-72 border-r border-[var(--border-color)] bg-[var(--bg-secondary)]/60 flex flex-col shrink-0">
            <div className="p-md border-b border-[var(--border-color)]/60 flex items-center justify-between">
                <span className="text-2xs font-black text-[var(--text-muted)] uppercase tracking-wider">Source Tree</span>
                <span className="text-2xs text-[var(--text-muted)] font-mono">{files.filter(f => !f.is_dir).length} files</span>
            </div>
            <div className="flex-1 overflow-y-auto p-sm space-y-0.5 custom-scrollbar">
                {fileListingMessage && <p role="status" className="p-sm text-sm text-[var(--text-muted)]">{fileListingMessage}</p>}
                {isLoadingFiles ? (
                    <div className="flex items-center justify-center p-2xl text-[var(--text-muted)] gap-sm text-sm">
                        <Loader2 size={15} className="animate-spin text-[var(--accent-color)]" /> Scanning directory...
                    </div>
                ) : files.length === 0 && !fileListingMessage ? (
                    <div className="flex flex-col items-center justify-center p-2xl text-[var(--text-muted)] gap-sm">
                        <Folder size={24} className="opacity-30" />
                        <span className="text-sm">No files found.</span>
                    </div>
                ) : (
                    fileHierarchy.map(node => renderTreeNode(node))
                )}
            </div>
        </div>

        {/* File Content Preview */}
        <div className="flex-1 flex flex-col overflow-hidden bg-[var(--bg-primary)]">
            <div className="px-xl py-2.5 border-b border-[var(--border-color)]/60 flex items-center justify-between bg-[var(--bg-secondary)]/30 shrink-0">
                <div className="flex items-center gap-sm text-sm text-[var(--text-secondary)] font-mono truncate">
                    <FileCode size={14} className="text-[var(--text-muted)] shrink-0" />
                    <span className="truncate">{selectedFile?.path || 'No file selected'}</span>
                </div>
                {selectedFile && (
                    <div className="flex items-center gap-sm">
                        {(isCurrentFileMarkdown || isCurrentFileSvg || isCurrentFileImage) && (
                            <div className="flex items-center bg-[var(--bg-tertiary)]/70 p-0.5 rounded-lg border border-[var(--border-color)]">
                                <Button variant="bare"
                                    type="button"
                                    onClick={() => setViewMode('preview')}
                                    className={`px-2.5 py-xs rounded-md text-2xs font-bold uppercase transition-all cursor-pointer flex items-center gap-xs ${
                                        viewMode === 'preview'
                                            ? 'bg-[var(--accent-color)] text-[var(--bg-primary)] shadow-[var(--shadow-sm)]'
                                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                    }`}
                                >
                                    <Eye size={12} /> Preview
                                </Button>
                                <Button variant="bare"
                                    type="button"
                                    onClick={() => setViewMode('raw')}
                                    className={`px-2.5 py-xs rounded-md text-2xs font-bold uppercase transition-all cursor-pointer flex items-center gap-xs ${
                                        viewMode === 'raw'
                                            ? 'bg-[var(--accent-color)] text-[var(--bg-primary)] shadow-[var(--shadow-sm)]'
                                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                    }`}
                                >
                                    <Code size={12} /> Source
                                </Button>
                            </div>
                        )}
                        {toolId && toolCategory && !source && <Button variant="bare"
                            type="button"
                            title="Open this file in the editor of the Engine's computer"
                            onClick={() => openToolFile(toolCategory, toolId, selectedFile.path).catch(reason => toast.error(errorMessage(reason)))}
                            className="flex items-center gap-1.5 px-md py-xs bg-[var(--bg-tertiary)] hover:bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-lg text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all cursor-pointer"
                        >
                            <ExternalLink size={12} /> Open
                        </Button>}
                        {!isBinary && <Button variant="bare"
                            type="button"
                            onClick={handleCopyContent}
                            className="flex items-center gap-1.5 px-md py-xs bg-[var(--bg-tertiary)] hover:bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-lg text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all cursor-pointer"
                        >
                            {hasCopied ? <Check size={12} className="text-[var(--status-success)]" /> : <Copy size={12} />}
                            {hasCopied ? 'Copied' : 'Copy'}
                        </Button>}
                    </div>
                )}
            </div>

            <div className={`flex-1 custom-scrollbar ${showsCode ? 'overflow-hidden' : 'overflow-y-auto p-xl'}`}>
                {isLoadingContent ? (
                    <div className="flex items-center justify-center h-full text-[var(--text-muted)] gap-sm text-sm">
                        <Loader2 size={16} className="animate-spin text-[var(--accent-color)]" /> Loading content...
                    </div>
                ) : selectedFile && isBinary ? <BinaryFileNotice name={selectedFile.name} /> : selectedFile ? (
                    isCurrentFileMarkdown && viewMode === 'preview' ? (
                        <div className="space-y-xl">
                            {(() => {
                                const { metadata, cleanBody } = parseMarkdownWithFrontmatter(fileContent);
                                return (
                                    <>
                                        {metadata && (
                                            <div className="p-lg rounded-lg bg-[var(--bg-secondary)]/60 border border-[var(--border-color)] space-y-md select-text shadow-[var(--shadow-sm)]">
                                                <div className="flex items-center justify-between gap-sm border-b border-[var(--border-color)]/60 pb-2.5">
                                                    <div className="flex items-center gap-sm">
                                                        <span className="text-sm font-bold text-[var(--text-primary)]">
                                                            {metadata.name || tool.name}
                                                        </span>
                                                        {metadata.version && (
                                                            <span className="text-2xs font-mono text-[var(--accent-color)] bg-[var(--accent-color)]/10 px-sm py-0.5 rounded-sm border border-[var(--accent-color)]/20 font-bold">
                                                                v{metadata.version}
                                                            </span>
                                                        )}
                                                    </div>
                                                    {metadata.author && (
                                                        <span className="text-2xs text-[var(--text-muted)] font-mono">
                                                            author: {metadata.author}
                                                        </span>
                                                    )}
                                                </div>

                                                {metadata.description && (
                                                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                                                        {metadata.description}
                                                    </p>
                                                )}

                                                {metadata.triggers && Array.isArray(metadata.triggers) && metadata.triggers.length > 0 && (
                                                    <div className="space-y-1.5 pt-xs">
                                                        <span className="text-2xs font-bold text-[var(--text-muted)] uppercase tracking-wider">
                                                            Semantic Triggers ({metadata.triggers.length})
                                                        </span>
                                                        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto custom-scrollbar">
                                                            {metadata.triggers.map((t: string, idx: number) => (
                                                                <span 
                                                                    key={idx} 
                                                                    className="text-2xs font-mono px-sm py-0.5 rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)] border border-[var(--border-color)]/60"
                                                                >
                                                                    {t}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                {metadata.allowedTools && Array.isArray(metadata.allowedTools) && metadata.allowedTools.length > 0 && (
                                                    <div className="space-y-1.5 pt-xs border-t border-[var(--border-color)]/40">
                                                        <span className="text-2xs font-bold text-[var(--text-muted)] uppercase tracking-wider">
                                                            Allowed Capabilities
                                                        </span>
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {metadata.allowedTools.map((t: string, idx: number) => (
                                                                <span 
                                                                    key={idx} 
                                                                    className="text-2xs font-mono px-sm py-0.5 rounded-md bg-[var(--status-success)]/10 text-[var(--status-success)] border border-[var(--status-success)]/20 font-semibold"
                                                                >
                                                                    ✓ {t}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        <MarkdownRenderer content={cleanBody} />
                                    </>
                                );
                            })()}
                        </div>
                    ) : isCurrentFileSvg && viewMode === 'preview' ? (
                        <div className="flex flex-col items-center justify-center min-h-[360px] p-2xl bg-[var(--bg-secondary)]/30 rounded-xl border border-[var(--border-color)] text-center">
                            <img 
                                src={`data:image/svg+xml;utf8,${encodeURIComponent(fileContent)}`}
                                alt={selectedFile.name}
                                className="w-40 h-40 object-contain filter drop-shadow-lg p-sm"
                            />
                            <div className="mt-lg flex items-center gap-sm">
                                <span className="text-sm font-mono font-bold text-[var(--text-primary)]">{selectedFile.name}</span>
                                <span className="text-2xs font-mono text-[var(--text-muted)]">({formatBytes(new Blob([fileContent]).size)})</span>
                            </div>
                            <span className="text-2xs font-mono text-[var(--text-muted)] mt-xs">{selectedFile.path}</span>
                        </div>
                    ) : isCurrentFileImage && viewMode === 'preview' ? (
                        <div className="flex flex-col items-center justify-center min-h-[360px] p-2xl bg-[var(--bg-secondary)]/30 rounded-xl border border-[var(--border-color)] text-center">
                            <img 
                                src={fileContent.startsWith('data:') ? fileContent : `data:image/png;base64,${fileContent}`} 
                                alt={selectedFile.name} 
                                className="max-h-64 object-contain rounded-lg shadow-[var(--shadow-md)]" 
                            />
                            <span className="text-xs font-mono text-[var(--text-muted)] mt-lg">{selectedFile.path}</span>
                        </div>
                    ) : (
                        <CodeEditor value={fileContent} readOnly language={detectLanguageFromPath(selectedFile.name)}
                            fileName={selectedFile.name} filePath={selectedFile.path} height="100%" minHeight={0}
                            className="h-full border-0 rounded-none shadow-none" showToolbar={false} />
                    )
                ) : (
                    <div className="flex flex-col items-center justify-center h-full text-[var(--text-muted)] gap-sm">
                        <FileText size={32} className="opacity-40" />
                        <span className="text-sm">Select a file from the directory tree to inspect.</span>
                    </div>
                )}
            </div>
        </div>
    </div>
    );

    if (embedded) return <div className="h-[70vh] min-h-[420px] flex flex-col overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)]">{body}</div>;

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-dropdown flex items-center justify-center p-xl overflow-hidden">
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={onClose}
                    className="absolute inset-0 bg-black/80 backdrop-blur-sm"
                />

                <motion.div
                    initial={{ scale: 0.95, opacity: 0, y: 15 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.95, opacity: 0, y: 15 }}
                    transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                    className="relative bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl w-full max-w-5xl h-[82vh] flex flex-col overflow-hidden z-sticky shadow-[var(--shadow-overlay)]"
                >
                    {/* Header */}
                    <div className="px-xl py-lg border-b border-[var(--border-color)] flex items-center justify-between bg-[var(--bg-tertiary)]/40 shrink-0">
                        <div className="flex items-center gap-md">
                            <div className="w-10 h-10 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-color)] flex items-center justify-center font-bold text-[var(--accent-color)] shrink-0 overflow-hidden p-1.5 shadow-[var(--shadow-sm)]">
                                {(realIconSvg || tool.icon_svg) ? (
                                    <img 
                                        src={`data:image/svg+xml;utf8,${encodeURIComponent((realIconSvg || tool.icon_svg)!)}`}
                                        alt={tool.name}
                                        className="w-full h-full object-contain"
                                    />
                                ) : tool.category === 'skill' ? (
                                    <Zap size={20} />
                                ) : tool.category === 'plugin' ? (
                                    <Blocks size={20} />
                                ) : (
                                    <Cpu size={20} />
                                )}
                            </div>
                            <div>
                                <div className="flex items-center gap-sm">
                                    <h3 className="text-base font-bold text-[var(--text-primary)]">{tool.name}</h3>
                                    <span className="text-px-9 font-black uppercase tracking-wider px-sm py-0.5 rounded-sm bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--accent-color)]">
                                        {tool.category}
                                    </span>
                                    <span className="text-px-9 font-mono text-[var(--text-muted)] bg-[var(--bg-tertiary)] px-1.5 py-0.5 rounded-sm border border-[var(--border-color)]/50">
                                        v{tool.version || '1.0.0'}
                                    </span>
                                </div>
                                <p className="text-xs text-[var(--text-muted)] line-clamp-1">{tool.description}</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                            {cacheInfo.all_bytes > 0 && (
                                <Button variant="bare"
                                    type="button"
                                    disabled={isClearingCache}
                                    onClick={handleClearCache}
                                    className="flex items-center gap-1.5 px-md py-1.5 rounded-lg bg-[var(--status-warning)]/10 hover:bg-[var(--status-warning)]/20 text-[var(--status-warning)] border border-[var(--status-warning)]/20 text-sm font-semibold transition-all cursor-pointer"
                                >
                                    <Trash2 size={13} /> Clear Cache ({formatBytes(cacheInfo.all_bytes)})
                                </Button>
                            )}

                            {onDeleteTool && (
                                <Button variant="bare"
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => setShowDeleteConfirm(true)}
                                    className="flex items-center gap-1.5 px-md py-1.5 rounded-lg bg-[var(--status-error)]/10 hover:bg-[var(--status-error)]/20 text-[var(--status-error)] border border-[var(--status-error)]/20 text-sm font-semibold transition-all cursor-pointer disabled:opacity-disabled"
                                    title={`Uninstall ${tool.name}`}
                                >
                                    {isDeleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                                    Uninstall
                                </Button>
                            )}

                            <Button variant="bare"
                                type="button"
                                onClick={onClose}
                                className="p-sm rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-all cursor-pointer"
                            >
                                <X size={18} />
                            </Button>
                        </div>
                    </div>

                    {/* Delete Confirmation Banner */}
                    <AnimatePresence>
                        {showDeleteConfirm && (
                            <motion.div 
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="bg-rose-950/40 border-b border-[var(--status-error)]/30 px-xl py-md flex items-center justify-between gap-lg overflow-hidden shrink-0"
                            >
                                <div className="flex items-center gap-2.5 text-sm text-rose-200">
                                    <AlertTriangle size={16} className="text-[var(--status-error)] shrink-0" />
                                    <span>
                                        Are you sure you want to uninstall <strong>{tool.name}</strong>? This will remove its files from the system.
                                    </span>
                                </div>
                                <div className="flex items-center gap-sm shrink-0">
                                    <Button variant="bare"
                                        type="button"
                                        onClick={() => setShowDeleteConfirm(false)}
                                        className="px-md py-xs rounded-lg text-sm font-semibold bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-[var(--text-secondary)] border border-[var(--border-color)] transition-all cursor-pointer"
                                    >
                                        Cancel
                                    </Button>
                                    <Button variant="bare"
                                        type="button"
                                        disabled={isDeleting}
                                        onClick={handleConfirmDelete}
                                        className="px-md py-xs rounded-lg text-sm font-bold bg-[var(--status-error)] hover:bg-rose-700 text-white transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-disabled shadow-[var(--shadow-sm)]"
                                    >
                                        {isDeleting && <Loader2 size={12} className="animate-spin" />}
                                        Confirm Uninstall
                                    </Button>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Body */}
                    {body}
                </motion.div>
            </div>
        </AnimatePresence>
    );
}
