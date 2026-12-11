import React from 'react';
import { CustomDropdown } from './CustomDropdown';

export interface SelectOption {
    value: string;
    label: string;
    /** Shown but not selectable. */
    disabled?: boolean;
}

/**
 * A single-value select. It is a thin wrapper over CustomDropdown, so the list, search (10 or more
 * options), Escape to close and outside-click close all come from there. This wrapper adds the size
 * variants (control height and padding tokens), the error look and id / aria-* on the trigger so a
 * Field or label can point at it.
 */
export interface SelectProps {
    options: SelectOption[];
    value?: string;
    onChange?: (value: string) => void;
    placeholder?: string;
    /** Control height token: sm = --control-h-sm, md = --control-h-md, lg = --control-h-lg. Default: md. */
    size?: 'sm' | 'md' | 'lg';
    disabled?: boolean;
    /** Error text (or true for the look only). Sets the error border and aria-invalid; the text shows under the select. */
    error?: string | boolean;
    /** Open the list above the page (portal) so a scrolling or clipped parent cannot cut it. */
    floating?: boolean;
    /** Classes on the outer wrapper (width, margin). */
    className?: string;
    id?: string;
    'aria-label'?: string;
    'aria-labelledby'?: string;
    'aria-describedby'?: string;
    'aria-invalid'?: boolean | 'true' | 'false';
}

const sizeClasses: Record<NonNullable<SelectProps['size']>, string> = {
    sm: 'ui-select-sm',
    md: 'ui-select-md',
    lg: 'ui-select-lg'
};

export function Select({
    options,
    value,
    onChange,
    placeholder,
    size = 'md',
    disabled = false,
    error,
    floating,
    className = '',
    id,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
    'aria-invalid': ariaInvalid
}: SelectProps) {
    const hasError = Boolean(error);
    return (
        <div className={`relative ${className}`}>
            <CustomDropdown
                options={options}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                disabled={disabled}
                floating={floating}
                className="w-full"
                triggerClassName={`ui-select ${sizeClasses[size]} ${hasError ? 'ui-input-error' : ''}`}
                triggerProps={{
                    id,
                    'aria-label': ariaLabel,
                    'aria-labelledby': ariaLabelledBy,
                    'aria-describedby': ariaDescribedBy,
                    'aria-invalid': hasError ? true : ariaInvalid
                }}
            />
            {typeof error === 'string' && error && (
                <span className="absolute -bottom-5 left-0 text-px-10 text-red-500 font-medium">{error}</span>
            )}
        </div>
    );
}
