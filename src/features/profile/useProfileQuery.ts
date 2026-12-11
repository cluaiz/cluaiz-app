import { useEffect, useState } from 'react';

type Result<T> = { data?: T; error?: string };

export function profileError(error: unknown): string {
    return error instanceof Error ? error.message : 'The request failed.';
}

export function useProfileQuery<T>(read: (signal: AbortSignal) => Promise<T>, revision: number): Result<T> {
    const [result, setResult] = useState<{ read: typeof read; revision: number; value: Result<T> }>();
    useEffect(() => {
        const request = new AbortController();
        const finish = (value: Result<T>) => {
            if (!request.signal.aborted) setResult({ read, revision, value });
        };
        void read(request.signal).then(data => finish({ data }), error => finish({ error: profileError(error) }));
        return () => request.abort();
    }, [read, revision]);
    return result?.read === read && result.revision === revision ? result.value : {};
}
