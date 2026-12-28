import React from 'react';

import { FieldFrame, FieldLine, type FieldBoxProps } from './Input';

/**
 * All native textarea props plus the shared field props (label, labelPosition, error, sizeVariant,
 * wrapperClassName, variant). It draws through the same FieldFrame as Input, so it is the same box: the
 * --bg-secondary fill, --radius-md, no border at rest, the focus ring on focus. Its label sits above the box
 * (`stacked`, the default here) or in the first line inside the box (`inline`). With `variant="underline"` it is text
 * on a line that is always as tall as its text, or its placeholder, whatever `autoResize` and `rows` say.
 */
export interface TextAreaProps extends FieldBoxProps, React.TextareaHTMLAttributes<HTMLTextAreaElement> {
    /** Icon inside the box, beside the first line. */
    leftIcon?: React.ReactNode;
    /** Grow and shrink with the text, between `minRows` and `maxRows`. Default: off (the user resizes). */
    autoResize?: boolean;
    /** Smallest height in rows while `autoResize` is on. Default: `rows`, else 2. */
    minRows?: number;
    /** Largest height in rows while `autoResize` is on; past it the text scrolls. Default: no limit. */
    maxRows?: number;
}

// Sets the height from the content, clamped to the row limits. Row height comes from the computed
// line height, so it follows the font and Text size tokens.
function fitToContent(el: HTMLTextAreaElement, minRows: number, maxRows?: number) {
    const style = window.getComputedStyle(el);
    const fontSize = parseFloat(style.fontSize) || 0;
    const lineHeight = parseFloat(style.lineHeight) || fontSize * 1.5;
    const frame = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0)
        + (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
    const borders = (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
    const min = minRows * lineHeight + frame;
    const max = maxRows ? maxRows * lineHeight + frame : Infinity;
    el.style.height = 'auto';
    const content = el.scrollHeight + borders;
    el.style.height = `${Math.min(Math.max(content, min), max)}px`;
    el.style.overflowY = content > max ? 'auto' : 'hidden';
}

export const TextArea = React.forwardRef<HTMLTextAreaElement, TextAreaProps>(
    ({ className = '', wrapperClassName = '', label, labelPosition = 'stacked', error, leftIcon, sizeVariant = 'default', variant = 'default', autoResize = false, minRows, maxRows, rows, onInput, id, ...props }, ref) => {
        const generated = React.useId();
        const fieldId = id ?? `textarea-${generated}`;
        const innerRef = React.useRef<HTMLTextAreaElement | null>(null);
        const setRefs = React.useCallback((node: HTMLTextAreaElement | null) => {
            innerRef.current = node;
            if (typeof ref === 'function') ref(node);
            else if (ref) ref.current = node;
        }, [ref]);

        const effectiveMinRows = minRows ?? rows ?? 2;
        const resize = React.useCallback(() => {
            if (autoResize && variant !== 'underline' && innerRef.current) fitToContent(innerRef.current, effectiveMinRows, maxRows);
        }, [autoResize, variant, effectiveMinRows, maxRows]);

        // Controlled value changes (and the first render) resize before paint.
        React.useLayoutEffect(() => { resize(); }, [resize, props.value]);

        // Turning autoResize off hands the height back to CSS and the user.
        React.useLayoutEffect(() => {
            const el = innerRef.current;
            if (!autoResize && el) {
                el.style.height = '';
                el.style.overflowY = '';
            }
        }, [autoResize]);

        const handleInput: React.TextareaHTMLAttributes<HTMLTextAreaElement>['onInput'] = (event) => {
            resize();
            // A field that keeps its own value tells the copy that gives an underlined one its height
            const copy = event.currentTarget.parentElement;
            if (variant === 'underline' && props.value === undefined && copy) copy.dataset.text = event.currentTarget.value || props.placeholder || '';
            onInput?.(event);
        };

        const area = (
            <textarea
                {...props}
                ref={setRefs}
                id={variant === 'bare' ? id : fieldId}
                rows={variant === 'underline' ? 1 : autoResize ? effectiveMinRows : rows}
                aria-invalid={error ? true : props['aria-invalid']}
                aria-describedby={[props['aria-describedby'], error && variant !== 'bare' ? `${fieldId}-error` : ''].filter(Boolean).join(' ') || undefined}
                className={`${variant === 'bare' ? 'ui-textarea-bare' : variant === 'underline' ? 'ui-field-line-input' : 'ui-field-input ui-field-textarea'} ${autoResize ? 'ui-textarea-auto' : ''} ${className}`}
                onInput={handleInput}
            />
        );
        if (variant === 'bare') return <div className={`w-full relative ${wrapperClassName}`}>{area}</div>;
        if (variant === 'underline') return (
            <FieldLine id={fieldId} label={label} error={error} leftIcon={leftIcon} wrapperClassName={wrapperClassName} disabled={props.disabled}>
                <div className="ui-field-line-area" data-text={String(props.value ?? props.defaultValue ?? '') || props.placeholder}
                    style={{ minHeight: minRows ? `${minRows}lh` : undefined, maxHeight: maxRows ? `${maxRows}lh` : undefined }}>{area}</div>
            </FieldLine>
        );
        return (
            <FieldFrame id={fieldId} label={label} labelPosition={labelPosition} error={error} leftIcon={leftIcon} sizeVariant={sizeVariant} wrapperClassName={wrapperClassName} multiline disabled={props.disabled}>
                {area}
            </FieldFrame>
        );
    }
);

TextArea.displayName = "TextArea";
