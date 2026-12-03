import { fsApi } from '../../../api/engine/fs';
import type { DiskItemDto } from '../../../api/engine/fs/fs.types';

/**
 * A project in Work can be a real folder on disk. Every read and write goes through the Engine's filesystem
 * methods (fs.list / fs.read / fs.write / fs.mkdir / fs.rename / fs.delete), so the Engine's allowed roots and
 * approvals decide what the App may touch; nothing here bypasses them.
 */
export type DiskEntry = DiskItemDto;

/** Joins with the separator the path already uses (the Engine runs on the user's OS, Windows or not) */
export function joinPath(base: string, ...parts: string[]): string {
    const sep = base.includes('\\') && !base.includes('/') ? '\\' : '/';
    return [base.replace(/[\\/]+$/, ''), ...parts.map((p) => p.replace(/^[\\/]+|[\\/]+$/g, ''))].filter(Boolean).join(sep);
}

export const baseName = (path: string) => path.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || path;

/** Folders first, then files; each by name */
export async function listFolder(path: string): Promise<DiskEntry[]> {
    const { items } = await fsApi.listDir({ dir_path: path, root_path: path });
    // fs.list returns paths relative to root, including for directories outside the active workspace.
    return items.map((item) => ({ ...item, path: joinPath(path, item.name) }))
        .sort((a, b) => (a.isFolder === b.isFolder ? a.name.localeCompare(b.name) : a.isFolder ? -1 : 1));
}

export async function workspaceRoot(): Promise<string> {
    return (await fsApi.getWorkspace()).workspace;
}

const MIME: Record<string, string> = {
    pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml',
};
export const extOf = (name: string) => (name.includes('.') ? name.split('.').pop()!.toLowerCase() : '');
export const isTextName = (name: string) => /\.(md|txt|csv|json|ya?ml|xml|log|ini|toml|ts|tsx|js|jsx|py|rs|go|java|c|cpp|h|css|html|sh|bat|ps1)$/i.test(name);
export const isPreviewable = (name: string) => Boolean(MIME[extOf(name)]);

export async function readText(path: string, signal?: AbortSignal): Promise<string> {
    return (await fsApi.readFile({ path }, signal)).content;
}

export async function readBlob(path: string, signal?: AbortSignal): Promise<Blob> {
    const { content } = await fsApi.readFile({ path, is_binary: true }, signal);
    const bytes = Uint8Array.from(atob(content), (c) => c.charCodeAt(0));
    return new Blob([bytes], { type: MIME[extOf(path)] || 'application/octet-stream' });
}

export const writeText = (path: string, text: string) => fsApi.writeFile({ path, content: text });

export async function writeUpload(path: string, file: Blob): Promise<void> {
    const buffer = new Uint8Array(await file.arrayBuffer());
    let binary = '';
    for (let i = 0; i < buffer.length; i += 0x8000) binary += String.fromCharCode(...buffer.subarray(i, i + 0x8000));
    await fsApi.writeFile({ path, content: btoa(binary), is_binary: true });
}

export const makeFolder = (path: string) => fsApi.createDir({ path });
export const removePath = (path: string) => fsApi.deletePath({ path });
export const renamePath = (from: string, to: string) => fsApi.renamePath({ old_path: from, new_path: to });

/** A message a person can read, from an Engine error (a refused root, a missing folder, a denied approval) */
export const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));
