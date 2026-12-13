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

/**
 * Formats a duration in milliseconds into a dynamic human-friendly unit:
 * - < 1000ms: 'XXXms' (e.g. 795ms)
 * - < 60s: 'X.Xs' or 'Xs' (e.g. 1.8s, 2s)
 * - < 60m: 'Xm Ys' (e.g. 1m 24s)
 * - >= 60m: 'Xh Ym' (e.g. 1h 12m)
 */
export function formatDuration(ms?: number): string {
    if (ms === undefined || ms === null || isNaN(ms)) return 'Completed';
    const rounded = Math.round(ms);
    if (rounded < 1000) {
        return `${rounded}ms`;
    }
    if (rounded < 60000) {
        const sec = (ms / 1000).toFixed(1);
        return `${sec.endsWith('.0') ? sec.slice(0, -2) : sec}s`;
    }
    if (rounded < 3600000) {
        const m = Math.floor(rounded / 60000);
        const s = Math.floor((rounded % 60000) / 1000);
        return s > 0 ? `${m}m ${s}s` : `${m}m`;
    }
    const h = Math.floor(rounded / 3600000);
    const m = Math.floor((rounded % 3600000) / 60000);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
}
