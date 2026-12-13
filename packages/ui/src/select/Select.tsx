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
 *
 * Form support: pass `value` for controlled mode, or `defaultValue` (no `value`) for uncontrolled mode,
 * where the Select keeps its own state. With `name` the current value is posted with the form through a
 * visually hidden input. `required` makes that input required, so the browser blocks submit while the
 * value is empty, and sets aria-required on the trigger.
 */
export interface SelectProps {
    options: SelectOption[];
    /** Controlled value. When set, the Select shows it and only `onChange` can change it. */
    value?: string;
    /** Starting value for uncontrolled mode (used only while `value` is undefined). */
    defaultValue?: string;
    onChange?: (value: string) => void;
    /** Form field name. The value is posted under this name. */
    name?: string;
    /** The form cannot submit while the value is empty. */
    required?: boolean;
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
    defaultValue,
    onChange,
    name,
    required = false,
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
    const isControlled = value !== undefined;
    const [innerValue, setInnerValue] = React.useState<string>(defaultValue ?? '');
    const current = isControlled ? value : innerValue;
    const triggerRef = React.useRef<HTMLDivElement>(null);
    const handleChange = (next: string) => {
        if (!isControlled) setInnerValue(next);
        onChange?.(next);
    };
    return (
        <div ref={triggerRef} className={`relative ${className}`}>
            <CustomDropdown
                options={options}
                value={isControlled ? value : (innerValue === '' ? undefined : innerValue)}
                onChange={handleChange}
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
                    'aria-invalid': hasError ? true : ariaInvalid,
                    'aria-required': required || undefined
                }}
            />
            {(name !== undefined || required) && (
                <input
                    name={name}
                    value={current ?? ''}
                    required={required}
                    disabled={disabled}
                    onChange={() => undefined}
                    onFocus={() => triggerRef.current?.querySelector<HTMLElement>('button, [tabindex]')?.focus()}
                    tabIndex={-1}
                    aria-hidden="true"
                    style={{ position: 'absolute', left: 0, bottom: 0, width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
                />
            )}
            {typeof error === 'string' && error && (
                <span className="absolute -bottom-5 left-0 text-2xs text-[var(--status-error)] font-medium">{error}</span>
            )}
        </div>
    );
}
