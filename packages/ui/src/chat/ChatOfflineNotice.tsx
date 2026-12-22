import { RotateCw } from '../icon/lucide';
import { Button } from '../button';

export interface ChatOfflineNoticeProps {
    /** Connecting now: the spinner turns and Retry is off. */
    loading?: boolean;
    /** Why the last try failed; default "Cluaiz Engine is offline...". */
    message?: string | null;
    onRetry?(): void;
}

/** The line in the composer while the Engine is offline: status text and a Retry button. */
export function ChatOfflineNotice({ loading = false, message, onRetry }: ChatOfflineNoticeProps) {
    return (
        <div className="flex items-center gap-xs text-base font-medium text-[var(--text-muted)]">
            <span role="status" aria-live="polite" className="min-w-0 break-words">
                {loading ? 'Connecting to Cluaiz Engine...' : (message ?? 'Cluaiz Engine is offline...')}
            </span>
            <Button type="button" variant="ghost" size="icon" onClick={onRetry} disabled={loading}
                className="h-6 w-6 shrink-0" title="Retry Engine connection" aria-label="Retry Engine connection" aria-busy={loading}>
                <RotateCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </Button>
        </div>
    );
}
