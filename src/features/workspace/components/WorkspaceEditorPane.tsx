import { RecentWorkspaces } from './RecentWorkspaces';
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Maximize2, Minimize2, X, FolderGit2, ChevronDown, FileCode, FilePlus, FolderPlus, FileUp, FolderUp, Terminal, LogOut, LayoutGrid, Pin, Loader2, ArrowLeftRight, Lucide } from '@cluaiz/ui/icon';
import { useProjectStore, pickFolderFromOS, syncFileToDisk } from '../../../store/workspace/useProjectStore';
import { InbuiltBrowserSurface, useBrowserStore } from '../../browser';
import { WorkspaceFileTree, getFileExtension } from './WorkspaceFileTree';
import { WorkspaceTerminal } from './WorkspaceTerminal';
import { EditorContextMenu } from './EditorContextMenu';
import { EditorTabContextMenu } from './EditorTabContextMenu';
import { EditorSettingsTab } from './EditorSettingsTab';
import { useEditorSettingsStore, buildMonacoOptions } from '../../../store/workspace/useEditorSettingsStore';
import { Settings2 } from '@cluaiz/ui/icon/lucide';
import { CodeEditor } from '@cluaiz/ui/code';
import { ResizableDivider } from '@cluaiz/ui/layout';
import { useLayoutStore } from '../../../store/ui/useLayoutStore';
import { Tooltip } from '@cluaiz/ui/feedback';
import { Tabs } from '@cluaiz/ui/navigation';
import { FileIcon } from 'react-material-icon-theme';
import { FilePreviewDispatcher, isPreviewableFile } from '../../../components/preview/FilePreviewDispatcher';
import { EditorLoadingSkeleton } from '../../../components/preview/EditorLoadingSkeleton';
import { resolveDiskPath } from '../../../utils/mediaResolver';
import { CluaizLogo } from '../../../components/ui/CluaizLogo';
import { SidebarToggleIcon } from '../../../components/layout/SidebarToggleIcon';

export const WorkspaceEditorPane: React.FC = () => {
    const {
        projects,
        activeProjectId,
        setActiveFile,
        closeFile,
        updateFileContent,
        createFile,
        createFolder,
        deleteFile,
        renameFile,
        copyFile,
        closeWorkspace,
        getActiveProject,
        getActiveFile,
        syncFromDisk,
        openFolder,
        recentWorkspaces,
        loadRecentWorkspaces,
        openEngineProject,
        isSyncing,
        isLoadingFile,
        setActiveProject,
        createOrUpdateProject,
        openWorkspace
    } = useProjectStore();

    const { splitPaneWidth, setSplitPaneWidth, splitReversed, toggleSplitReversed, workspaceSidebarOpen, setWorkspaceSidebarOpen, workspaceMaximized, setWorkspaceMaximized } = useLayoutStore();
    const isMaximized = workspaceMaximized;
    const isSidebarOpen = workspaceSidebarOpen;
    const setIsSidebarOpen = (valOrFn: boolean | ((prev: boolean) => boolean)) => {
        if (typeof valOrFn === 'function') {
            setWorkspaceSidebarOpen(valOrFn(workspaceSidebarOpen));
        } else {
            setWorkspaceSidebarOpen(valOrFn);
        }
    };
    const [sidebarWidth, setSidebarWidth] = useState(230);
    const [isOpeningFolder, setIsOpeningFolder] = useState(false);
    const [openingWorkspacePath, setOpeningWorkspacePath] = useState<string | null>(null);
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number; editor: any } | null>(null);
    const [fileMenuOpen, setFileMenuOpen] = useState(false);
    const [settingsTabOpen, setSettingsTabOpen] = useState(false);
    const [settingsTabActive, setSettingsTabActive] = useState(false);
    const editorSettings = useEditorSettingsStore();
    const [isTerminalOpen, setIsTerminalOpen] = useState(false);
    const [terminalTarget, setTerminalTarget] = useState<{ path: string; type: 'folder' | 'file' | 'root'; token: number }>({
        path: '',
        type: 'root',
        token: 0
    });
    const [tabContextMenu, setTabContextMenu] = useState<{
        x: number;
        y: number;
        filePath: string;
        fileName: string;
    } | null>(null);
    const [pinnedFilePaths, setPinnedFilePaths] = useState<string[]>([]);

    const editorInstanceRef = useRef<any>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const isResizingRef = useRef(false);

    const activeProject = getActiveProject();
    const activeFile = getActiveFile();
    const { tabs: browserTabs, activeTabId: activeBrowserTabId, setActiveTab: setActiveBrowserTab, closeTab: closeBrowserTab } = useBrowserStore();
    const activeBrowserTab = browserTabs.find((t) => t.id === activeBrowserTabId) ?? null;
    useEffect(() => {
        if (!activeProject) void loadRecentWorkspaces().catch((error) => console.warn('Could not load recent projects:', error));
    }, [activeProject, loadRecentWorkspaces]);

    const cleanRecentWorkspaces = (recentWorkspaces || [])
        .filter(rw => !rw.path.startsWith('#<') && !rw.name.includes('CLIXML') && !rw.path.includes('CLIXML'))
        .slice(0, 5);

    // Auto-sync files from physical disk on mount / active project change / window focus
    React.useEffect(() => {
        if (activeProjectId) {
            syncFromDisk(activeProjectId);
        }

        const handleFocus = () => {
            if (activeProjectId) {
                syncFromDisk(activeProjectId);
            }
        };

        window.addEventListener('focus', handleFocus);
        return () => window.removeEventListener('focus', handleFocus);
    }, [activeProjectId, syncFromDisk]);

    // Intercept browser shortcuts to prevent conflicts when workspace is active
    React.useEffect(() => {
        if (!activeProject) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement;
            const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
            const ctrlOrMeta = e.ctrlKey || e.metaKey;
            if (!ctrlOrMeta) return;

            const key = e.key.toLowerCase();

            // Ctrl + W: Close active tab in IDE
            if (key === 'w' && !e.shiftKey) {
                e.preventDefault();
                e.stopPropagation();
                if (activeProject.activeFilePath) closeFile(activeProject.activeFilePath);
                return;
            }

            // Ctrl + S: Save file directly to physical disk
            if (key === 's' && !e.shiftKey) {
                e.preventDefault();
                e.stopPropagation();
                if (activeFile && activeProject.rootPath) {
                    syncFileToDisk(activeProject.rootPath, activeFile.path, activeFile.content);
                }
                return;
            }

            // Ctrl + P: Prevent browser print dialog
            if (key === 'p' && !e.shiftKey) {
                e.preventDefault();
                e.stopPropagation();
                return;
            }

            // Ctrl + O: Open folder dialog
            if (key === 'o' && !e.shiftKey) {
                e.preventDefault();
                e.stopPropagation();
                handleOpenFolder();
                return;
            }

            // Ctrl + B: Toggle Explorer sidebar
            if (key === 'b' && !e.shiftKey && !isInput) {
                e.preventDefault();
                e.stopPropagation();
                setIsSidebarOpen(prev => !prev);
                return;
            }

            // Ctrl + ` (backtick): Toggle Integrated Terminal
            if ((e.key === '`' || e.key === '~') && !isInput) {
                e.preventDefault();
                e.stopPropagation();
                setIsTerminalOpen(prev => !prev);
                return;
            }
        };

        window.addEventListener('keydown', handleKeyDown, true);
        return () => window.removeEventListener('keydown', handleKeyDown, true);
    }, [activeProject, activeFile, closeFile]);

    const sortedOpenFilePaths = React.useMemo(() => {
        if (!activeProject) return [];
        const pinned = activeProject.openFilePaths.filter(p => pinnedFilePaths.includes(p));
        const unpinned = activeProject.openFilePaths.filter(p => !pinnedFilePaths.includes(p));
        return [...pinned, ...unpinned];
    }, [activeProject?.openFilePaths, pinnedFilePaths]);

    const handleCloseOthers = (keepPath: string) => {
        if (!activeProject) return;
        const toClose = activeProject.openFilePaths.filter(p => p !== keepPath && !pinnedFilePaths.includes(p));
        toClose.forEach(p => closeFile(p));
    };

    const handleCloseAll = () => {
        if (!activeProject) return;
        const toClose = activeProject.openFilePaths.filter(p => !pinnedFilePaths.includes(p));
        toClose.forEach(p => closeFile(p));
    };

    const handleTogglePin = (targetPath: string) => {
        setPinnedFilePaths(prev => 
            prev.includes(targetPath) ? prev.filter(p => p !== targetPath) : [...prev, targetPath]
        );
    };

    const handleCopyTabPath = (targetPath: string) => {
        const fullDisk = resolveDiskPath(activeProject?.rootPath || '', targetPath);
        navigator.clipboard.writeText(fullDisk || targetPath);
    };

    const handleCopyTabRelativePath = (targetPath: string) => {
        navigator.clipboard.writeText(targetPath);
    };

    const handleMouseDownResize = (e: React.MouseEvent) => {
        e.preventDefault();
        isResizingRef.current = true;
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';

        const onMouseMove = (moveEvent: MouseEvent) => {
            if (!isResizingRef.current || !containerRef.current) return;
            const containerRect = containerRef.current.getBoundingClientRect();
            const newWidth = Math.max(160, Math.min(500, moveEvent.clientX - containerRect.left));
            setSidebarWidth(newWidth);
        };

        const onMouseUp = () => {
            isResizingRef.current = false;
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('mouseup', onMouseUp);
        };

        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);
    };

    const toggleMaximize = () => {
        if (isMaximized) {
            setWorkspaceMaximized(false);
            if (splitPaneWidth <= 0) setSplitPaneWidth(50);
        } else {
            setWorkspaceMaximized(true);
        }
    };

    const handleClose = () => {
        closeWorkspace();
        setWorkspaceMaximized(false);
        setSplitPaneWidth(100);
        useBrowserStore.getState().dismissStandalone();
        useBrowserStore.getState().setActiveTab(null);
    };

    const renderHeaderActions = () => (
        <div className="flex items-center gap-xs flex-shrink-0">
            <Tooltip title={isMaximized ? "Restore split" : "Maximize editor"}>
                <button
                    type="button"
                    onClick={toggleMaximize}
                    aria-label={isMaximized ? "Restore split" : "Maximize editor"}
                    className="ui-icon-btn"
                >
                    {isMaximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
            </Tooltip>
            <Tooltip title="Close workspace">
                <button
                    type="button"
                    onClick={handleClose}
                    aria-label="Close workspace"
                    className="ui-icon-btn hover:text-[var(--status-error)]"
                >
                    <X className="w-3.5 h-3.5" />
                </button>
            </Tooltip>
        </div>
    );

    const handleOpenFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            const content = (event.target?.result as string) || '';
            createFile(file.name, content);
        };
        reader.readAsText(file);
        e.target.value = '';
    };

    const handleOpenFolder = async () => {
        if (isOpeningFolder || openingWorkspacePath) return;
        setIsOpeningFolder(true);
        try {
            const path = await pickFolderFromOS();
            if (path && path.trim() && !path.startsWith('#<') && !path.includes('CLIXML')) {
                await openFolder(path.trim());
            }
        } catch (err) {
            console.error('Failed to open folder:', err);
        } finally {
            setIsOpeningFolder(false);
        }
    };

    const handleOpenRecentWorkspace = async (id: string, path: string) => {
        if (openingWorkspacePath || isOpeningFolder) return;
        setOpeningWorkspacePath(path);
        try {
            await openEngineProject(id);
        } catch (err) {
            console.error('Failed to open recent workspace:', err);
        } finally {
            setOpeningWorkspacePath(null);
        }
    };



    const handleTriggerFind = () => {
        if (editorInstanceRef.current) {
            editorInstanceRef.current.focus();
            editorInstanceRef.current.getAction('actions.find')?.run();
        }
    };

    const pendingNavRef = useRef<{ path: string; startLine: number; endLine?: number } | null>(null);

    const applyLineHighlight = useCallback((startLine: number, endLine?: number) => {
        if (!editorInstanceRef.current) return;
        const editor = editorInstanceRef.current;
        const end = endLine || startLine;
        try {
            editor.revealLineInCenter(startLine);
            const model = editor.getModel();
            const maxCol = model ? model.getLineMaxColumn(end) : 1;
            editor.setSelection({
                startLineNumber: startLine,
                startColumn: 1,
                endLineNumber: end,
                endColumn: maxCol
            });
            editor.focus();
        } catch (e) {
            console.error('Failed to apply line highlight:', e);
        }
    }, []);

    // When activeFile changes, apply pending line navigation
    useEffect(() => {
        if (activeFile && pendingNavRef.current && (activeFile.path === pendingNavRef.current.path || pendingNavRef.current.path.endsWith(activeFile.path))) {
            const { startLine, endLine } = pendingNavRef.current;
            pendingNavRef.current = null;
            const timer = setTimeout(() => {
                applyLineHighlight(startLine, endLine);
            }, 120);
            return () => clearTimeout(timer);
        }
    }, [activeFile?.path, applyLineHighlight]);

    // Global listener for workspace-navigate-file event
    useEffect(() => {
        const handleNavigate = (e: any) => {
            const detail = e.detail;
            if (!detail || !detail.path) return;
            const startLine = detail.startLine;
            const endLine = detail.endLine || startLine;

            if (startLine) {
                pendingNavRef.current = { path: detail.path, startLine, endLine };
            }

            if (activeFile && (activeFile.path === detail.path || detail.path.endsWith(activeFile.path)) && startLine) {
                applyLineHighlight(startLine, endLine);
                pendingNavRef.current = null;
            }
        };

        document.addEventListener('workspace-navigate-file', handleNavigate);
        return () => document.removeEventListener('workspace-navigate-file', handleNavigate);
    }, [activeFile?.path, applyLineHighlight]);

    const handleSelectFile = (path: string, lineNumber?: number) => {
        setActiveBrowserTab(null);
        setActiveFile(path);
        if (lineNumber) {
            pendingNavRef.current = { path, startLine: lineNumber, endLine: lineNumber };
            setTimeout(() => {
                applyLineHighlight(lineNumber, lineNumber);
            }, 80);
        }
    };

    const handleOpenTerminal = (targetPath: string = '', targetType: 'folder' | 'file' | 'root' = 'folder') => {
        setTerminalTarget({ path: targetPath, type: targetType, token: Date.now() });
        setIsTerminalOpen(true);
    };

    if (!activeProject) {
        return (
            <div className="h-full w-full flex flex-col bg-[var(--bg-primary)] overflow-hidden font-mono select-none relative">
                {/* Hidden Native File Pickers */}
                <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    onChange={handleOpenFile}
                />

                {/* Top Workspace Header Bar (Theme Matched) */}
                <div className="h-10 border-b border-[var(--border-color)]/70 bg-[var(--bg-secondary)] flex items-center justify-between px-md flex-shrink-0">
                    <div className="flex items-center gap-sm">
                        <CluaizLogo size={16} alt="Workspace Logo" />
                        <span className="text-sm font-semibold text-[var(--text-primary)]">Workspace</span>
                    </div>
                    {renderHeaderActions()}
                </div>

                {/* Empty Workspace Hero Area */}
                <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col p-xl text-[var(--text-secondary)] font-sans">
                    <div className="max-w-sm w-full mx-auto my-auto flex flex-col items-center text-center py-xl">
                        {/* Centered Cluaiz Logo */}
                        <CluaizLogo
                            size={56}
                            glow
                            interactive
                            className="mb-md"
                            alt="Cluaiz Logo"
                        />
                        <h2 className="text-lg font-semibold text-[var(--text-primary)] tracking-wide mb-xl">
                            Cluaiz
                        </h2>

                        <button 
                            type="button" 
                            disabled={isOpeningFolder || !!openingWorkspacePath}
                            onClick={handleOpenFolder} 
                            className="w-full py-2.5 px-lg rounded-[var(--radius-md)] ui-btn-primary font-medium text-sm flex items-center justify-center gap-sm shadow-[var(--shadow-md)] cursor-pointer disabled:opacity-disabled"
                        >
                            {isOpeningFolder ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Opening Folder...</span>
                                </>
                            ) : (
                                <>
                                    <FolderUp className="w-4 h-4" />
                                    <span>Open Folder</span>
                                </>
                            )}
                        </button>
                        <button 
                            type="button" 
                            onClick={() => setIsTerminalOpen(true)} 
                            className="w-full mt-2.5 py-2.5 px-lg rounded-[var(--radius-md)] ui-btn-secondary font-medium text-sm flex items-center justify-center gap-sm cursor-pointer"
                        >
                            <Terminal className="w-4 h-4 text-[var(--accent-color)]" />
                            <span>Open Terminal</span>
                        </button>

                        <RecentWorkspaces
                            workspaces={cleanRecentWorkspaces}
                            openingPath={openingWorkspacePath}
                            onOpen={handleOpenRecentWorkspace}
                        />
                    </div>
                </div>

                {/* Bottom Integrated Terminal (Usable even without active project) */}
                <WorkspaceTerminal
                    isOpen={isTerminalOpen}
                    onClose={() => setIsTerminalOpen(false)}
                    terminalTarget={terminalTarget}
                    files={{}}
                    projectName="terminal"
                    rootPath=""
                    onOpenFile={(path) => handleSelectFile(path)}
                />
            </div>
        );
    }

    return (
        <div className="h-full w-full flex flex-col bg-[var(--bg-primary)] overflow-hidden font-mono select-none">
            {/* Top Workspace Header Bar */}
            <div className="h-10 border-b border-[var(--border-color)]/70 bg-[var(--bg-secondary)] flex items-center justify-between px-sm flex-shrink-0">
                {/* Zone 1: FIXED LEFT CONTROLS (Never scroll) */}
                <div className="flex items-center gap-xs flex-shrink-0 mr-1.5">
                    {/* File Menu Dropdown */}
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setFileMenuOpen((prev) => !prev)}
                            className={`px-sm py-xs text-sm font-medium rounded-sm transition-colors flex items-center gap-xs ${
                                fileMenuOpen 
                                    ? 'bg-black/10 dark:bg-white/10 text-[var(--text-primary)]' 
                                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/[0.06]'
                            }`}
                        >
                            <span>File</span>
                            <ChevronDown className="w-3 h-3 opacity-60" />
                        </button>

                        {fileMenuOpen && (
                            <>
                                <div className="fixed inset-0 z-40" onClick={() => setFileMenuOpen(false)} />
                                <div className="absolute left-0 top-full mt-xs w-56 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-[var(--radius-lg)] shadow-[var(--shadow-overlay)] p-xs z-dropdown font-mono text-sm backdrop-blur-md">
                                    <button type="button" onClick={() => { setFileMenuOpen(false); const name = prompt('Enter new file name:'); if (name?.trim()) createFile(name.trim(), ''); }} className="w-full flex items-center gap-sm px-2.5 py-1.5 rounded-sm hover:bg-black/5 dark:hover:bg-white/10 text-left text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                                        <FilePlus className="w-3.5 h-3.5 text-[var(--accent-color)]" /><span>New File</span>
                                    </button>
                                    <button type="button" onClick={() => { setFileMenuOpen(false); const name = prompt('Enter new folder name:'); if (name?.trim()) createFolder(name.trim()); }} className="w-full flex items-center gap-sm px-2.5 py-1.5 rounded-sm hover:bg-black/5 dark:hover:bg-white/10 text-left text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                                        <FolderPlus className="w-3.5 h-3.5 text-[var(--status-warning)]" /><span>New Folder</span>
                                    </button>
                                    <div className="my-xs border-t border-[var(--border-color)]/60" />
                                    <button type="button" onClick={() => { setFileMenuOpen(false); fileInputRef.current?.click(); }} className="w-full flex items-center gap-sm px-2.5 py-1.5 rounded-sm hover:bg-black/5 dark:hover:bg-white/10 text-left text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                                        <FileUp className="w-3.5 h-3.5 text-[var(--status-success)]" /><span>Open File...</span>
                                    </button>
                                    <button type="button" onClick={() => { setFileMenuOpen(false); handleOpenFolder(); }} className="w-full flex items-center gap-sm px-2.5 py-1.5 rounded-sm hover:bg-black/5 dark:hover:bg-white/10 text-left text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                                        <FolderUp className="w-3.5 h-3.5 text-indigo-400" /><span>Open Folder...</span>
                                    </button>
                                    <div className="my-xs border-t border-[var(--border-color)]/60" />
                                    <button type="button" onClick={() => { setFileMenuOpen(false); handleOpenTerminal(''); }} className="w-full flex items-center gap-sm px-2.5 py-1.5 rounded-sm hover:bg-black/5 dark:hover:bg-white/10 text-left text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                                        <Terminal className="w-3.5 h-3.5 text-cyan-400" /><span>Open Terminal</span>
                                    </button>
                                    <div className="my-xs border-t border-[var(--border-color)]/60" />
                                    <button type="button" onClick={() => { setFileMenuOpen(false); setActiveProject(null); }} className="w-full flex items-center gap-sm px-2.5 py-1.5 rounded-sm hover:bg-black/5 dark:hover:bg-white/10 text-left text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                                        <LayoutGrid className="w-3.5 h-3.5 text-indigo-400" /><span>Open Workspace</span>
                                    </button>
                                    <button type="button" onClick={() => { setFileMenuOpen(false); setSettingsTabOpen(true); setSettingsTabActive(true); setActiveBrowserTab(null); }} className="w-full flex items-center gap-sm px-2.5 py-1.5 rounded-sm hover:bg-black/5 dark:hover:bg-white/10 text-left text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                                        <Settings2 className="w-3.5 h-3.5 text-[var(--text-muted)]" /><span>Settings</span>
                                    </button>
                                    <div className="my-xs border-t border-[var(--border-color)]/60" />
                                    <button type="button" onClick={() => { setFileMenuOpen(false); handleClose(); }} className="w-full flex items-center gap-sm px-2.5 py-1.5 rounded-sm hover:bg-[var(--status-error)]/20 text-left text-[var(--status-error)] hover:brightness-125 transition-colors">
                                        <LogOut className="w-3.5 h-3.5" /><span>Close Workspace</span>
                                    </button>
                                </div>
                            </>
                        )}
                    </div>

                    {/* Fixed Sidebar Toggle Button */}
                    <Tooltip title={isSidebarOpen ? "Collapse Explorer" : "Expand Explorer"}>
                        <button
                            type="button"
                            onClick={() => setIsSidebarOpen((prev) => !prev)}
                            className="h-7 w-7 flex items-center justify-center rounded-[var(--radius-md)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] transition-colors cursor-pointer"
                            aria-label={isSidebarOpen ? "Collapse Explorer" : "Expand Explorer"}
                        >
                            <SidebarToggleIcon side="left" open={isSidebarOpen} size={14} />
                        </button>
                    </Tooltip>

                    <div className="h-4 w-px bg-[var(--border-color)]/60 mx-xs flex-shrink-0" />
                </div>

                {/* Zone 2: SCROLLABLE OPEN FILE + BROWSER TABS (Only tabs scroll horizontally!) */}
                <Tabs
                    variant="attached"
                    size="sm"
                    aria-label="Open files and browser tabs"
                    className="flex-1 self-end mr-sm"
                    value={settingsTabActive ? 'editor:settings' : activeBrowserTab ? `browser:${activeBrowserTab.id}` : (activeProject.activeFilePath ?? '')}
                    onChange={(tabId) => {
                        if (tabId === 'editor:settings') {
                            setSettingsTabActive(true);
                            setActiveBrowserTab(null);
                            return;
                        }
                        setSettingsTabActive(false);
                        if (tabId.startsWith('browser:')) {
                            setActiveBrowserTab(tabId.slice('browser:'.length));
                            return;
                        }
                        setActiveBrowserTab(null);
                        setActiveFile(tabId);
                    }}
                    items={[
                        ...sortedOpenFilePaths.flatMap((filePath) => {
                            const file = activeProject.files[filePath];
                            if (!file) return [];
                            const isPinned = pinnedFilePaths.includes(filePath);
                            return [{
                                id: filePath,
                                title: filePath,
                                icon: <FileIcon fileName={file.name} fileExtension={getFileExtension(file.name)} languageId={getFileExtension(file.name)} size={13} />,
                                label: (
                                    <span className="flex items-center gap-1.5 font-mono">
                                        <span className="truncate max-w-[130px]">{file.name}</span>
                                        {isPinned && <Pin className="w-2.5 h-2.5 text-[var(--status-warning)] -rotate-45 shrink-0" />}
                                        {file.isModified && <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-color)]" />}
                                    </span>
                                ),
                                ...(isPinned ? {} : { onClose: () => closeFile(filePath), closeLabel: `Close ${file.name}` }),
                                onContextMenu: (e: React.MouseEvent) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setTabContextMenu({ x: e.clientX, y: e.clientY, filePath, fileName: file.name });
                                },
                            }];
                        }),
                        ...browserTabs.map((bt) => ({
                            id: `browser:${bt.id}`,
                            title: bt.url,
                            icon: <Lucide.Globe className="w-3.5 h-3.5 text-[var(--accent-color)]" aria-hidden="true" />,
                            label: <span className="truncate max-w-[130px] font-sans">{bt.title}</span>,
                            onClose: () => closeBrowserTab(bt.id),
                            closeLabel: `Close ${bt.title}`,
                        })),
                        ...(settingsTabOpen ? [{
                            id: 'editor:settings',
                            title: 'Editor Settings',
                            icon: <Settings2 className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />,
                            label: <span className="truncate max-w-[130px] font-sans">Settings</span>,
                            onClose: () => { setSettingsTabOpen(false); setSettingsTabActive(false); },
                            closeLabel: 'Close Settings',
                        }] : []),
                    ]}
                />

                {/* Right: Actions */}
                <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    onChange={handleOpenFile}
                />
                {renderHeaderActions()}
            </div>

            {/* Split Workspace Body: File Tree (Left) + Monaco CodeEditor (Right) */}
            <div ref={containerRef} className="flex-1 flex overflow-hidden relative">

                {/* Explorer File Tree Sub-Panel (Resizable - Temporary attachment files excluded) */}
                {isSidebarOpen && (() => {
                    const treeFiles: Record<string, any> = {};
                    Object.entries(activeProject.files || {}).forEach(([p, f]) => {
                        if (!f.isTemporary) {
                            treeFiles[p] = f;
                        }
                    });
                    return (
                        <div
                            style={{ width: `${sidebarWidth}px` }}
                            className="h-full border-r border-[var(--border-color)]/60 bg-[var(--bg-secondary)]/60 flex-shrink-0 overflow-hidden"
                        >
                            <WorkspaceFileTree
                                files={treeFiles}
                                folders={activeProject.folders || []}
                                activeFilePath={activeProject.activeFilePath}
                                workspaceName={activeProject.name}
                                rootPath={activeProject.rootPath}
                                onSelectFile={(path, line) => { setSettingsTabActive(false); handleSelectFile(path, line); }}
                                onCreateFile={(fileName) => createFile(fileName)}
                                onCreateFolder={(folderName) => createFolder(folderName)}
                                onDeleteFile={(filePath) => deleteFile(filePath)}
                                onRenameFile={(oldP, newP) => renameFile(oldP, newP)}
                                onCopyFile={(srcP, destP) => copyFile(srcP, destP)}
                                onOpenTerminal={handleOpenTerminal}
                                onRefresh={() => syncFromDisk()}
                                isSyncing={isSyncing}
                            />
                        </div>
                    );
                })()}

                {/* Resizer Handle */}
                {isSidebarOpen && (
                    <ResizableDivider
                        onMouseDown={handleMouseDownResize}
                        title="Drag to resize explorer"
                    />
                )}

                {/* Monaco Editor / Editor Settings Tab / Inbuilt Browser Container */}
                <div className="flex-1 h-full bg-[var(--bg-primary)] overflow-hidden flex flex-col relative">
                    {settingsTabActive ? (
                        <EditorSettingsTab />
                    ) : activeBrowserTab ? (
                        <InbuiltBrowserSurface tab={activeBrowserTab} />
                    ) : activeFile ? (
                        <>
                            {/* VS Code Style Breadcrumbs Bar */}
                            <div className="h-6 border-b border-[var(--border-color)]/60 bg-[var(--bg-secondary)]/40 flex items-center px-md text-xs font-mono text-[var(--text-muted)] gap-1.5 flex-shrink-0 select-none overflow-x-auto custom-scrollbar">
                                <span className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors flex items-center gap-xs">
                                    <FolderGit2 className="w-3 h-3 text-[var(--accent-color)]" />
                                    {activeProject.name || 'Workspace'}
                                </span>
                                {activeFile.path.split('/').map((seg, idx, arr) => {
                                    const isLast = idx === arr.length - 1;
                                    return (
                                        <React.Fragment key={idx}>
                                            <span className="text-[var(--text-muted)]/50">/</span>
                                            <span className={isLast ? 'text-[var(--text-primary)] font-medium flex items-center gap-xs' : 'text-[var(--text-muted)]'}>
                                                {isLast && <FileIcon fileName={seg} fileExtension={getFileExtension(seg)} languageId={getFileExtension(seg)} size={12} />}
                                                {seg}
                                            </span>
                                        </React.Fragment>
                                    );
                                })}
                            </div>

                            {/* Monaco Editor or Rich Preview / Loading Skeleton */}
                            <div className="flex-1 overflow-hidden relative">
                                {(() => {
                                    const fullFilePath = resolveDiskPath(activeProject?.rootPath || '', activeFile.path) || activeFile.path;
                                    if (isLoadingFile) {
                                        return <EditorLoadingSkeleton fileName={activeFile.name} />;
                                    }
                                    if (isPreviewableFile(activeFile.name)) {
                                        return (
                                            <FilePreviewDispatcher
                                                filePath={fullFilePath}
                                                fileName={activeFile.name}
                                                content={activeFile.content}
                                                rootPath={activeProject?.rootPath || ''}
                                                onChangeContent={(newVal) => updateFileContent(activeFile.path, newVal)}
                                            />
                                        );
                                    }
                                    return (
                                        <CodeEditor
                                            value={activeFile.content}
                                            language={activeFile.language}
                                            filePath={fullFilePath}
                                            fileName={activeFile.name}
                                            askAi
                                            onChange={(newVal) => updateFileContent(activeFile.path, newVal)}
                                            height="100%"
                                            className="h-full border-0 rounded-none shadow-none"
                                            showToolbar={false}
                                            showMinimap={editorSettings.minimap}
                                            showStatusBar={editorSettings.showStatusBar}
                                            theme={editorSettings.editorTheme === 'auto' ? undefined : editorSettings.editorTheme}
                                            editorOptions={buildMonacoOptions(editorSettings)}
                                            onMount={(editor) => {
                                                editorInstanceRef.current = editor;
                                                if (pendingNavRef.current && activeFile && (
                                                    activeFile.path === pendingNavRef.current.path || 
                                                    pendingNavRef.current.path.endsWith(activeFile.path) ||
                                                    fullFilePath === pendingNavRef.current.path
                                                )) {
                                                    const { startLine, endLine } = pendingNavRef.current;
                                                    pendingNavRef.current = null;
                                                    setTimeout(() => applyLineHighlight(startLine, endLine), 100);
                                                }
                                            }}
                                            onContextMenu={(coords) => {
                                                setContextMenu(coords);
                                            }}
                                        />
                                    );
                                })()}
                            </div>
                        </>
                    ) : (
                        <div className="h-full w-full flex items-center justify-center text-[var(--text-muted)] font-mono text-sm">
                            Select a file from the explorer to view and edit
                        </div>
                    )}

                    {/* Bottom Integrated Terminal Panel */}
                    <WorkspaceTerminal
                        isOpen={isTerminalOpen}
                        onClose={() => setIsTerminalOpen(false)}
                        terminalTarget={terminalTarget}
                        files={activeProject.files}
                        projectName={activeProject.name}
                        rootPath={activeProject.rootPath}
                        onOpenFile={(path) => handleSelectFile(path)}
                    />
                </div>
            </div>

            {/* Custom Dark Rounded Context Menu */}
            {contextMenu && (
                <EditorContextMenu
                    x={contextMenu.x}
                    y={contextMenu.y}
                    isOpen={!!contextMenu}
                    onClose={() => setContextMenu(null)}
                    editor={contextMenu.editor || editorInstanceRef.current}
                />
            )}

            {/* Editor Tab Right-Click Context Menu */}
            {tabContextMenu && (
                <EditorTabContextMenu
                    x={tabContextMenu.x}
                    y={tabContextMenu.y}
                    isOpen={!!tabContextMenu}
                    filePath={tabContextMenu.filePath}
                    fileName={tabContextMenu.fileName}
                    isPinned={pinnedFilePaths.includes(tabContextMenu.filePath)}
                    onClose={() => setTabContextMenu(null)}
                    onCloseTab={(p) => closeFile(p)}
                    onCloseOthers={handleCloseOthers}
                    onCloseAll={handleCloseAll}
                    onTogglePin={handleTogglePin}
                    onCopyPath={handleCopyTabPath}
                    onCopyRelativePath={handleCopyTabRelativePath}
                />
            )}
        </div>
    );
};

