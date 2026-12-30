import { normalizeLanguage } from '@cluaiz/ui/code';
import { projectsApi } from '../../api/engine/projects/projects.api';
import { toast } from '@cluaiz/ui/feedback';
import {
    readDiskFileFast,
    writeDiskFileFast,
    listDiskDirFast,
    deleteDiskPathFast,
    renameDiskPathFast,
    copyDiskPathFast,
    createDirFast,
} from '../../core/engineBridge';
import { toSniffedDataUri, fixDataUriMime } from '../../utils/mimeSniffer';
import { isMediaOrBinaryFile } from '../../utils/mediaResolver';

export const detectLanguageFromPath = (path: string): string => {
    const fileName = (path.split(/[\\/]/).pop() || '').toLowerCase();
    if (fileName === 'dockerfile' || fileName.startsWith('dockerfile.')) return 'dockerfile';
    if (fileName === 'makefile' || fileName.startsWith('makefile.')) return 'shell';
    if (fileName === '.env' || fileName.startsWith('.env.')) return 'ini';
    if (fileName === '.gitignore' || fileName === '.dockerignore' || fileName === '.npmignore' || fileName === '.prettierignore' || fileName === '.eslintignore' || fileName === '.gitattributes' || fileName === '.editorconfig' || fileName === '.npmrc') {
        return 'ini';
    }
    const dot = fileName.lastIndexOf('.');
    const ext = dot >= 0 ? fileName.slice(dot + 1) : fileName;
    return normalizeLanguage(ext);
};

export const isWindowsEnv = () =>
    typeof navigator !== 'undefined' && (navigator.userAgent.includes('Windows') || navigator.platform?.startsWith('Win'));

export const isMediaFileExt = (filePath: string): boolean => isMediaOrBinaryFile(filePath);

export interface DiskItem {
    path: string;
    name: string;
    isFolder: boolean;
    length: number;
    modified: string;
}

export const pickFolderFromOS = async (): Promise<string> => {
    try {
        const folder = await projectsApi.pickFolder();
        return folder ? folder.trim() : '';
    } catch (err: any) {
        console.error('[useProjectStore] pickFolderFromOS error:', err);
        const msg = String(err?.message || err);
        if (!msg.includes('404') && !msg.includes('AbortError') && !msg.includes('cancelled')) {
            toast.error(`Folder picker error: ${msg}`);
        }
        return '';
    }
};

export const syncFileToDisk = async (rootPath: string | undefined, filePath: string, content: string): Promise<boolean> => {
    if (!rootPath || !filePath) return false;
    try {
        const isWin = isWindowsEnv();
        const normRoot = isWin ? rootPath.replace(/\//g, '\\').replace(/\\+$/, '') : rootPath.replace(/\/+$/, '');
        const normFile = isWin ? filePath.replace(/\//g, '\\').replace(/^\\+/, '') : filePath.replace(/^\/+/, '');
        return await writeDiskFileFast(`${normRoot}${isWin ? '\\' : '/'}${normFile}`, content);
    } catch { return false; }
};

export const readFileFromDisk = async (rootPath: string | undefined, filePath: string): Promise<string> => {
    if (!rootPath || !filePath) return '';
    try {
        const isWin = isWindowsEnv();
        const normRoot = isWin ? rootPath.replace(/\//g, '\\').replace(/\\+$/, '') : rootPath.replace(/\/+$/, '');
        const normFile = isWin ? filePath.replace(/\//g, '\\').replace(/^\\+/, '') : filePath.replace(/^\/+/, '');
        const isAbsolute = isWin ? /^[a-zA-Z]:[\\/]/.test(filePath) : filePath.startsWith('/');
        const fullPath = isAbsolute ? (isWin ? filePath.replace(/\//g, '\\') : filePath) : `${normRoot}${isWin ? '\\' : '/'}${normFile}`;
        const ext = filePath.split('.').pop()?.toLowerCase() || '';
        const isMedia = isMediaOrBinaryFile(filePath);
        const content = await readDiskFileFast(fullPath, isMedia);
        if (isMedia && content) {
            if (content.startsWith('__BASE64__:') || (!content.startsWith('data:') && !content.startsWith('http') && !content.startsWith('blob:'))) {
                return toSniffedDataUri(content, ext);
            }
            if (content.startsWith('data:')) return fixDataUriMime(content, ext);
        }
        if (content.includes('The filename, directory name, or volume label syntax is incorrect') ||
            content.includes('#< CLIXML') || content.includes("Continue = 'SilentlyContinue'")) {
            return '';
        }
        return content;
    } catch (err: any) {
        console.error('[useProjectStore] readFileFromDisk error:', err);
        throw err;
    }
};

export const listFilesFromDisk = async (
    targetDir: string | undefined,
    rootPath?: string,
    recursive: boolean = false,
    onPartial?: () => void
): Promise<DiskItem[]> => {
    if (!targetDir) return [];
    try {
        const root = rootPath || targetDir;
        const items = await listDiskDirFast(targetDir, root, recursive, onPartial);
        if (items && items.length > 0) {
            return items.map(item => ({
                path: item.path,
                name: item.name,
                isFolder: item.isFolder ?? item.is_folder ?? false,
                length: item.length || 0,
                modified: item.modified || ''
            }));
        }
        return [];
    } catch (err) {
        console.error('[useProjectStore] listFilesFromDisk error:', err);
        throw err;
    }
};

export const deleteFileFromDisk = async (rootPath: string | undefined, filePath: string): Promise<boolean> => {
    if (!rootPath || !filePath) return false;
    try {
        const fullPath = `${rootPath}/${filePath}`.replace(/\\/g, '/');
        return await deleteDiskPathFast(fullPath);
    } catch { return false; }
};

export const renameFileOnDisk = async (rootPath: string | undefined, oldPath: string, newPath: string): Promise<boolean> => {
    if (!rootPath || !oldPath || !newPath) return false;
    try {
        const oldFull = `${rootPath}/${oldPath}`.replace(/\\/g, '/');
        const newFull = `${rootPath}/${newPath}`.replace(/\\/g, '/');
        return await renameDiskPathFast(oldFull, newFull);
    } catch { return false; }
};

export const copyFileOnDisk = async (rootPath: string | undefined, srcPath: string, destPath: string): Promise<boolean> => {
    if (!rootPath || !srcPath || !destPath) return false;
    try {
        const srcFull = `${rootPath}/${srcPath}`.replace(/\\/g, '/');
        const destFull = `${rootPath}/${destPath}`.replace(/\\/g, '/');
        return await copyDiskPathFast(srcFull, destFull);
    } catch { return false; }
};

export const createFolderOnDisk = async (rootPath: string | undefined, folderPath: string): Promise<boolean> => {
    if (!rootPath || !folderPath) return false;
    try {
        const fullDir = `${rootPath}/${folderPath}`.replace(/\\/g, '/');
        return await createDirFast(fullDir);
    } catch { return false; }
};
