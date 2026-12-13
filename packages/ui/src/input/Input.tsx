import React from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    error?: string;
    leftIcon?: React.ReactNode;
    rightElement?: React.ReactNode;
    sizeVariant?: 'sm' | 'default' | 'lg';
    wrapperClassName?: string;
    /**
     * `default` uses the shared `ui-input` look. `bare` drops it (no border, background, padding or height;
     * `sizeVariant` is ignored) and keeps only the focus ring and the disabled look, so the caller styles it.
     */
    variant?: 'default' | 'bare';
}

const sizeClasses: Record<NonNullable<InputProps['sizeVariant']>, string> = {
    sm: 'h-8 text-sm py-xs',
    default: 'h-[var(--control-h)] text-sm py-0',
    lg: 'h-[var(--control-h-lg)] text-base py-sm'
};

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
    ({ className = '', wrapperClassName = '', error, leftIcon, rightElement, sizeVariant = 'default', variant = 'default', ...props }, ref) => {
        return (
            <div className={`w-full relative flex items-center ${wrapperClassName}`}>
                {leftIcon && (
                    <div className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--text-muted)] flex items-center justify-center shrink-0">
                        {leftIcon}
                    </div>
                )}
                <input
                    ref={ref}
                    className={`${variant === 'bare' ? 'ui-input-bare' : `ui-input ${sizeClasses[sizeVariant]}`} ${leftIcon ? '!pl-9' : ''} ${rightElement ? '!pr-9' : ''} ${error ? 'ui-input-error' : ''} ${className}`}
                    {...props}
                />
                {rightElement && (
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center justify-center shrink-0">
                        {rightElement}
                    </div>
                )}
                {error && <span className="absolute -bottom-5 left-0 text-2xs text-[var(--status-error)] font-medium">{error}</span>}
            </div>
        );
    }
);

Input.displayName = "Input";

