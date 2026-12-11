import React from 'react';

/**
 * A square button that shows only an icon. The look comes from the shared `ui-icon-btn` class; the size
 * rules (`ui-icon-btn-sm|md|lg`) in the SDK theme CSS set width and height from the control height tokens
 * and the icon size from the icon tokens. `aria-label` is required because there is no visible text.
 */
export interface IconButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'aria-pressed'> {
    /** What the button does, read by screen readers ("Close", "Open settings"). */
    'aria-label': string;
    /** Control height token: sm = --control-h-sm, md = --control-h-md, lg = --control-h-lg. Default: md. */
    size?: 'sm' | 'md' | 'lg';
    /**
     * Toggle state. When set (true or false) the button is a toggle: `aria-pressed` follows it and `true`
     * adds the accent `ui-icon-btn-active` look. Leave it out for a plain action button.
     */
    active?: boolean;
}

const sizeClasses: Record<NonNullable<IconButtonProps['size']>, string> = {
    sm: 'ui-icon-btn-sm',
    md: 'ui-icon-btn-md',
    lg: 'ui-icon-btn-lg'
};

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
    ({ size = 'md', active, type = 'button', className = '', children, ...props }, ref) => (
        <button
            {...props}
            ref={ref}
            type={type}
            aria-pressed={active === undefined ? undefined : active}
            className={`ui-icon-btn ${sizeClasses[size]} ${active ? 'ui-icon-btn-active' : ''} ${className}`}
        >
            {children}
        </button>
    )
);

IconButton.displayName = "IconButton";
