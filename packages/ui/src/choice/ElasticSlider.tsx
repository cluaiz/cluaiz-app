import React from 'react';

export interface ElasticSliderProps {
    min: number;
    max: number;
    step?: number;
    value: number;
    onChange: (value: number) => void;
    className?: string;
    /** What the slider sets, shown at the left inside the control ("Volume"). Also its accessible name. */
    label?: React.ReactNode;
    /** Accessible name when there is no text label. */
    ariaLabel?: string;
    /** Show how far along the value is, as a percent at the right. Default true. */
    showPercent?: boolean;
    /** Text at the right instead of the percent ("42px"). */
    formatValue?: (value: number) => string;
    /** Number of tick dots across the control. Default 48. */
    ticks?: number;
    disabled?: boolean;
}

/** How far (in ticks) the lift reaches on each side of the pointer or the handle. */
const LIFT_REACH = 4;

/**
 * The only slider in the SDK. Same box as Input and Button md (--control-h tall, --radius-md corners,
 * --space-md side padding, --text-base type), a filled background and no border.
 *
 * Layers, bottom to top: the fill (from the left edge to the handle), a row of ticks from the left edge to the
 * right edge, the label at the left and the value at the right, then an invisible native range input over the
 * whole control. The ticks, the handle and the input span the same full width, so the handle reaches both
 * edges and a click lands where the pointer is. Every tick has one dim colour (owner, 2026-12-14: no brighter
 * ticks behind the fill, no gap at the right end). Over the label or the value the handle opens in the
 * middle, a notch above and below the text, so it never crosses the letters. Under the pointer the ticks grow wider and taller and
 * settle back when it leaves; while the slider is held they follow the handle.
 */
export const ElasticSlider: React.FC<ElasticSliderProps> = ({
    min,
    max,
    step = 1,
    value,
    onChange,
    className = '',
    label,
    ariaLabel,
    showPercent = true,
    formatValue,
    ticks = 48,
    disabled = false
}) => {
    const clamped = Math.min(max, Math.max(min, value));
    const p = max > min ? (clamped - min) / (max - min) : 0;
    const name = ariaLabel ?? (typeof label === 'string' ? label : undefined);
    const right = formatValue ? formatValue(clamped) : showPercent ? `${Math.round(p * 100)}%` : null;

    const rootRef = React.useRef<HTMLDivElement>(null);
    const labelRef = React.useRef<HTMLSpanElement>(null);
    const valueRef = React.useRef<HTMLSpanElement>(null);
    // Where the label and the value sit, as fractions of the width, so the handle can step around them.
    const [textSpans, setTextSpans] = React.useState<Array<[number, number]>>([]);
    React.useLayoutEffect(() => {
        const root = rootRef.current;
        if (!root) return;
        const measure = () => {
            const box = root.getBoundingClientRect();
            if (!box.width) return;
            setTextSpans([labelRef.current, valueRef.current].filter((node): node is HTMLSpanElement => !!node).map(node => {
                const r = node.getBoundingClientRect();
                return [(r.left - box.left) / box.width, (r.right - box.left) / box.width] as [number, number];
            }));
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(root);
        if (labelRef.current) observer.observe(labelRef.current);
        if (valueRef.current) observer.observe(valueRef.current);
        return () => observer.disconnect();
    }, [label, right]);
    // Over the label or the value the handle opens in the middle (a notch above and below the text), so it
    // never crosses the letters (owner, 2026-12-14).
    const overText = textSpans.some(([from, to]) => p >= from - 0.01 && p <= to + 0.01);

    const [held, setHeld] = React.useState(false);
    // The tick under the pointer (a fraction of the width times ticks - 1), or null when the pointer is away.
    const [pointerIndex, setPointerIndex] = React.useState<number | null>(null);

    const handleIndex = p * (ticks - 1);
    const focusIndex = held ? handleIndex : pointerIndex;
    const dots = Array.from({ length: ticks }, (_, i) => {
        const distance = focusIndex === null ? LIFT_REACH : Math.abs(i - focusIndex);
        const lift = distance < LIFT_REACH ? Math.cos((distance / LIFT_REACH) * (Math.PI / 2)) : 0;
        return <span key={i} className="ui-elastic-dot" style={{ ['--lift' as string]: lift } as React.CSSProperties} />;
    });

    return (
        <div
            ref={rootRef}
            className={`ui-elastic ${disabled ? 'pointer-events-none opacity-disabled' : ''} ${className}`}
            data-held={held || undefined}
            data-over-text={overText || undefined}
            style={{ ['--ui-elastic-p' as string]: p } as React.CSSProperties}
        >
            <span className="ui-elastic-fill" aria-hidden="true" />
            <span className="ui-elastic-dots" aria-hidden="true">{dots}</span>
            <span className="ui-elastic-handle" aria-hidden="true" />
            {label != null && <span ref={labelRef} className="ui-elastic-label">{label}</span>}
            {right != null && <span ref={valueRef} className="ui-elastic-value">{right}</span>}
            <input
                type="range"
                className="ui-elastic-input"
                min={min}
                max={max}
                step={step}
                value={clamped}
                disabled={disabled}
                aria-label={name}
                aria-valuetext={right ?? undefined}
                onChange={event => onChange(Number(event.target.value))}
                onPointerMove={event => {
                    const box = event.currentTarget.getBoundingClientRect();
                    const fraction = box.width > 0 ? Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) : 0;
                    setPointerIndex(fraction * (ticks - 1));
                }}
                onPointerLeave={() => setPointerIndex(null)}
                onPointerDown={() => setHeld(true)}
                onPointerUp={() => setHeld(false)}
                onPointerCancel={() => setHeld(false)}
                onLostPointerCapture={() => setHeld(false)}
                onBlur={() => setHeld(false)}
            />
        </div>
    );
};

export default ElasticSlider;
