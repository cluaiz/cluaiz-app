import React from 'react';
import { BackButton } from '../button';

export interface PageBarProps {
    /** Shows the back arrow first */
    onBack?: () => void;
    /** Read by screen readers for the arrow (default "Back") */
    backLabel?: string;
    backDisabled?: boolean;
    /** A 16px icon before the title */
    icon?: React.ReactNode;
    title?: React.ReactNode;
    /** More of the bar after the title (a status chip, breadcrumbs), in the same row */
    children?: React.ReactNode;
    /** Buttons and fields at the right end */
    actions?: React.ReactNode;
    className?: string;
}

/** The one bar at the top of a page or a detail page. One rule everywhere: 40px high (`--control-h-md`), 12px
 * (`--space-md`) padding left and right, 12px between its parts, 8px between an icon and its title. So the 16px back
 * arrow has 12px on every side: to the edge, above, below and to the next part. Controls in the bar are 32px (`sm`)
 * at most, and the fields and buttons of one bar take the same height. */
export function PageBar({ onBack, backLabel, backDisabled, icon, title, children, actions, className = '' }: PageBarProps) {
    return <div className={`flex h-10 shrink-0 items-center gap-md border-b border-[var(--border-color)] px-md ${className}`}>
        {onBack && <BackButton onClick={onBack} label={backLabel} disabled={backDisabled} />}
        {(icon || title) && <div className="flex min-w-0 items-center gap-sm">
            {icon && <span className="flex shrink-0">{icon}</span>}
            {title && <span className="truncate text-base font-semibold text-[var(--text-primary)]">{title}</span>}
        </div>}
        {children}
        {actions && <div className="ml-auto flex shrink-0 items-center gap-sm">{actions}</div>}
    </div>;
}
