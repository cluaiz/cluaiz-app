import React from 'react';
import { X } from 'lucide-react';

export type InputSize = 'sm' | 'default' | 'lg';
/** Where the label sits: `inline` inside the box at the left (value at the right), `stacked` above the box. */
export type InputLabelPosition = 'inline' | 'stacked';

/** Props every field shares: Input, PasswordInput and TextArea. */
export interface FieldBoxProps {
    /** What the field sets. Without it the field has no label (give `aria-label` then). */
    label?: React.ReactNode;
    /** `inline` (default for Input): label left, value right, one box. `stacked`: label above the box. */
    labelPosition?: InputLabelPosition;
    /** Error text under the box; also sets `aria-invalid`. */
    error?: string;
    /** Control height: --control-h-sm, --control-h, --control-h-lg. */
    sizeVariant?: InputSize;
    /** Classes on the outer wrapper (layout: width, margins, flex). */
    wrapperClassName?: string;
    /** `default` is the field box. `bare` draws no box (no background, padding or height) for a caller that styles it. */
    variant?: 'default' | 'bare';
}

export interface InputProps extends FieldBoxProps, Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
    /** Icon (or text) inside the box before the value. */
    leftIcon?: React.ReactNode;
    /** Element inside the box after the value (a unit, a button). */
    rightElement?: React.ReactNode;
    /** Show a clear button while the field has a value. Calls `onClear`. */
    clearable?: boolean;
    onClear?: () => void;
    /** Accessible name of the clear button. */
    clearLabel?: string;
}

const sizeClass: Record<InputSize, string> = { sm: 'ui-field-sm', default: '', lg: 'ui-field-lg' };

interface FieldFrameProps extends FieldBoxProps {
    id: string;
    leftIcon?: React.ReactNode;
    multiline?: boolean;
    disabled?: boolean;
    children: React.ReactNode;
}

/**
 * The one field box. Input, PasswordInput and TextArea all draw through it, so every text field in the SDK
 * and the App has the same box as Button and Dropdown trigger: --control-h tall, --radius-md, --bg-secondary
 * fill, dim hairline border (--border-w-hair / --border-subtle) at rest, --bg-tertiary on hover, soft accent
 * border on focus.
 */
export function FieldFrame({ id, label, labelPosition = 'inline', error, leftIcon, sizeVariant = 'default', wrapperClassName = '', multiline, disabled, children }: FieldFrameProps) {
    const stacked = label != null && labelPosition === 'stacked';
    const inline = label != null && !stacked;
    return (
        <div className={`ui-field ${wrapperClassName}`}>
            {stacked && <label htmlFor={id} className="ui-field-label-top">{label}</label>}
            <div className={`ui-field-box border-hair ${sizeClass[sizeVariant]} ${multiline ? 'ui-field-multi' : ''} ${inline ? 'ui-field-inline' : ''}`}
                data-invalid={error ? true : undefined} data-disabled={disabled || undefined}>
                {leftIcon && <span className="ui-field-icon" aria-hidden="true">{leftIcon}</span>}
                {inline && <label htmlFor={id} className="ui-field-label">{label}</label>}
                {children}
            </div>
            {error && <span id={`${id}-error`} className="ui-field-error">{error}</span>}
        </div>
    );
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
    ({ className = '', wrapperClassName = '', label, labelPosition, error, leftIcon, rightElement, sizeVariant = 'default', variant = 'default', clearable, onClear, clearLabel = 'Clear', id, ...props }, ref) => {
        const generated = React.useId();
        const fieldId = id ?? `input-${generated}`;
        const describedBy = [props['aria-describedby'], error ? `${fieldId}-error` : ''].filter(Boolean).join(' ') || undefined;
        if (variant === 'bare') {
            return (
                <div className={`w-full relative flex items-center ${wrapperClassName}`}>
                    <input {...props} ref={ref} id={id} className={`ui-input-bare ${className}`} aria-invalid={error ? true : props['aria-invalid']} />
                </div>
            );
        }
        const hasValue = props.value != null && String(props.value) !== '';
        return (
            <FieldFrame id={fieldId} label={label} labelPosition={labelPosition} error={error} leftIcon={leftIcon} sizeVariant={sizeVariant} wrapperClassName={wrapperClassName} disabled={props.disabled}>
                <input {...props} ref={ref} id={fieldId} className={`ui-field-input ${className}`} aria-invalid={error ? true : props['aria-invalid']} aria-describedby={describedBy} />
                {clearable && hasValue && !props.disabled && (
                    <button type="button" className="ui-field-clear" aria-label={clearLabel} title={clearLabel} onClick={onClear}>
                        <X aria-hidden="true" />
                    </button>
                )}
                {rightElement && <span className="ui-field-end">{rightElement}</span>}
            </FieldFrame>
        );
    }
);

Input.displayName = "Input";
