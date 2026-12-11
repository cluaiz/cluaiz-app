import React from 'react';

/**
 * A native `<input type="range">` with the SDK look (`ui-range` in the SDK theme CSS). Being native, it
 * keeps keyboard steps (arrows, Page Up/Down, Home/End) and the slider role for screen readers. Give it an
 * `aria-label` or a `<label htmlFor>` when no visible label names it. ElasticSlider / WakeSlider stay the
 * animated choice; use this one for plain settings values.
 */
export interface RangeSliderProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
    /**
     * Thumb and filled-track colour: any CSS colour or variable ("var(--accent-color)", "#3b82f6").
     * It sets the `--ui-range-accent` variable that `ui-range` reads. Default: `--accent-color`.
     */
    accentColor?: string;
}

export const RangeSlider = React.forwardRef<HTMLInputElement, RangeSliderProps>(
    ({ accentColor, className = '', style, ...props }, ref) => (
        <input
            {...props}
            ref={ref}
            type="range"
            style={accentColor === undefined ? style : {
                ...style,
                ['--ui-range-accent' as string]: accentColor
            } as React.CSSProperties}
            className={`ui-range ${className}`}
        />
    )
);

RangeSlider.displayName = "RangeSlider";
