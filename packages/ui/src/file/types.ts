import type { ReactNode } from 'react';

export interface MediaResolver {
    resolveSync?: (rootPath: string | undefined, filePath: string, content?: string) => string;
    resolve?: (rootPath: string | undefined, filePath: string, content?: string) => Promise<string>;
}

/**
 * Shared header and window options available on every @cluaiz/preview viewer.
 * Keep headers strictly h-10 (40px) with --control-h-xs (28px) controls.
 */
export interface PreviewHeaderOptions {
    /** Show the unified 40px top header bar. Default: true (false when legacy hideHeader is true). */
    showHeader?: boolean;
    /** Legacy alias for showHeader={false}. */
    hideHeader?: boolean;
    /** Override the title displayed in the header (defaults to fileName). */
    headerTitle?: string;
    /** Optional metadata shown beside the title (dimensions, extension, badge). */
    headerMeta?: ReactNode;
    /** Custom content slot rendered on the left side beside title/meta. */
    headerLeft?: ReactNode;
    /** Custom button/action slot rendered on the right side before window controls. */
    headerActions?: ReactNode;
    /** Show Fullscreen expand/restore toggle (supports Escape to exit). Default: true. */
    showFullscreen?: boolean;
    /** Show Popup button to open the preview in a modal Dialog. Default: false. */
    showPopup?: boolean;
    /** Mount directly in the SDK popup when an inline block already renders its own preview. */
    onPopupClose?: () => void;
    /** Show Download button (static icon, no animation). Default: false. */
    showDownload?: boolean;
    /** Custom download handler (overrides built-in browser download). */
    onDownload?: () => void;
    /** Custom popup handler (overrides built-in Dialog modal). */
    onOpenPopup?: () => void;
}

export function defaultResolveMediaSync(_rootPath: string | undefined, filePath: string, content?: string): string {
    const raw = content?.trim() || '';
    if (/^(data:|blob:|https?:\/\/)/i.test(raw)) return raw;
    if (/^(data:|blob:|https?:\/\/)/i.test(filePath)) return filePath;
    return '';
}

export async function defaultResolveMedia(rootPath: string | undefined, filePath: string, content?: string): Promise<string> {
    return defaultResolveMediaSync(rootPath, filePath, content);
}

/** Triggers a safe client-side download for a URL or raw text content. */
export function triggerPreviewDownload(fileName: string, url?: string, textContent?: string, mimeType = 'text/plain;charset=utf-8'): void {
    const targetUrl = url || '';
    if (targetUrl) {
        const link = document.createElement('a');
        link.href = targetUrl;
        link.download = fileName;
        link.rel = 'noopener';
        document.body.appendChild(link);
        link.click();
        link.remove();
        return;
    }
    if (textContent === undefined) return;
    const blob = new Blob([textContent], { type: mimeType });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
