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

/** How far (in ticks) the lift reaches on each side of the handle while dragging. */
const LIFT_REACH = 4;

/**
 * The only slider in the SDK. Same box as Input and Button md (--control-h tall, --radius-md corners,
 * --space-md side padding, --text-base type), a filled background and no border.
 *
 * Layers, bottom to top: the fill (from the left edge to the handle), a row of tick dots across the whole
 * width (dimmed where the label and the value sit, so text stays readable), the label at the left and the
 * value at the right, then an invisible native range input over the full width. The handle and the input use
 * the same inner width (padding to padding), so the handle reaches both ends and a click lands where the
 * pointer is. While the slider is held, the dots near the handle lift and spring back on release.
 * The label and value never change the track width: the track always spans the whole control.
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
    const [held, setHeld] = React.useState(false);
    const [textBounds, setTextBounds] = React.useState({ left: 0, right: 0 });

    // Measure where the label ends and the value starts, so the dots under them can be dimmed.
    React.useLayoutEffect(() => {
        const root = rootRef.current;
        if (!root) return;
        const measure = () => {
            const box = root.getBoundingClientRect();
            const l = labelRef.current?.getBoundingClientRect();
            const v = valueRef.current?.getBoundingClientRect();
            setTextBounds({ left: l ? l.right - box.left : 0, right: v ? box.right - v.left : 0 });
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(root);
        if (labelRef.current) observer.observe(labelRef.current);
        if (valueRef.current) observer.observe(valueRef.current);
        return () => observer.disconnect();
    }, [label, right]);

    const handleIndex = p * (ticks - 1);
    const dots = Array.from({ length: ticks }, (_, i) => {
        const distance = Math.abs(i - handleIndex);
        const lift = held && distance < LIFT_REACH ? Math.cos((distance / LIFT_REACH) * (Math.PI / 2)) : 0;
        return <span key={i} className="ui-elastic-dot" data-on={i <= handleIndex || undefined} style={{ ['--lift' as string]: lift } as React.CSSProperties} />;
    });

    return (
        <div
            ref={rootRef}
            className={`ui-elastic ${disabled ? 'pointer-events-none opacity-disabled' : ''} ${className}`}
            data-held={held || undefined}
            style={{
                ['--ui-elastic-p' as string]: p,
                ['--ui-elastic-text-l' as string]: `${textBounds.left}px`,
                ['--ui-elastic-text-r' as string]: `${textBounds.right}px`
            } as React.CSSProperties}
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
