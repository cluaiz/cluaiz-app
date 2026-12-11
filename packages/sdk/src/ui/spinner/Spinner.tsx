import React from 'react';
import { Loader2 } from 'lucide-react';
import { useReducedMotion } from '../../motion/useReducedMotion';

/**
 * A loading spinner. Size comes from the icon tokens, colour from the parent text colour (currentColor).
 * It is a status region: screen readers announce `aria-label` ("Loading" by default).
 */
export interface SpinnerProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'role' | 'children'> {
    /** Icon token size: xs = --icon-xs, sm = --icon-sm, md = --icon-md, lg = --icon-lg. Default: md. */
    size?: 'xs' | 'sm' | 'md' | 'lg';
}

const sizeTokens: Record<NonNullable<SpinnerProps['size']>, string> = {
    xs: 'var(--icon-xs)',
    sm: 'var(--icon-sm)',
    md: 'var(--icon-md)',
    lg: 'var(--icon-lg)'
};

export const Spinner = React.forwardRef<HTMLSpanElement, SpinnerProps>(
    ({ size = 'md', className = '', 'aria-label': ariaLabel = 'Loading', ...props }, ref) => {
        // With Reduce motion on, the icon stays still; the status role and label still say it is loading.
        const reduceMotion = useReducedMotion();
        const iconSize = sizeTokens[size];
        return (
            <span
                {...props}
                ref={ref}
                role="status"
                aria-label={ariaLabel}
                className={`inline-flex items-center justify-center shrink-0 ${className}`}
            >
                <Loader2
                    aria-hidden="true"
                    className={reduceMotion ? undefined : 'animate-spin'}
                    style={{ width: iconSize, height: iconSize, color: 'currentColor' }}
                />
            </span>
        );
    }
);

Spinner.displayName = "Spinner";
