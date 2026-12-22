export function formatMediaTime(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    return `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;
}

/** Minimal thin media track shared by AudioPreview and VideoPreview. */
export function MediaBar({ value, max, step, onChange, label, className = '' }: {
    value: number; max: number; step: number; onChange: (value: number) => void; label: string; className?: string;
}) {
    const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
    return (
        <div className={`group/bar relative flex h-4 min-w-0 items-center ${className}`}>
            <div className="h-1 w-full overflow-hidden rounded-[var(--radius-full)] bg-[var(--border-color)]">
                <div className="h-full bg-[var(--text-primary)]" style={{ width: `${percent}%` }} />
            </div>
            <div
                className="pointer-events-none absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-[var(--radius-full)] bg-[var(--text-primary)] opacity-0 transition-opacity group-hover/bar:opacity-100 group-focus-within/bar:opacity-100"
                style={{ left: `${percent}%` }}
            />
            <input
                type="range"
                min={0}
                max={max || 0}
                step={step}
                value={Math.min(value, max || 0)}
                disabled={!max}
                onChange={(event) => onChange(Number(event.target.value))}
                aria-label={label}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
            />
        </div>
    );
}
