import React from 'react';

export interface SegmentedControlOption {
    value: string;
    label: React.ReactNode;
    /** Optional icon shown before the label. */
    icon?: React.ReactNode;
    /** Shown but not selectable; arrow keys skip it. */
    disabled?: boolean;
}

/**
 * A row of pill buttons where exactly one is selected (GGUF / ONNX style switch). The look is the
 * `ui-segmented` rules in the SDK theme CSS, copied from the App's GGUF / ONNX switch in
 * src/features/settings/InferenceSettings.tsx. It is a `radiogroup`: each option is a `radio`, only the
 * selected one is in the Tab order, and Arrow keys / Home / End move the selection.
 */
export interface SegmentedControlProps {
    options: SegmentedControlOption[];
    value: string;
    onChange: (value: string) => void;
    /** sm, md, lg use the --control-px-* padding tokens. Default: md (the App's look). */
    size?: 'sm' | 'md' | 'lg';
    /** Disables every option. */
    disabled?: boolean;
    className?: string;
    id?: string;
    'aria-label'?: string;
    'aria-labelledby'?: string;
}

const sizeClasses: Record<NonNullable<SegmentedControlProps['size']>, string> = {
    sm: 'ui-segmented-sm',
    md: 'ui-segmented-md',
    lg: 'ui-segmented-lg'
};

export function SegmentedControl({
    options,
    value,
    onChange,
    size = 'md',
    disabled = false,
    className = '',
    id,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy
}: SegmentedControlProps) {
    const refs = React.useRef<Array<HTMLButtonElement | null>>([]);
    const enabled = options.map((o) => !disabled && !o.disabled);
    const selectedIndex = options.findIndex((o) => o.value === value);
    // The Tab stop is the selected option, or the first enabled one when nothing valid is selected.
    const tabIndexAt = selectedIndex >= 0 && enabled[selectedIndex] ? selectedIndex : enabled.indexOf(true);

    const move = (from: number, step: 1 | -1 | 'first' | 'last') => {
        const n = options.length;
        let i = step === 'first' ? -1 : step === 'last' ? n : from;
        const dir = step === 'last' || step === -1 ? -1 : 1;
        for (let k = 0; k < n; k++) {
            i = (i + dir + n) % n;
            if (enabled[i]) {
                refs.current[i]?.focus();
                if (options[i].value !== value) onChange(options[i].value);
                return;
            }
        }
    };

    const onKeyDown = (e: React.KeyboardEvent, index: number) => {
        const map: Record<string, 1 | -1 | 'first' | 'last'> = {
            ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: 'first', End: 'last'
        };
        const step = map[e.key];
        if (step === undefined) return;
        e.preventDefault();
        move(index, step);
    };

    return (
        <div
            id={id}
            role="radiogroup"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-disabled={disabled || undefined}
            className={`ui-segmented ${sizeClasses[size]} ${className}`}
        >
            {options.map((opt, i) => {
                const selected = opt.value === value;
                return (
                    <button
                        key={opt.value}
                        ref={(el) => { refs.current[i] = el; }}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={!enabled[i]}
                        tabIndex={i === tabIndexAt ? 0 : -1}
                        onClick={() => { if (!selected) onChange(opt.value); }}
                        onKeyDown={(e) => onKeyDown(e, i)}
                        className={`ui-segmented-item ${selected ? 'ui-segmented-item-active' : ''}`}
                    >
                        {opt.icon}
                        {opt.label}
                    </button>
                );
            })}
        </div>
    );
}
