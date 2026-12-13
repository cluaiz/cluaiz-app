import React from 'react';

/**
 * All native textarea props, plus the same `error`, `sizeVariant` and `wrapperClassName` props as Input.
 * The look comes from the shared `ui-input` class and the `ui-textarea` rules in the SDK theme CSS.
 */
export interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
    error?: string;
    sizeVariant?: 'sm' | 'default' | 'lg';
    wrapperClassName?: string;
    /** Grow and shrink with the text, between `minRows` and `maxRows`. Default: off (the user resizes). */
    autoResize?: boolean;
    /** Smallest height in rows while `autoResize` is on. Default: `rows`, else 2. */
    minRows?: number;
    /** Largest height in rows while `autoResize` is on; past it the text scrolls. Default: no limit. */
    maxRows?: number;
    /**
     * `default` uses the shared `ui-input` look. `bare` drops it (no border, background, padding or
     * min-height; `sizeVariant` is ignored) and keeps the focus ring, the disabled look and `autoResize`.
     */
    variant?: 'default' | 'bare';
}

const sizeClasses: Record<NonNullable<TextAreaProps['sizeVariant']>, string> = {
    sm: 'ui-textarea-sm',
    default: '',
    lg: 'ui-textarea-lg'
};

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
    ({ className = '', wrapperClassName = '', error, sizeVariant = 'default', variant = 'default', autoResize = false, minRows, maxRows, rows, onInput, ...props }, ref) => {
        const innerRef = React.useRef<HTMLTextAreaElement | null>(null);
        const setRefs = React.useCallback((node: HTMLTextAreaElement | null) => {
            innerRef.current = node;
            if (typeof ref === 'function') ref(node);
            else if (ref) ref.current = node;
        }, [ref]);

        const effectiveMinRows = minRows ?? rows ?? 2;
        const resize = React.useCallback(() => {
            if (autoResize && innerRef.current) fitToContent(innerRef.current, effectiveMinRows, maxRows);
        }, [autoResize, effectiveMinRows, maxRows]);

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
            onInput?.(event);
        };

        return (
            <div className={`w-full relative ${wrapperClassName}`}>
                <textarea
                    {...props}
                    ref={setRefs}
                    rows={autoResize ? effectiveMinRows : rows}
                    aria-invalid={error ? true : props['aria-invalid']}
                    className={`${variant === 'bare' ? 'ui-textarea-bare' : `ui-input ui-textarea ${sizeClasses[sizeVariant]}`} ${autoResize ? 'ui-textarea-auto' : ''} ${error ? 'ui-input-error' : ''} ${className}`}
                    onInput={handleInput}
                />
                {error && <span className="absolute -bottom-5 left-0 text-2xs text-[var(--status-error)] font-medium">{error}</span>}
            </div>
        );
    }
);

TextArea.displayName = "TextArea";
