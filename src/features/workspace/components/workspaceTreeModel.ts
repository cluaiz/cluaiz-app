import type { MutableRefObject } from 'react';
import type { FileTreeNode, ProjectFile } from '../types';

export interface WorkspaceFileTreeProps {
    expandedPaths?: MutableRefObject<string[]>;
    files: Record<string, ProjectFile>;
    folders?: string[];
    activeFilePath: string;
    workspaceName?: string;
    rootPath?: string;
    onSelectFile: (path: string, lineNumber?: number) => void;
    onCreateFile?: (path: string) => void;
    onCreateFolder?: (folderPath: string) => void;
    onDeleteFile?: (path: string) => void;
    onRenameFile?: (oldPath: string, newPath: string) => void;
    onCopyFile?: (srcPath: string, destPath: string) => void;
    onDownloadFile?: (path: string) => void;
    onOpenTerminal?: (path: string, type: 'folder' | 'file' | 'root') => void;
    onRefresh?: () => void;
    isSyncing?: boolean;
}

export const getFileExtension = (name?: string): string | undefined => {
    if (!name || !name.includes('.')) return undefined;
    return name.split('.').pop()?.toLowerCase();
};

export function buildFileTree(files: Record<string, ProjectFile>, folders: string[] = []): FileTreeNode[] {
    const rootNodes: FileTreeNode[] = [];
    const folderMap = new Map<string, FileTreeNode>();

    const ensureFolder = (folderPath: string): FileTreeNode => {
        const norm = folderPath.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
        if (folderMap.has(norm)) return folderMap.get(norm)!;
        const parts = norm.split('/').filter(Boolean);
        let curr = '', parentNode: FileTreeNode | null = null;
        for (let i = 0; i < parts.length; i++) {
            const part = parts[i], prev = curr;
            curr = curr ? `${curr}/${part}` : part;
            if (!folderMap.has(curr)) {
                const node: FileTreeNode = { id: curr, name: part, path: curr, isFolder: true, children: [] };
                folderMap.set(curr, node);
                if (prev && folderMap.has(prev)) folderMap.get(prev)!.children!.push(node);
                else if (!prev) rootNodes.push(node);
            }
            parentNode = folderMap.get(curr)!;
        }
        return parentNode!;
    };

    for (const f of folders) { if (f) ensureFolder(f); }

    for (const rawFilePath of Object.keys(files).sort()) {
        const filePath = rawFilePath.replace(/\\/g, '/');
        const parts = filePath.split('/').filter(Boolean);
        if (!parts.length) continue;
        const fileName = parts[parts.length - 1];
        const dirPath = parts.slice(0, -1).join('/');
        const fileNode: FileTreeNode = { id: filePath, name: fileName, path: filePath, isFolder: false, extension: fileName.split('.').pop()?.toLowerCase() };
        if (dirPath) ensureFolder(dirPath).children!.push(fileNode);
        else rootNodes.push(fileNode);
    }

    const sortNodes = (nodes: FileTreeNode[]) => {
        nodes.sort((a, b) => a.isFolder === b.isFolder ? a.name.localeCompare(b.name) : a.isFolder ? -1 : 1);
        for (const n of nodes) { if (n.children?.length) sortNodes(n.children); }
    };
    sortNodes(rootNodes);
    return rootNodes;
}
