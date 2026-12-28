import { useEffect, useState } from 'react';
import { CepError } from '../../api/client/cep';
import { ApiError } from '../../api/client/errors';

/** `missing`: this Engine does not have the method. `offline`: nothing answers at its address. */
type Result<T> = { data?: T; error?: string; missing?: boolean; offline?: boolean };

export function profileError(error: unknown): string {
    return error instanceof Error ? error.message : 'The request failed.';
}

/** `keep`: while the same data is read again, the last answer stays on the page */
export function useProfileQuery<T>(read: (signal: AbortSignal) => Promise<T>, revision: number, keep = false): Result<T> {
    const [result, setResult] = useState<{ read: typeof read; revision: number; value: Result<T> }>();
    useEffect(() => {
        const request = new AbortController();
        const finish = (value: Result<T>) => {
            if (!request.signal.aborted) setResult({ read, revision, value });
        };
        void read(request.signal).then(data => finish({ data }), error => finish({
            error: profileError(error),
            missing: error instanceof CepError && error.code === -32601,
            offline: error instanceof ApiError && error.statusText === 'OFFLINE',
        }));
        return () => request.abort();
    }, [read, revision]);
    return result?.read === read && (keep || result.revision === revision) ? result.value : {};
}
