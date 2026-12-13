import React from 'react';

/**
 * A small, non-interactive label: a status, a count, a category. The look is the `ui-badge` rules in
 * packages/ui/src/theme/tokens.css (FOUNDATION.md section 12).
 *
 * - `tone` says what it means: neutral (default), accent, success, warning, danger, info. Each tone is one
 *   colour (the accent or a `--status-*` colour), so two badges of different tones never look alike.
 * - `variant` says how loud it is: soft (default, a 14% tint of the tone with the tone as text), solid (the
 *   tone as fill), outline (a tone-coloured edge on no fill).
 * - `size`: sm (16px, `--text-2xs`) or md (20px, `--text-xs`, default).
 * - `icon` goes before the label at the size's icon step; `dot` draws a status dot instead.
 */
export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';
export type BadgeVariant = 'soft' | 'solid' | 'outline';
export type BadgeSize = 'sm' | 'md';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
    tone?: BadgeTone;
    variant?: BadgeVariant;
    size?: BadgeSize;
    /** An element drawn before the label (for example a lucide icon). */
    icon?: React.ReactNode;
    /** Draws a small dot in the tone colour before the label. */
    dot?: boolean;
    children?: React.ReactNode;
}

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
    ({ className = '', tone = 'neutral', variant = 'soft', size = 'md', icon, dot = false, children, ...props }, ref) => (
        <span
            ref={ref}
            className={`ui-badge ui-badge-${variant} ui-badge-${size} ${className}`}
            data-tone={tone}
            {...props}
        >
            {dot && <span className="ui-badge-dot" aria-hidden="true" />}
            {icon && <span className="ui-badge-icon" aria-hidden="true">{icon}</span>}
            {children}
        </span>
    )
);
Badge.displayName = 'Badge';
