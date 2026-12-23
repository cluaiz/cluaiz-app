import { useCallback, useState } from 'react';

/** What was typed on a page that is not saved yet, by page: it is there again after going away and back, until the App is closed */
const kept = new Map<string, object>();

export function useDraft<T extends object>(key: string, empty: T, keep: (now: T) => T = now => now) {
    const [draft, setDraft] = useState<T>(() => ({ ...empty, ...kept.get(key) }));
    const set = useCallback((part: Partial<T> | ((now: T) => Partial<T>)) => setDraft(now => {
        const next = { ...now, ...(typeof part === 'function' ? part(now) : part) };
        kept.set(key, keep(next));
        return next;
    }), [key]); // eslint-disable-line react-hooks/exhaustive-deps
    const drop = useCallback(() => void kept.delete(key), [key]);
    return { draft, set, drop };
}
