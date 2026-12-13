import React from 'react';
import { Check } from 'lucide-react';

/**
 * A card-shaped button with a selected state (port presets, plan choices). The look is the
 * `ui-selcard` rules in the SDK theme CSS, copied from the preset cards in
 * src/features/settings/components/ConfigurePortModal.tsx: a check mark shows on the selected card.
 *
 * Semantics: on its own the card is a toggle button with `aria-pressed`. Inside a `role="radiogroup"`
 * pass `role="radio"`, and the card uses `aria-checked` instead. Arrow key movement in a radio group is
 * the caller's job (or use Tabs variant="segment" for short text options).
 */
export interface SelectableCardProps
    extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'title' | 'role' | 'aria-pressed' | 'aria-checked'> {
    selected: boolean;
    /** Main line, bold. */
    title: React.ReactNode;
    /** Second line, small and muted. */
    description?: React.ReactNode;
    /** Shown before the title. */
    icon?: React.ReactNode;
    /** Set "radio" when the card sits in a role="radiogroup". Default: a toggle button. */
    role?: 'radio';
    /** Title in the monospace font (the port preset look). Default: false. */
    monoTitle?: boolean;
}

export const SelectableCard = React.forwardRef<HTMLButtonElement, SelectableCardProps>(
    ({ selected, title, description, icon, role, monoTitle = false, type = 'button', className = '', children, ...props }, ref) => (
        <button
            {...props}
            ref={ref}
            type={type}
            role={role}
            aria-pressed={role === 'radio' ? undefined : selected}
            aria-checked={role === 'radio' ? selected : undefined}
            className={`ui-selcard ${selected ? 'ui-selcard-selected' : ''} ${className}`}
        >
            <span className="ui-selcard-head">
                <span className={`ui-selcard-title ${monoTitle ? 'ui-selcard-title-mono' : ''}`}>
                    {icon}
                    {title}
                </span>
                {selected && <Check className="ui-selcard-check" aria-hidden="true" />}
            </span>
            {description !== undefined && <span className="ui-selcard-desc">{description}</span>}
            {children}
        </button>
    )
);

SelectableCard.displayName = 'SelectableCard';
