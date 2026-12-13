import React from 'react';

/**
 * A centred placeholder for a list, panel or page with nothing to show yet: an icon, a title, an
 * optional description and an optional action (usually a Button). Spacing and sizes come from tokens.
 */
export interface EmptyStateProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
    /** Icon shown above the title, for example a lucide icon. It is decorative (aria-hidden). */
    icon?: React.ReactNode;
    title: React.ReactNode;
    description?: React.ReactNode;
    /** Call to action under the text, for example <Button>Add model</Button>. */
    action?: React.ReactNode;
}

export const EmptyState = React.forwardRef<HTMLDivElement, EmptyStateProps>(
    ({ icon, title, description, action, className = '', ...props }, ref) => (
        <div
            {...props}
            ref={ref}
            className={`flex flex-col items-center justify-center text-center gap-[var(--space-3)] p-[var(--space-8)] ${className}`}
        >
            {icon && (
                <div
                    aria-hidden="true"
                    className="flex items-center justify-center text-[var(--text-muted)] [&>svg]:w-[var(--icon-lg)] [&>svg]:h-[var(--icon-lg)]"
                >
                    {icon}
                </div>
            )}
            <div className="flex flex-col items-center gap-[var(--space-1)] max-w-prose">
                <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>
                {description && <p className="text-sm text-[var(--text-muted)]">{description}</p>}
            </div>
            {action && <div className="mt-[var(--space-2)] flex items-center gap-[var(--space-2)]">{action}</div>}
        </div>
    )
);

EmptyState.displayName = "EmptyState";
