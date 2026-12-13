import { useEffect, useState } from 'react';
import { TypingDots } from '../feedback/TypingDots';

export interface WaitingIndicatorProps {
    /** Status text; the App passes the Engine's stage ("Loading model", "Processing prompt"). */
    label?: string;
    /** Show the bouncing dots before the text. */
    dots?: boolean;
    /** Dot size as Tailwind width and height classes. */
    dotSize?: string;
    /** Show the seconds waited so far after the text ("· 4s"). */
    showTimer?: boolean;
}

/** The App chat's waiting row: bouncing dots and a status label until the first token arrives. */
export function WaitingIndicator({ label, dots = true, dotSize, showTimer = false }: WaitingIndicatorProps) {
    const [seconds, setSeconds] = useState(0);
    useEffect(() => {
        if (!showTimer) return;
        const started = Date.now();
        setSeconds(0);
        const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
        return () => clearInterval(timer);
    }, [showTimer]);

    return (
        <div className="flex items-center gap-1.5 py-sm px-xs text-[var(--text-muted)]">
            {dots && <TypingDots className="gap-1.5" size={dotSize} />}
            <span role="status" className={`${dots ? 'ml-sm ' : ''}text-sm`}>
                {label || 'Waiting for response'}
                {showTimer && <span className="tabular-nums"> · {seconds}s</span>}
            </span>
        </div>
    );
}
