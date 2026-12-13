import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    /**
     * Look of the button. `bare` drops every ui-btn colour, border, height, padding, font and tracking rule
     * (and ignores `size`) so callers can style a custom button with plain classes and no `!` overrides.
     * It keeps the focus ring, the disabled look and the native button reset (class `ui-btn-bare`).
     */
    variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link' | 'cyber' | 'pixel' | 'bare';
    size?: 'default' | 'sm' | 'lg' | 'icon';
    children?: React.ReactNode;
}

const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
    default: 'ui-btn-primary',
    destructive: 'ui-btn-destructive',
    outline: 'ui-btn-outline',
    secondary: 'ui-btn-secondary',
    ghost: 'ui-btn-ghost',
    link: 'ui-btn-link',
    cyber: 'ui-btn-cyber',
    pixel: 'ui-btn-pixel',
    bare: 'ui-btn-bare'
};

const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
    default: 'ui-btn-md',
    sm: 'ui-btn-sm',
    lg: 'ui-btn-lg',
    icon: 'ui-btn-icon'
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className = '', variant = 'default', size = 'default', children, ...props }, ref) => {
        const classes = variant === 'bare'
            ? `ui-btn-bare ${className}`
            : `ui-btn ${variantClasses[variant] || 'ui-btn-primary'} ${sizeClasses[size] || 'ui-btn-md'} ${className}`;

        return (
            <button
                ref={ref}
                className={classes}
                {...props}
            >
                {children}
            </button>
        );
    }
);

Button.displayName = "Button";
