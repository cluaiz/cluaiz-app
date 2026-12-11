/** Last segment of a slash or backslash path. */
export function extractBaseName(pathStr: string): string {
    if (!pathStr) return '';
    const clean = pathStr.replace(/\\/g, '/').replace(/\/+$/, '');
    const parts = clean.split('/').filter(Boolean);
    return parts.length > 0 ? parts[parts.length - 1] : pathStr;
}

/** Lower-case extension of a file name, or undefined when it has none. */
export function getFileExtension(name?: string): string | undefined {
    if (!name || !name.includes('.')) return undefined;
    const parts = name.split('.');
    return parts.pop()?.toLowerCase();
}
