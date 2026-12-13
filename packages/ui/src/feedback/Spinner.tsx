import React from 'react';
import { Loader2 } from 'lucide-react';
import { useReducedMotion } from '../motion/useReducedMotion';

/**
 * The one loading sign. `ring` is a turning ring (icon token sizes); `dots` is three dots bouncing one after
 * another, the chat's waiting sign. Colour comes from the parent text colour (currentColor) in both.
 * It is a status region: screen readers announce `aria-label` ("Loading" by default).
 */
export interface SpinnerProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'role' | 'children'> {
    /** Icon token size: xs = --icon-xs, sm = --icon-sm, md = --icon-md, lg = --icon-lg. Default: md. */
    size?: 'xs' | 'sm' | 'md' | 'lg';
    /** ring: a turning ring. dots: three bouncing dots. Default: ring. */
    variant?: 'ring' | 'dots';
}

// Dot diameter and gap per size for the dots variant (md is the chat's waiting row).
const dotTokens: Record<NonNullable<SpinnerProps['size']>, [string, string]> = {
    xs: ['4px', '2px'],
    sm: ['6px', '4px'],
    md: ['8px', '6px'],
    lg: ['10px', '8px'],
};

const sizeTokens: Record<NonNullable<SpinnerProps['size']>, string> = {
    xs: 'var(--icon-xs)',
    sm: 'var(--icon-sm)',
    md: 'var(--icon-md)',
    lg: 'var(--icon-lg)'
};

export const Spinner = React.forwardRef<HTMLSpanElement, SpinnerProps>(
    ({ size = 'md', variant = 'ring', className = '', 'aria-label': ariaLabel = 'Loading', ...props }, ref) => {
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
                {variant === 'dots' ? (
                    <span aria-hidden="true" className="inline-flex items-center" style={{ gap: dotTokens[size][1] }}>
                        {[0, 150, 300].map(delay => (
                            <span
                                key={delay}
                                className={`rounded-[var(--radius-full)] bg-current ${reduceMotion ? '' : 'animate-bounce'}`}
                                style={{ width: dotTokens[size][0], height: dotTokens[size][0], animationDelay: `${delay}ms` }}
                            />
                        ))}
                    </span>
                ) : <Loader2
                    aria-hidden="true"
                    className={reduceMotion ? undefined : 'animate-spin'}
                    style={{ width: iconSize, height: iconSize, color: 'currentColor' }}
                />}
            </span>
        );
    }
);

Spinner.displayName = "Spinner";
