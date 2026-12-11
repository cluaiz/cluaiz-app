import React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input, type InputProps } from './Input';

/**
 * Input props without `type` (the component owns it) and `rightElement` (the show/hide toggle sits there).
 */
export interface PasswordInputProps extends Omit<InputProps, 'type' | 'rightElement'> {
    /** Start with the value shown as plain text. Default: hidden. */
    defaultVisible?: boolean;
    /** Toggle label while the value is hidden. */
    showLabel?: string;
    /** Toggle label while the value is shown. */
    hideLabel?: string;
}

const iconStyle: React.CSSProperties = { width: 'var(--icon-sm)', height: 'var(--icon-sm)' };

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
    ({ defaultVisible = false, showLabel = 'Show password', hideLabel = 'Hide password', disabled, ...props }, ref) => {
        const [visible, setVisible] = React.useState(defaultVisible);
        const toggle = (
            <button
                type="button"
                className="ui-icon-btn flex items-center justify-center"
                aria-label={visible ? hideLabel : showLabel}
                aria-pressed={visible}
                disabled={disabled}
                onClick={() => setVisible(value => !value)}
            >
                {visible ? <EyeOff style={iconStyle} aria-hidden="true" /> : <Eye style={iconStyle} aria-hidden="true" />}
            </button>
        );
        return (
            <Input
                ref={ref}
                type={visible ? 'text' : 'password'}
                disabled={disabled}
                rightElement={toggle}
                {...props}
            />
        );
    }
);

PasswordInput.displayName = "PasswordInput";
