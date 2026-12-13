import React from 'react';

/**
 * Wraps one form control with a label, an optional description and an error message. It gives the child
 * an id (the child's own id wins), points the label at it with htmlFor, and sets aria-describedby,
 * aria-invalid and aria-required on the child. Works with Input, PasswordInput, TextArea, Select and
 * native controls: any child that passes id and aria-* through to its focusable element.
 */
export interface FieldProps {
    /** Visible label text. */
    label?: React.ReactNode;
    /** Help text under the label, linked to the control with aria-describedby. */
    description?: React.ReactNode;
    /** Error message. When set the control gets aria-invalid and the message is linked with aria-describedby. */
    error?: React.ReactNode;
    /** Shows a required marker after the label and sets aria-required on the control. */
    required?: boolean;
    /** Id for the control. Default: the child's id, else a generated one. */
    id?: string;
    className?: string;
    /** Exactly one form control. */
    children: React.ReactElement;
}

type ControlProps = {
    id?: string;
    'aria-describedby'?: string;
    'aria-invalid'?: boolean | 'true' | 'false';
    'aria-required'?: boolean | 'true' | 'false';
};

export const Field = React.forwardRef<HTMLDivElement, FieldProps>(
    ({ label, description, error, required = false, id, className = '', children }, ref) => {
        const generated = React.useId();
        const child = React.Children.only(children) as React.ReactElement<ControlProps>;
        const controlId = id ?? child.props.id ?? `field-${generated}`;
        const descriptionId = description ? `${controlId}-description` : undefined;
        const errorId = error ? `${controlId}-error` : undefined;
        const describedBy = [child.props['aria-describedby'], descriptionId, errorId].filter(Boolean).join(' ') || undefined;

        const control = React.cloneElement(child, {
            id: controlId,
            'aria-describedby': describedBy,
            'aria-invalid': error ? true : child.props['aria-invalid'],
            'aria-required': required ? true : child.props['aria-required']
        });

        return (
            <div ref={ref} className={`flex flex-col gap-[var(--space-1)] ${className}`}>
                {label && (
                    <label htmlFor={controlId} className="text-sm font-medium text-[var(--text-primary)]">
                        {label}
                        {required && <span aria-hidden="true" className="ml-[var(--space-1)] text-[var(--status-error)]">*</span>}
                    </label>
                )}
                {description && (
                    <p id={descriptionId} className="text-sm text-[var(--text-muted)]">{description}</p>
                )}
                {control}
                {error && (
                    <p id={errorId} role="alert" className="text-sm font-medium text-[var(--status-error)]">{error}</p>
                )}
            </div>
        );
    }
);

Field.displayName = "Field";
