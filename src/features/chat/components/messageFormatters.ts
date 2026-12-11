/** Formats byte counts into human-readable B/KB/MB/GB strings. */
export function formatBytes(bytes?: number | null): string {
    if (!bytes || bytes === 0) return '';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

/** Converts an emoji string into underscore-joined hex codepoints for Lottie lookup. */
export const getEmojiCodepoint = (emoji: string) => {
    return [...emoji]
        .map(char => char.codePointAt(0)?.toString(16))
        .filter(Boolean)
        .join('_');
};

/** Formats a message timestamp string as HH:mm. */
export const formatDisplayTime = (time?: string): string => {
    if (!time) return '';
    if (time.includes('T')) {
        const d = new Date(time);
        if (!isNaN(d.getTime())) {
            return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        }
    }
    const clean = time.split('.')[0].split('+')[0].trim();
    const parts = clean.split(':');
    if (parts.length >= 2) {
        return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`;
    }
    return clean;
};

/** Formats thinking duration in seconds with concise decimal precision. */
export const formatSecondsOnly = (val?: string | number): string => {
    if (val === undefined || val === null || val === '') return '';
    const num = typeof val === 'number' ? val : parseFloat(String(val));
    if (isNaN(num) || num < 0) return '';
    if (num === 0) return '0';
    if (num < 1) {
        const formatted = num.toFixed(2);
        return formatted.endsWith('0') ? num.toFixed(1) : formatted;
    }
    return (num % 1 === 0 || num >= 10) ? String(Math.round(num)) : num.toFixed(1);
};
