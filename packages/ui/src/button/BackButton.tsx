import React from 'react';
import { Button } from './Button';
import { ArrowLeft } from '../icon/animated/named';

export interface BackButtonProps {
    onClick: () => void;
    /** Read by screen readers when there is no visible word */
    label?: string;
    /** A word after the arrow, such as "All families" */
    children?: React.ReactNode;
    disabled?: boolean;
    className?: string;
}

/** Back: the arrow (and an optional word after it), with no box behind it and no tooltip. Muted, brighter on hover,
 * and the arrow pulses in place while the pointer is on it (it never moves). The hit area overhangs 4px on every
 * side (`-m-1 p-1`), so in a row the button takes only the arrow's size: the row's own padding and gap set the
 * space around it, and the arrow lines up with the content under it. */
export function BackButton({ onClick, label = 'Back', children, disabled, className = '' }: BackButtonProps) {
    return <Button variant="bare" type="button" onClick={onClick} aria-label={children ? undefined : label} disabled={disabled}
        className={`group/back -m-1 flex shrink-0 cursor-pointer items-center gap-xs p-1 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] focus-visible:text-[var(--text-primary)] disabled:cursor-default disabled:opacity-40 ${className}`}>
        <ArrowLeft size="sm" isAnimated={false} className="group-hover/back:animate-pulse" />
        {children !== undefined && <span className="truncate text-sm">{children}</span>}
    </Button>;
}
