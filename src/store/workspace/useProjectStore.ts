import { create } from 'zustand';
import { projectsApi } from '../../api/engine/projects/projects.api';
import { rememberWorkProject } from '../notebook/workProjects';
import { Project, ProjectFile, RecentWorkspace } from '../../features/workspace/types';
import { systemApi, fsApi, nativeApi } from '../../api';
import { toast } from '@cluaiz/ui/feedback';
import {
    isTauri,
    startFsWatcher,
    stopFsWatcher,
    onFsChangeEvent
} from '../../core/engineBridge';
import {
    detectLanguageFromPath,
    isMediaFileExt,
    isWindowsEnv,
    pickFolderFromOS,
    syncFileToDisk,
    readFileFromDisk,
    listFilesFromDisk,
    deleteFileFromDisk,
    renameFileOnDisk,
    copyFileOnDisk,
    createFolderOnDisk,
    type DiskItem,
} from './workspaceDisk';

export {
    detectLanguageFromPath,
    isMediaFileExt,
    pickFolderFromOS,
    syncFileToDisk,
    readFileFromDisk,
    listFilesFromDisk,
    deleteFileFromDisk,
    renameFileOnDisk,
    copyFileOnDisk,
    createFolderOnDisk,
    type DiskItem,
};

/** Shared switch for the editor, file tree, terminal and their entry points. */
export const CODE_WORKSPACE_ENABLED = true;

// ── Store State Interface ────────────────────────────────────────────────

interface ProjectStoreState {
    projects: Record<string, Project>;
    activeProjectId: string | null;
    isWorkspaceOpen: boolean;
    isSyncing: boolean;
    isLoadingFile: boolean;
    recentWorkspaces: RecentWorkspace[];

    // Actions
    createOrUpdateProject: (id: string, name: string, files: Record<string, string>, description?: string, rootPath?: string) => Promise<void>;
    openFolder: (folderPath: string) => Promise<void>;
    loadRecentWorkspaces: () => Promise<void>;
    openEngineProject: (id: string, current?: () => boolean) => Promise<void>;
    setProjectRootPath: (rootPath: string) => void;
    setActiveProject: (id: string | null) => void;
    setActiveFile: (path: string) => void;
    openFile: (path: string) => void;
    closeFile: (path: string) => void;
    updateFileContent: (path: string, content: string) => void;
    createFile: (path: string, content?: string) => Promise<void>;
    createFolder: (folderPath: string) => Promise<void>;
    deleteFile: (path: string) => Promise<void>;
    renameFile: (oldPath: string, newPath: string) => Promise<void>;
    copyFile: (srcPath: string, destPath: string) => Promise<void>;
    loadFolderChildren: (folderPath: string) => Promise<void>;
    syncFromDisk: (projectId?: string, refreshOpen?: boolean) => Promise<void>;
    loadFileContentFromDisk: (path: string) => Promise<string>;
    openWorkspace: (projectId?: string) => void;
    closeWorkspace: () => void;
    getActiveProject: () => Project | null;
    getActiveFile: () => ProjectFile | null;
}

let unlistenWatcher: (() => void) | null = null;
let currentWatchedRoot: string | null = null;

// Serialize writes for each file. Pending edits coalesce to the newest text.
const pendingWrites = new Map<string, { root: string; done: Promise<void> }>();
export async function waitForWorkspaceWrites(root: string) {
    for (;;) {
        const writes = Array.from(pendingWrites.values()).filter(item => item.root === root);
        if (!writes.length) break;
        await Promise.all(writes.map(item => item.done));
    }
    const project = useProjectStore.getState().getActiveProject();
    if (project?.rootPath === root && Object.values(project.files).some(file => file.isModified)) {
        throw Error('A file could not be saved. Check the folder and retry the edit before running a command.');
    }
}

// The first disk read establishes the baseline, including for empty files.
function diskRevision(file: ProjectFile, content: string): ProjectFile {
    if (file.diskLoaded && file.content === content) return file;
    const base = file.rejectedVersion !== undefined ? file.content : file.reviewBase ?? file.content;
    return { ...file, content, diskLoaded: true, isModified: false,
        reviewBase: file.diskLoaded && base !== content ? base : undefined,
        rejectedVersion: content === file.content ? file.rejectedVersion : undefined };
}

/** A tool may have written through a remote Engine with no local file watcher. */
export async function refreshCodeFiles(id: string, root: string, expanded: string[]) {
    const current = () => {
        const state = useProjectStore.getState();
        return state.activeProjectId === id && state.projects[id]?.rootPath === root ? state : undefined;
    };
    if (!current()) return;
    await current()?.syncFromDisk(id, true);
    for (const folder of expanded) {
        const state = current();
        if (!state) return;
        if (!state.projects[id].folders?.includes(folder)) continue;
        try {
            await state.loadFolderChildren(folder);
        } catch (error) {
            if (!current()) return;
            toast.error('Could not refresh ' + folder + (error instanceof Error ? ': ' + error.message : ''));
        }
    }
    const opened = current()?.projects[id].openFilePaths ?? [];
    for (const path of opened) {
        const state = current();
        if (!state) return;
        const project = state.projects[id];
        const file = project.files[path];
        if (!file || file.isModified || !project.openFilePaths.includes(path) || isMediaFileExt(path)) continue;
        await state.loadFileContentFromDisk(path);
    }
}

async function initWorkspaceWatcher(rootPath: string) {
    if (!isTauri() || !rootPath) return;
    if (currentWatchedRoot === rootPath && unlistenWatcher) {
        return; // Already actively watching this workspace root!
    }
    if (unlistenWatcher) {
        unlistenWatcher();
        unlistenWatcher = null;
    }
    currentWatchedRoot = rootPath;
    await startFsWatcher(rootPath);
    unlistenWatcher = await onFsChangeEvent(async (event) => {
        const store = useProjectStore.getState();
        const activeId = store.activeProjectId;
        if (!activeId) return;
        const curProj = store.projects[activeId];
        if (!curProj || curProj.rootPath !== rootPath || curProj.files[event.path]?.isModified) return;

        const path = event.path;
        if (event.kind === 'remove') {
            useProjectStore.setState((state) => {
                const p = state.projects[activeId];
                if (!p) return state;
                const newFiles = { ...p.files };
                delete newFiles[path];
                Object.keys(newFiles).forEach(k => { if (k.startsWith(`${path}/`)) delete newFiles[k]; });
                const newFolders = (p.folders || []).filter(f => f !== path && !f.startsWith(`${path}/`));
                const remainingOpen = p.openFilePaths.filter(fp => fp !== path && !fp.startsWith(`${path}/`));
                return {
                    projects: {
                        ...state.projects,
                        [activeId]: {
                            ...p,
                            files: newFiles,
                            folders: newFolders,
                            openFilePaths: remainingOpen,
                            activeFilePath: p.activeFilePath === path ? (remainingOpen[0] || '') : p.activeFilePath
                        }
                    }
                };
            });
        } else if (event.kind === 'create') {
            if (event.isFolder) {
                useProjectStore.setState((state) => {
                    const p = state.projects[activeId];
                    if (!p) return state;
                    const existing = new Set(p.folders || []);
                    existing.add(path);
                    return { projects: { ...state.projects, [activeId]: { ...p, folders: Array.from(existing) } } };
                });
            } else {
                useProjectStore.setState((state) => {
                    const p = state.projects[activeId];
                    if (!p || p.files[path]) return state;
                    return {
                        projects: {
                            ...state.projects,
                            [activeId]: {
                                ...p,
                                files: {
                                    ...p.files,
                                    [path]: { path, name: path.split('/').pop() || path, content: '', language: detectLanguageFromPath(path), isModified: false }
                                }
                            }
                        }
                    };
                });
            }
        } else if (event.kind === 'modify') {
            if (!event.isFolder && curProj.activeFilePath === path) {
                const freshContent = await readFileFromDisk(curProj.rootPath, path);
                const currentContent = curProj.files[path]?.content;
                if (freshContent !== currentContent && typeof freshContent === 'string' && curProj.files[path] && !isMediaFileExt(path)) {
                    useProjectStore.setState((state) => {
                        const p = state.projects[activeId];
                        if (!p || p.files[path] !== curProj.files[path] || p.files[path]?.isModified) return state;
                        return {
                            projects: {
                                ...state.projects,
                                [activeId]: {
                                    ...p,
                                    files: { ...p.files, [path]: diskRevision(p.files[path], freshContent) }
                                }
                            }
                        };
                    });
                }
            }
        }
    });
}

export const useProjectStore = create<ProjectStoreState>()(
        (set, get) => ({
            projects: {},
            activeProjectId: null,
            isWorkspaceOpen: false,
            isSyncing: false,
            isLoadingFile: false,
            recentWorkspaces: [],

            createOrUpdateProject: async (id, name, rawFiles, description, customRoot) => {
                const now = Date.now();
                const existing = get().projects[id];
                const filePaths = Object.keys(rawFiles);
                const firstFile = filePaths[0] || '';

                const formattedFiles: Record<string, ProjectFile> = {};
                for (const [filePath, content] of Object.entries(rawFiles)) {
                    formattedFiles[filePath] = { path: filePath, name: filePath.split('/').pop() || filePath, content, language: detectLanguageFromPath(filePath), isModified: false };
                }
                const resolvedRoot = customRoot || existing?.rootPath || '';
                const updatedProject: Project = {
                    id, name: name || 'Project', description: description || existing?.description, rootPath: resolvedRoot,
                    files: { ...(existing?.files || {}), ...formattedFiles }, folders: existing?.folders || [],
                    activeFilePath: existing?.activeFilePath && formattedFiles[existing.activeFilePath] ? existing.activeFilePath : firstFile,
                    openFilePaths: existing?.openFilePaths && existing.openFilePaths.length > 0 ? Array.from(new Set([...existing.openFilePaths, ...filePaths])) : filePaths.slice(0, 4),
                    createdAt: existing?.createdAt || now, updatedAt: now
                };

                set((state) => ({ projects: { ...state.projects, [id]: updatedProject }, activeProjectId: id, isWorkspaceOpen: true }));
                if (resolvedRoot) {
                    await Promise.all(Object.entries(rawFiles).map(([f, c]) => syncFileToDisk(resolvedRoot, f, c)));
                    await get().syncFromDisk(id);
                }
            },

            loadRecentWorkspaces: async () => {
                const { projects } = await projectsApi.list();
                const recentWorkspaces = projects.filter((project) => project.opened)
                    .map((project) => ({
                        id: project.id, path: project.work_dir, name: project.name, lastOpened: Date.parse(project.opened!) || 0,
                    })).sort((a, b) => b.lastOpened - a.lastOpened).slice(0, 5);
                set({ recentWorkspaces });
            },

            openFolder: async (folderPath) => {
                if (!folderPath.trim()) return;
                const { project } = await projectsApi.link(folderPath.trim());
                await get().openEngineProject(project.id);
            },

            openEngineProject: async (id, current) => {
                const record = await projectsApi.open(id);
                if (current && !current()) return;
                if (record.id !== id || !record.work_dir) throw new Error('Project is unavailable.');
                rememberWorkProject(record);
                const previous = get().projects[id];
                const project: Project = {
                    id, engineProjectId: id, name: record.name, rootPath: record.work_dir,
                    files: previous?.files ?? {}, folders: previous?.folders ?? [],
                    activeFilePath: previous?.activeFilePath ?? '', openFilePaths: previous?.openFilePaths ?? [],
                    createdAt: Date.parse(record.created), updatedAt: Date.parse(record.updated),
                };
                set((state) => ({ projects: { ...state.projects, [id]: project }, activeProjectId: id, isWorkspaceOpen: true }));
                await get().syncFromDisk(id);
            },

            setProjectRootPath: (rootPath: string) => {
                const activeId = get().activeProjectId;
                if (!activeId) return;
                set((state) => {
                    const proj = state.projects[activeId];
                    if (!proj) return state;
                    return { projects: { ...state.projects, [activeId]: { ...proj, rootPath, updatedAt: Date.now() } } };
                });
                get().syncFromDisk(activeId);
            },

            setActiveProject: (id) => {
                set({ activeProjectId: id });
                if (id) get().syncFromDisk(id);
            },

            setActiveFile: (path) => {
                const activeId = get().activeProjectId;
                if (!activeId) return;
                const curProj = get().projects[activeId];
                if (!curProj) return;

                const normalizedPath = path.replace(/\\/g, '/').replace(/^\/+/, '');
                const matchedKey = Object.keys(curProj.files).find(k => 
                    k === path || 
                    k.replace(/\\/g, '/') === normalizedPath ||
                    normalizedPath.endsWith(k.replace(/\\/g, '/')) ||
                    k.replace(/\\/g, '/').endsWith(normalizedPath)
                ) || path;

                const targetFile = curProj.files[matchedKey];
                if (!targetFile) return;

                const isErrorString = typeof targetFile.content === 'string' && (targetFile.content.includes('#< CLIXML') || targetFile.content.includes('[System.IO.File]::ReadAllText'));
                const hasLoaded = isMediaFileExt(matchedKey) || (typeof targetFile.content === 'string' && targetFile.content.length > 0 && !isErrorString);
                set((state) => {
                    const proj = state.projects[activeId];
                    if (!proj || !proj.files[matchedKey]) return state;
                    const openFiles = proj.openFilePaths.includes(matchedKey) ? proj.openFilePaths : [...proj.openFilePaths, matchedKey];
                    return { isLoadingFile: !hasLoaded, projects: { ...state.projects, [activeId]: { ...proj, activeFilePath: matchedKey, openFilePaths: openFiles } } };
                });
                if (!hasLoaded) get().loadFileContentFromDisk(matchedKey);
            },

            openFile: (path) => get().setActiveFile(path),

            closeFile: (path) => {
                const activeId = get().activeProjectId;
                if (!activeId) return;
                set((state) => {
                    const proj = state.projects[activeId];
                    if (!proj) return state;
                    const open = proj.openFilePaths.filter(p => p !== path);
                    return { projects: { ...state.projects, [activeId]: { ...proj, openFilePaths: open, activeFilePath: proj.activeFilePath === path ? open[open.length - 1] || '' : proj.activeFilePath } } };
                });
            },

            updateFileContent: (path, content) => {
                const activeId = get().activeProjectId;
                if (!activeId) return;
                const project = get().projects[activeId];
                const file = project?.files[path];
                if (!file) return;
                const root = project.rootPath;
                const edited = { ...file, content, reviewBase: undefined, rejectedVersion: undefined, isModified: Boolean(root) };
                const replace = (next: ProjectFile) => set(state => {
                    const p = state.projects[activeId];
                    if (p?.rootPath !== root || !p?.files[path]) return state;
                    return { projects: { ...state.projects, [activeId]: { ...p,
                        files: { ...p.files, [path]: next }, updatedAt: Date.now() } } };
                });
                replace(edited);
                if (!root) return;
                const key = JSON.stringify([root, path]);
                const previous = pendingWrites.get(key)?.done ?? Promise.resolve();
                const current = () => get().projects[activeId]?.files[path] === edited;
                const done = previous.then(async () => {
                    if (!current()) return;
                    const saved = await syncFileToDisk(root, path, content).catch(() => false);
                    if (!current()) return;
                    if (saved) replace({ ...edited, diskLoaded: true, isModified: false });
                    else toast.error('Could not save ' + path);
                }).finally(() => {
                    if (pendingWrites.get(key)?.done === done) pendingWrites.delete(key);
                });
                pendingWrites.set(key, { root, done });
            },

            createFile: async (path, content = '') => {
                const activeId = get().activeProjectId;
                if (!activeId) return;
                const cleanPath = path.trim().replace(/^\/+/, '');
                if (!cleanPath) return;
                const fileName = cleanPath.split('/').pop() || cleanPath;
                const newFile: ProjectFile = { path: cleanPath, name: fileName, content, language: detectLanguageFromPath(cleanPath), isModified: false };
                set((state) => {
                    const curProj = state.projects[activeId];
                    if (!curProj) return state;
                    const openFiles = curProj.openFilePaths.includes(cleanPath) ? curProj.openFilePaths : [...curProj.openFilePaths, cleanPath];
                    const existingFolders = new Set(curProj.folders || []);
                    const pathParts = cleanPath.split('/').filter(Boolean);
                    let accFolder = '';
                    for (let i = 0; i < pathParts.length - 1; i++) {
                        accFolder = accFolder ? `${accFolder}/${pathParts[i]}` : pathParts[i];
                        existingFolders.add(accFolder);
                    }
                    return { isLoadingFile: false, projects: { ...state.projects, [activeId]: { ...curProj, files: { ...curProj.files, [cleanPath]: newFile }, folders: Array.from(existingFolders), openFilePaths: openFiles, activeFilePath: cleanPath, updatedAt: Date.now() } } };
                });
                const proj = get().projects[activeId];
                if (proj?.rootPath) get().updateFileContent(cleanPath, content);
            },

            createFolder: async (folderPath) => {
                const activeId = get().activeProjectId;
                if (!activeId) return;
                const cleanFolder = folderPath.trim().replace(/^\/+|\/+$/g, '');
                if (!cleanFolder) return;

                // P1: OPTIMISTIC STATE UPDATE — 0ms instant folder appearance in tree
                set((state) => {
                    const curProj = state.projects[activeId];
                    if (!curProj) return state;
                    const curFolders = curProj.folders || [];
                    if (!curFolders.includes(cleanFolder)) {
                        return {
                            projects: {
                                ...state.projects,
                                [activeId]: {
                                    ...curProj,
                                    folders: [...curFolders, cleanFolder],
                                    updatedAt: Date.now()
                                }
                            }
                        };
                    }
                    return state;
                });

                // Background Asynchronous Disk Persistence
                const proj = get().projects[activeId];
                if (proj?.rootPath) {
                    createFolderOnDisk(proj.rootPath, cleanFolder).catch((err) => {
                        console.error('[useProjectStore] Background createFolderOnDisk error:', err);
                    });
                }
            },

            deleteFile: async (path) => {
                const activeId = get().activeProjectId;
                if (!activeId) return;

                const proj = get().projects[activeId];
                if (proj?.rootPath) {
                    await deleteFileFromDisk(proj.rootPath, path);
                }

                set((state) => {
                    const curProj = state.projects[activeId];
                    if (!curProj) return state;

                    const newFiles = { ...curProj.files };
                    Object.keys(newFiles).forEach((k) => {
                        if (k === path || k.startsWith(path + '/')) delete newFiles[k];
                    });

                    const newFolders = (curProj.folders || []).filter(f => f !== path && !f.startsWith(path + '/'));

                    const remainingOpen = curProj.openFilePaths.filter(p => !p.startsWith(path));
                    const newActive = curProj.activeFilePath.startsWith(path)
                        ? remainingOpen[remainingOpen.length - 1] || Object.keys(newFiles)[0] || ''
                        : curProj.activeFilePath;

                    return {
                        projects: {
                            ...state.projects,
                            [activeId]: {
                                ...curProj,
                                files: newFiles,
                                folders: newFolders,
                                openFilePaths: remainingOpen,
                                activeFilePath: newActive,
                                updatedAt: Date.now()
                            }
                        }
                    };
                });
            },

            renameFile: async (oldPath, newPath) => {
                const activeId = get().activeProjectId;
                if (!activeId) return;
                const cleanNew = newPath.trim().replace(/^\/+/, '');
                if (!cleanNew || cleanNew === oldPath) return;
                const proj = get().projects[activeId];
                if (proj?.rootPath) {
                    await renameFileOnDisk(proj.rootPath, oldPath, cleanNew);
                }
                set((state) => {
                    const curProj = state.projects[activeId];
                    if (!curProj) return state;
                    const newFiles = { ...curProj.files };
                    const oldFile = newFiles[oldPath];
                    if (oldFile) {
                        delete newFiles[oldPath];
                        newFiles[cleanNew] = { ...oldFile, path: cleanNew, name: cleanNew.split('/').pop() || cleanNew, language: detectLanguageFromPath(cleanNew) };
                    }
                    Object.keys(newFiles).forEach(p => {
                        if (p.startsWith(`${oldPath}/`)) {
                            const sub = cleanNew + p.substring(oldPath.length);
                            newFiles[sub] = { ...newFiles[p], path: sub, name: sub.split('/').pop() || sub };
                            delete newFiles[p];
                        }
                    });
                    const newFolders = (curProj.folders || []).map(f => f === oldPath ? cleanNew : f.startsWith(`${oldPath}/`) ? cleanNew + f.substring(oldPath.length) : f);
                    const openFiles = curProj.openFilePaths.map(p => p === oldPath ? cleanNew : p.startsWith(`${oldPath}/`) ? cleanNew + p.substring(oldPath.length) : p);
                    const newActive = curProj.activeFilePath === oldPath ? cleanNew : curProj.activeFilePath.startsWith(`${oldPath}/`) ? cleanNew + curProj.activeFilePath.substring(oldPath.length) : curProj.activeFilePath;
                    return { projects: { ...state.projects, [activeId]: { ...curProj, files: newFiles, folders: newFolders, openFilePaths: openFiles, activeFilePath: newActive, updatedAt: Date.now() } } };
                });
            },

            copyFile: async (srcPath, destPath) => {
                const activeId = get().activeProjectId;
                if (!activeId) return;
                const cleanDest = destPath.trim().replace(/^\/+/, '');
                if (!cleanDest || cleanDest === srcPath) return;
                const proj = get().projects[activeId];
                if (proj?.rootPath) {
                    await copyFileOnDisk(proj.rootPath, srcPath, cleanDest);
                }
                set((state) => {
                    const curProj = state.projects[activeId];
                    if (!curProj) return state;
                    const newFiles = { ...curProj.files };
                    const srcFile = newFiles[srcPath];
                    if (srcFile) {
                        newFiles[cleanDest] = { ...srcFile, path: cleanDest, name: cleanDest.split('/').pop() || cleanDest, language: detectLanguageFromPath(cleanDest) };
                    }
                    Object.keys(newFiles).forEach(p => {
                        if (p.startsWith(`${srcPath}/`)) {
                            const sub = cleanDest + p.substring(srcPath.length);
                            newFiles[sub] = { ...newFiles[p], path: sub, name: sub.split('/').pop() || sub };
                        }
                    });
                    const newFolders = [...(curProj.folders || [])];
                    if (curProj.folders?.includes(srcPath) && !newFolders.includes(cleanDest)) newFolders.push(cleanDest);
                    (curProj.folders || []).forEach(f => {
                        if (f.startsWith(`${srcPath}/`)) {
                            const subF = cleanDest + f.substring(srcPath.length);
                            if (!newFolders.includes(subF)) newFolders.push(subF);
                        }
                    });
                    return { projects: { ...state.projects, [activeId]: { ...curProj, files: newFiles, folders: newFolders, updatedAt: Date.now() } } };
                });
            },

            loadFolderChildren: async (folderPath: string) => {
                const activeId = get().activeProjectId;
                if (!activeId) return;
                const proj = get().projects[activeId];
                if (!proj?.rootPath) return;

                const isWin = isWindowsEnv();
                const normRoot = proj.rootPath.replace(/[\\/]+$/, '');
                const normFolder = folderPath.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
                const sep = isWin ? '\\' : '/';
                const cleanFolder = isWin ? normFolder.replace(/\//g, '\\') : normFolder;
                const fullDir = `${normRoot}${sep}${cleanFolder}`;

                let complete = true;
                const items = await listFilesFromDisk(fullDir, proj.rootPath, false, () => { complete = false; });
                if (!items) return;

                set((state) => {
                    const curProj = state.projects[activeId];
                    if (!curProj) return state;

                    if (curProj.rootPath !== proj.rootPath || state.activeProjectId !== activeId) return state;
                    const newFiles = { ...curProj.files };
                    const newFolders = new Set(curProj.folders || []);
                    if (complete) {
                        const prefix = normFolder + '/';
                        const folders = new Set(items.filter(item => item.isFolder).map(item => item.name));
                        const files = new Set(items.filter(item => !item.isFolder).map(item => item.name));
                        const listed = (path: string, dir: boolean) => {
                            const [child, nested] = path.slice(prefix.length).split('/');
                            return dir || nested ? folders.has(child) : files.has(child);
                        };
                        for (const path of Object.keys(newFiles)) {
                            if (path.startsWith(prefix) && !listed(path, false) && !newFiles[path].isModified && !curProj.openFilePaths.includes(path)
                                && proj.files[path] === newFiles[path]) delete newFiles[path];
                        }
                        for (const name of newFolders) {
                            if (name.startsWith(prefix) && !listed(name, true) && proj.folders?.includes(name) &&
                                !Object.keys(newFiles).some(path => path.startsWith(name + '/'))) newFolders.delete(name);
                        }
                    }

                    for (const item of items) {
                        const itemNormPath = (item.path || '').replace(/\\/g, '/').replace(/^\/+/, '');
                        const fullItemPath = (itemNormPath && itemNormPath.startsWith(normFolder + '/'))
                            ? itemNormPath
                            : `${normFolder}/${item.name}`;

                        if (item.isFolder) {
                            newFolders.add(fullItemPath);
                        } else {
                            if (!newFiles[fullItemPath]) {
                                newFiles[fullItemPath] = {
                                    path: fullItemPath,
                                    name: item.name,
                                    content: '',
                                    language: detectLanguageFromPath(fullItemPath),
                                    isModified: false
                                };
                            }
                        }
                    }

                    return {
                        projects: {
                            ...state.projects,
                            [activeId]: {
                                ...curProj,
                                files: newFiles,
                                folders: Array.from(newFolders),
                                updatedAt: Date.now()
                            }
                        }
                    };
                });
            },

            syncFromDisk: async (projectId, refreshOpen) => {
                const targetId = projectId || get().activeProjectId;
                if (!targetId) return;
                const proj = get().projects[targetId];
                if (!proj || !proj.rootPath) return;

                set({ isSyncing: true });
                try {
                    const rootPath = proj.rootPath;
                    const currentFiles = proj.files || {};

                    // Shallow root scan (<1ms)
                    let complete = true;
                    const diskItems = await listFilesFromDisk(rootPath, rootPath, false, () => { complete = false; });
                    if (get().activeProjectId !== targetId || get().projects[targetId]?.rootPath !== rootPath) return;
                    const diskFiles: Record<string, ProjectFile> = {};
                    const diskFolders: string[] = [];

                    for (const item of diskItems) {
                        if (item.isFolder) {
                            diskFolders.push(item.path);
                        } else {
                            const existing = currentFiles[item.path];
                            diskFiles[item.path] = existing ?? {
                                path: item.path,
                                name: item.name,
                                content: '',
                                language: detectLanguageFromPath(item.path),
                                isModified: false
                            };
                        }
                    }

                    // Only a complete listing can prove that an old subtree disappeared.
                    const roots = new Set(diskFolders);
                    const keep = (path: string) => !complete || roots.has(path.split('/')[0]);
                    Object.keys(currentFiles).forEach(p => {
                        if ((!complete || p.includes('/') && keep(p)) && !diskFiles[p]) {
                            diskFiles[p] = currentFiles[p];
                        }
                    });

                    // Preserve all known subfolders
                    const preservedSubfolders = (proj.folders || []).filter(f => !complete || f.includes('/') && keep(f));
                    const mergedFolders = Array.from(new Set([...diskFolders, ...preservedSubfolders]));

                    set((state) => {
                        const p = state.projects[targetId];
                        if (!p) return { isSyncing: false };

                        for (const [name, file] of Object.entries(p.files)) {
                            if (file.isModified || file !== currentFiles[name] || (!diskFiles[name] && p.openFilePaths.includes(name))) diskFiles[name] = file;
                        }
                        const updatedActive = diskFiles[p.activeFilePath]
                            ? p.activeFilePath
                            : (Object.keys(diskFiles)[0] || '');
                        const updatedOpen = p.openFilePaths.filter(fp => diskFiles[fp]);

                        return {
                            isSyncing: false,
                            projects: {
                                ...state.projects,
                                [targetId]: {
                                    ...p,
                                    files: diskFiles,
                                    folders: mergedFolders,
                                    activeFilePath: updatedActive,
                                    openFilePaths: updatedOpen.length > 0 ? updatedOpen : (updatedActive ? [updatedActive] : [])
                                }
                            }
                        };
                    });

                    const curActive = get().projects[targetId]?.activeFilePath;
                    if (!refreshOpen && curActive && !isMediaFileExt(curActive) && (!diskFiles[curActive]?.content || diskFiles[curActive]?.content === '')) {
                        get().loadFileContentFromDisk(curActive);
                    }
                    initWorkspaceWatcher(rootPath);
                } catch (err: any) {
                    const errMsg = err?.message || String(err);
                    console.error('[useProjectStore] syncFromDisk error:', err);
                    toast.error(`Workspace sync failed: ${errMsg}`);
                    set({ isSyncing: false });
                } finally {
                    set({ isSyncing: false });
                }
            },

            loadFileContentFromDisk: async (path) => {
                const activeId = get().activeProjectId;
                if (!activeId) return '';
                const proj = get().projects[activeId];
                if (!proj || !proj.rootPath) return '';

                // P2: Bypass heavy Base64 disk reads for media/binary files (videos, images, audio, pdf)
                if (isMediaFileExt(path)) {
                    set({ isLoadingFile: false });
                    return '';
                }

                set({ isLoadingFile: true });
                try {
                    const content = await readFileFromDisk(proj.rootPath, path);
                    set((state) => {
                        const curProj = state.projects[activeId];
                        if (state.activeProjectId !== activeId || curProj?.rootPath !== proj.rootPath || !curProj?.files[path] || curProj.files[path].isModified || curProj.files[path] !== proj.files[path]) return { isLoadingFile: false };

                        return {
                            isLoadingFile: false,
                            projects: {
                                ...state.projects,
                                [activeId]: {
                                    ...curProj,
                                    files: {
                                        ...curProj.files,
                                        [path]: diskRevision(curProj.files[path], content)
                                    }
                                }
                            }
                        };
                    });
                    return content;
                } catch (err: any) {
                    const errMsg = err?.message || String(err);
                    console.error('[useProjectStore] loadFileContentFromDisk error:', err);
                    toast.error(`Failed to load file: ${errMsg}`);
                    set({ isLoadingFile: false });
                    return '';
                } finally {
                    set({ isLoadingFile: false });
                }
            },

            openWorkspace: (projectId) => {
                const activeId = projectId || get().activeProjectId;
                if (activeId && get().projects[activeId]) {
                    set({
                        isWorkspaceOpen: true,
                        activeProjectId: activeId
                    });
                    get().syncFromDisk(activeId);
                } else {
                    set({ isWorkspaceOpen: true });
                }
            },

            closeWorkspace: () => {
                if (unlistenWatcher) {
                    unlistenWatcher();
                    unlistenWatcher = null;
                }
                stopFsWatcher().catch(() => {});
                set({ isWorkspaceOpen: false, activeProjectId: null });
            },

            getActiveProject: () => {
                const { activeProjectId, projects } = get();
                return activeProjectId ? projects[activeProjectId] || null : null;
            },

            getActiveFile: () => {
                const proj = get().getActiveProject();
                if (!proj || !proj.activeFilePath) return null;
                return proj.files[proj.activeFilePath] || null;
            }
        })
);
