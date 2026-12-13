import { TypingDots } from '../feedback/TypingDots';

/** The App chat's waiting row: bouncing dots and a status label until the first token arrives. */
export function WaitingIndicator({ label }: { label?: string }) {
    return (
        <div className="flex items-center gap-1.5 py-sm px-xs text-[var(--text-muted)]">
            <TypingDots className="gap-1.5" />
            <span role="status" className="ml-sm text-sm">{label || 'Waiting for response'}</span>
        </div>
    );
}
