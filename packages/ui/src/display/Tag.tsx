import React from 'react';
import type { BadgeTone } from './Badge';

/**
 * A chip the user acts on: a filter that can be selected, or a chosen value that can be removed. The look
 * is the `ui-tag` rules in packages/ui/src/theme/tokens.css (FOUNDATION.md section 12).
 *
 * - At rest: `--bg-secondary` with a 1px `--border-color` edge and `--text-secondary`; hover is the
 *   state layer with `--text-primary`.
 * - `selected`: a 14% tint of the tone (neutral selects in the accent) with a tone-coloured edge and
 *   `--text-primary`; `aria-pressed` is set when the tag is a toggle.
 * - `tone` colours the dot and the selected look; `icon` goes before the label; `dot` draws a tone dot.
 * - `onRemove` adds a remove button after the label (the tag is then a group with two buttons, since a
 *   button cannot hold a button).
 * - `size`: sm (24px) or md (28px, `--control-h-xs`, default).
 */
export interface TagProps extends Omit<React.HTMLAttributes<HTMLElement>, 'onClick'> {
    selected?: boolean;
    tone?: BadgeTone;
    size?: 'sm' | 'md';
    icon?: React.ReactNode;
    dot?: boolean;
    disabled?: boolean;
    onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
    /** Shows a remove button; called when it is clicked or when Backspace / Delete is pressed on the tag. */
    onRemove?: () => void;
    /** Accessible name of the remove button. Default: "Remove <label>". */
    removeLabel?: string;
    children?: React.ReactNode;
}

const XIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M18 6 6 18M6 6l12 12" />
    </svg>
);

export const Tag = React.forwardRef<HTMLElement, TagProps>(
    ({ className = '', selected = false, tone = 'neutral', size = 'md', icon, dot = false, disabled = false, onClick, onRemove, removeLabel, children, ...props }, ref) => {
        const cls = `ui-tag ui-tag-${size} ${className}`;
        const content = (
            <>
                {dot && <span className="ui-tag-dot" aria-hidden="true" />}
                {icon && <span className="ui-tag-icon" aria-hidden="true">{icon}</span>}
                <span className="ui-tag-label">{children}</span>
            </>
        );
        const label = removeLabel ?? `Remove ${typeof children === 'string' ? children : 'tag'}`;
        if (onRemove) {
            return (
                <span
                    ref={ref as React.Ref<HTMLSpanElement>}
                    role="group"
                    className={`${cls} ui-tag-removable`}
                    data-tone={tone}
                    data-selected={selected || undefined}
                    data-disabled={disabled || undefined}
                    {...props}
                >
                    {onClick
                        ? <button type="button" className="ui-tag-main" disabled={disabled} aria-pressed={selected} onClick={onClick}
                            onKeyDown={e => { if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); onRemove(); } }}>{content}</button>
                        : <span className="ui-tag-main">{content}</span>}
                    <button type="button" className="ui-tag-remove" aria-label={label} disabled={disabled} onClick={onRemove}>
                        <XIcon />
                    </button>
                </span>
            );
        }
        return (
            <button
                ref={ref as React.Ref<HTMLButtonElement>}
                type="button"
                className={cls}
                data-tone={tone}
                data-selected={selected || undefined}
                aria-pressed={onClick ? selected : undefined}
                disabled={disabled}
                onClick={onClick}
                {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
            >
                {content}
            </button>
        );
    }
);

Tag.displayName = 'Tag';
