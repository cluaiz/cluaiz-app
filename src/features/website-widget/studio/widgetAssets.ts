import { useEffect, useState } from 'react';
import { fsApi } from '../../../api/engine/fs';
import { joinPath } from '../../notebook/disk/diskApi';

/**
 * In-memory cache mapping relative asset paths (e.g. "assets/logo-1a2b3c4d.png")
 * to live Blob Object URLs for rendering inside the App without storing base64 in widget.json.
 */
const urlCache = new Map<string, string>();
const listeners = new Set<() => void>();

function notify() {
    listeners.forEach(fn => fn());
}

export function subscribeWidgetAssets(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

const MIME_BY_EXT: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
    svg: 'image/svg+xml',
};

const EXT_BY_MIME: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/svg+xml': 'svg',
};

function shortHash(str: string): string {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
}

function bytesToBase64(bytes: Uint8Array): string {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
}

export function isRelativeAssetPath(value: string | undefined): value is string {
    return typeof value === 'string' && value.startsWith('assets/') && !value.includes('..');
}

export function isDataImageUrl(value: string | undefined): value is string {
    return typeof value === 'string' && /^data:image\/[a-zA-Z0-9+.-]+;base64,/.test(value);
}

let serverPictures: { base: string; names: string[] } | null = null;
/** Where the server shows the pictures of the widget, for those that are not on this computer */
export function setServerPictures(next: { base: string; names: string[] } | null): void {
    serverPictures = next;
    notify();
}

function extFromPath(relPath: string): string {
    const idx = relPath.lastIndexOf('.');
    return idx >= 0 ? relPath.slice(idx + 1).toLowerCase() : 'png';
}

export function resolveWidgetAssetUrl(value: string | undefined): string {
    if (!value) return '';
    if (isRelativeAssetPath(value)) {
        return urlCache.get(value) ?? (serverPictures?.names.includes(value) ? serverPictures.base + encodeURIComponent(value.slice('assets/'.length)) : '');
    }
    return value;
}

/** Reactive hook: resolves relative `assets/...` paths from the in-memory Blob URL cache. */
export function useResolvedAssetUrl(value: string | undefined): string {
    const [, setTick] = useState(0);
    useEffect(() => subscribeWidgetAssets(() => setTick(t => t + 1)), []);
    return resolveWidgetAssetUrl(value);
}

async function ensureDir(dir: string): Promise<void> {
    try {
        await fsApi.createDir({ path: dir });
    } catch {
        /* directory may already exist */
    }
}

export async function saveDataUrlAsAsset(baseDir: string, prefix: string, dataUrl: string): Promise<string> {
    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,([\s\S]+)$/);
    if (!match) throw new Error('Invalid image data format.');
    const mime = match[1].toLowerCase();
    const b64 = match[2].replace(/\s+/g, '');
    const ext = EXT_BY_MIME[mime] ?? 'png';
    const fileName = `${prefix}-${shortHash(b64)}.${ext}`;
    const relPath = `assets/${fileName}`;
    const assetsDir = joinPath(baseDir, 'assets');
    await ensureDir(assetsDir);
    await fsApi.writeFile({ path: joinPath(baseDir, relPath), content: b64, is_binary: true });

    const bytes = base64ToBytes(b64);
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mime });
    const prev = urlCache.get(relPath);
    if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
    urlCache.set(relPath, URL.createObjectURL(blob));
    notify();
    return relPath;
}

export async function saveImageFileAsAsset(baseDir: string, prefix: string, file: File): Promise<string> {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const b64 = bytesToBase64(bytes);
    const mime = file.type || 'image/png';
    const ext = EXT_BY_MIME[mime.toLowerCase()] ?? (file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : 'png');
    const fileName = `${prefix}-${shortHash(b64)}.${ext}`;
    const relPath = `assets/${fileName}`;
    const assetsDir = joinPath(baseDir, 'assets');
    await ensureDir(assetsDir);
    await fsApi.writeFile({ path: joinPath(baseDir, relPath), content: b64, is_binary: true });

    const prev = urlCache.get(relPath);
    if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
    urlCache.set(relPath, URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: mime })));
    notify();
    return relPath;
}

export async function loadWidgetAssetIntoCache(baseDir: string, relPath: string): Promise<string> {
    if (!isRelativeAssetPath(relPath)) return relPath;
    const cached = urlCache.get(relPath);
    if (cached) return cached;
    try {
        const res = await fsApi.readFile({ path: joinPath(baseDir, relPath), is_binary: true });
        const bytes = base64ToBytes(res.content);
        const mime = MIME_BY_EXT[extFromPath(relPath)] ?? 'image/png';
        const objectUrl = URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: mime }));
        urlCache.set(relPath, objectUrl);
        notify();
        return objectUrl;
    } catch {
        return '';
    }
}

/** The pictures as the server takes them. One that cannot be read is left out: the server then names it. */
export async function readAssetsAsData(baseDir: string, names: string[]): Promise<Record<string, string>> {
    const read = await Promise.all(names.map(async name => {
        const mime = MIME_BY_EXT[extFromPath(name)];
        if (!mime) return null;
        try {
            const file = await fsApi.readFile({ path: joinPath(baseDir, name), is_binary: true });
            return [name, `data:${mime};base64,${file.content.replace(/\s+/g, '')}`] as const;
        } catch { return null; }
    }));
    return Object.fromEntries(read.filter(one => one !== null));
}
