import { Spinner } from '../feedback/Spinner';

/** The App chat's waiting row: the dots Spinner and a status label until the first token arrives. */
export function WaitingIndicator({ label }: { label?: string }) {
    return (
        <div className="flex items-center gap-1.5 py-sm px-xs text-[var(--text-muted)]">
            <Spinner variant="dots" className="text-[var(--accent-color)]" aria-label={label || 'Waiting for response'} />
            <span className="ml-sm text-sm">{label || 'Waiting for response'}</span>
        </div>
    );
}
