import { Button } from '@cluaiz/ui/button';
import { ArrowLeft } from '@cluaiz/ui/icon';

/** Back as the arrow only: no box behind it, a small hit area, brighter on hover, and the arrow fades in place
 * (it never moves) while the pointer is on it */
export function BackButton({ onClick, label = 'Back' }: { onClick: () => void; label?: string }) {
    return <Button variant="bare" type="button" onClick={onClick} aria-label={label}
        className="group/back -ml-1 flex shrink-0 cursor-pointer items-center justify-center p-1 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] focus-visible:text-[var(--text-primary)]">
        <ArrowLeft size="sm" isAnimated={false} className="group-hover/back:animate-pulse" />
    </Button>;
}
