import React from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, Pipette } from 'lucide-react';
import { IconButton } from '../button/IconButton';
import { Input } from '../input';
import { Dropdown } from '../select/Dropdown';

/** Hue 0..360, saturation and value 0..1. */
interface Hsv { h: number; s: number; v: number }

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** '#abc' or 'abc' or '#aabbcc' to '#aabbcc' (lower case), or null when it is not a hex colour. */
export function normaliseHex(text: string): string | null {
    const match = HEX.exec(text.trim());
    if (!match) return null;
    const body = match[1].length === 3 ? match[1].split('').map(c => c + c).join('') : match[1];
    return `#${body.toLowerCase()}`;
}

function hexToHsv(hex: string): Hsv {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
    const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: h * 60, s: max === 0 ? 0 : d / max, v: max };
}

function hsvToHex({ h, s, v }: Hsv): string {
    const f = (k: number) => {
        const x = (k + h / 60) % 6;
        return Math.round((v - v * s * Math.max(0, Math.min(x, 4 - x, 1))) * 255);
    };
    return `#${[f(5), f(3), f(1)].map(c => c.toString(16).padStart(2, '0')).join('')}`;
}

/** A CSS colour or a CSS variable name ('--accent-color') as a hex, read inside `scope` (the theme variables
 * may be set on a wrapper, not on <html>, as in the showcase previews). */
function resolveColour(colour: string, scope: HTMLElement): string | null {
    if (typeof document === 'undefined') return normaliseHex(colour);
    const own = normaliseHex(colour);
    if (own) return own;
    const probe = document.createElement('span');
    probe.style.color = colour.startsWith('--') ? `var(${colour})` : colour;
    probe.style.display = 'none';
    scope.appendChild(probe);
    const computed = getComputedStyle(probe).color;
    probe.remove();
    // The computed colour may be rgb(), color(srgb ...) or oklch(); a 1px canvas paint turns any of them into bytes.
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (!ctx || !computed) return null;
    ctx.fillStyle = computed;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    if (a === 0) return null;
    return `#${[r, g, b].map(c => c.toString(16).padStart(2, '0')).join('')}`;
}

/** The theme's own colours, read when the picker opens, so the swatches follow the active theme. No status
 * colours (red, yellow, green): they read as error, warning and success, not as a theme colour (owner, 2026-12-14). */
export const THEME_SWATCHES = ['--accent-color', '--text-primary', '--text-secondary', '--text-muted', '--border-color', '--bg-tertiary'];

/** Drag inside an element: calls `onMove` with the pointer as fractions (0..1) of its box. */
function useDrag(onMove: (x: number, y: number) => void) {
    const [dragging, setDragging] = React.useState(false);
    const move = (event: React.PointerEvent<HTMLElement>) => {
        // The handle travels half a handle in from each edge (tokens.css), so the pointer maps to that range.
        const box = event.currentTarget.getBoundingClientRect();
        const inset = (event.currentTarget.querySelector('.ui-cp-thumb')?.getBoundingClientRect().width ?? 0) / 2;
        const along = (at: number, start: number, size: number) => Math.min(1, Math.max(0, (at - start - inset) / Math.max(1, size - 2 * inset)));
        onMove(along(event.clientX, box.left, box.width), along(event.clientY, box.top, box.height));
    };
    return {
        dragging,
        props: {
            onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                setDragging(true);
                move(event);
            },
            onPointerMove: (event: React.PointerEvent<HTMLElement>) => { if (dragging) move(event); },
            onPointerUp: () => setDragging(false),
            onPointerCancel: () => setDragging(false),
            onLostPointerCapture: () => setDragging(false),
        },
    };
}

export interface ColorPickerProps {
    /** The colour as hex ('#4f46e5'). */
    value: string;
    /** Called with the new colour as lower-case '#rrggbb'. */
    onChange: (hex: string) => void;
    /** Quick picks: hex colours or CSS variable names. Default: the theme's own colours (THEME_SWATCHES). Pass [] to hide. */
    swatches?: string[];
    className?: string;
}

/**
 * The SDK colour picker (owner, 2026-12-14: one picker everywhere, never the browser's own). Content, not a
 * popup: ColorField puts it in a Dropdown panel; it can also sit inline.
 *
 * Top to bottom: the shade area (saturation across, brightness down) with a round handle, the hue bar, a row
 * with the live preview, the hex field (with a copy button) and the eyedropper (when the browser has one), then the theme swatches.
 * Handles glide to a new value and grow while dragged; the preview fades between colours; the ring around the
 * picked swatch slides from one swatch to the next. Arrow keys move both handles (Shift for bigger steps).
 */
export function ColorPicker({ value, onChange, swatches = THEME_SWATCHES, className = '' }: ColorPickerProps) {
    const hex = normaliseHex(value) ?? '#000000';
    // Kept here, not derived from the hex each time: at black or grey the hex has no hue, and the hue bar
    // must not jump to red while the user drags through them.
    const [hsv, setHsv] = React.useState<Hsv>(() => hexToHsv(hex));
    const [text, setText] = React.useState(hex);
    const ringId = `ui-cp-ring-${React.useId()}`;

    React.useEffect(() => {
        if (hsvToHex(hsv) === hex) return;
        setHsv(old => {
            const next = hexToHsv(hex);
            return next.s === 0 || next.v === 0 ? { ...next, h: old.h } : next;
        });
        setText(hex);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [hex]);

    const set = (next: Hsv) => {
        setHsv(next);
        const out = hsvToHex(next);
        setText(out);
        if (out !== hex) onChange(out);
    };

    const area = useDrag((x, y) => set({ h: hsv.h, s: x, v: 1 - y }));
    const hue = useDrag(x => set({ ...hsv, h: x * 360 }));

    const [resolved, setResolved] = React.useState<string[]>([]);
    const rootRef = React.useRef<HTMLDivElement>(null);
    React.useEffect(() => {
        const scope = rootRef.current;
        if (!scope) return;
        setResolved(swatches.map(colour => resolveColour(colour, scope)).filter((c, i, all): c is string => !!c && all.indexOf(c) === i));
    }, [swatches.join('|')]);

    const step = (event: React.KeyboardEvent) => (event.shiftKey ? 10 : 1);
    const onAreaKey = (event: React.KeyboardEvent) => {
        const d = step(event) / 100;
        const moves: Record<string, Partial<Hsv>> = {
            ArrowLeft: { s: Math.max(0, hsv.s - d) }, ArrowRight: { s: Math.min(1, hsv.s + d) },
            ArrowUp: { v: Math.min(1, hsv.v + d) }, ArrowDown: { v: Math.max(0, hsv.v - d) },
        };
        if (!moves[event.key]) return;
        event.preventDefault();
        event.stopPropagation();
        set({ ...hsv, ...moves[event.key] });
    };
    const onHueKey = (event: React.KeyboardEvent) => {
        const d = event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -step(event) : event.key === 'ArrowRight' || event.key === 'ArrowUp' ? step(event) : 0;
        if (!d) return;
        event.preventDefault();
        event.stopPropagation();
        set({ ...hsv, h: (hsv.h + d + 360) % 360 });
    };

    // Copy the hex; the button shows a check for a moment as the confirmation.
    const [copied, setCopied] = React.useState(false);
    React.useEffect(() => {
        if (!copied) return;
        const timer = window.setTimeout(() => setCopied(false), 1200);
        return () => window.clearTimeout(timer);
    }, [copied]);
    const copyHex = () => {
        void navigator.clipboard?.writeText(hex).then(() => setCopied(true), () => undefined);
    };

    const tauriInternals = typeof window !== 'undefined'
        ? (window as unknown as { __TAURI_INTERNALS__?: { invoke?: <T>(cmd: string) => Promise<T> } }).__TAURI_INTERNALS__
        : undefined;
    const hasTauriInvoke = typeof tauriInternals?.invoke === 'function';
    const canDrop = typeof window !== 'undefined' && (hasTauriInvoke || 'EyeDropper' in window);
    const [picking, setPicking] = React.useState(false);

    const pickFromScreen = async () => {
        if (picking) return;
        if (hasTauriInvoke && tauriInternals?.invoke) {
            setPicking(true);
            const prevCursor = document.body.style.cursor;
            document.body.style.cursor = 'crosshair';
            // Keep the Dropdown panel open when clicking anywhere on the screen to sample a pixel.
            const swallow = (event: MouseEvent) => { event.stopPropagation(); event.preventDefault(); };
            window.addEventListener('mousedown', swallow, true);
            try {
                const raw = await tauriInternals.invoke<string | null>('pick_screen_color');
                const picked = raw ? normaliseHex(raw) : null;
                if (picked) set(hexToHsv(picked));
            } catch { /* cancelled or unsupported */ } finally {
                window.removeEventListener('mousedown', swallow, true);
                document.body.style.cursor = prevCursor;
                setPicking(false);
            }
            return;
        }
        try {
            const dropper = new (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper();
            const picked = normaliseHex((await dropper.open()).sRGBHex);
            if (picked) set(hexToHsv(picked));
        } catch { /* closed with Escape or unavailable */ }
    };

    return (
        <div
            ref={rootRef}
            className={`ui-cp ${className}`}
            style={{ ['--ui-cp-h' as string]: hsv.h, ['--ui-cp-s' as string]: hsv.s, ['--ui-cp-v' as string]: hsv.v, ['--ui-cp-colour' as string]: hex } as React.CSSProperties}
        >
            <div
                className="ui-cp-area"
                data-dragging={area.dragging || undefined}
                role="slider"
                tabIndex={0}
                aria-label="Shade"
                aria-valuetext={`Saturation ${Math.round(hsv.s * 100)}%, brightness ${Math.round(hsv.v * 100)}%`}
                onKeyDown={onAreaKey}
                {...area.props}
            >
                <span className="ui-cp-thumb ui-cp-area-thumb" aria-hidden="true" />
            </div>
            <div
                className="ui-cp-hue"
                data-dragging={hue.dragging || undefined}
                role="slider"
                tabIndex={0}
                aria-label="Hue"
                aria-valuemin={0}
                aria-valuemax={360}
                aria-valuenow={Math.round(hsv.h)}
                onKeyDown={onHueKey}
                {...hue.props}
            >
                <span className="ui-cp-thumb ui-cp-hue-thumb" aria-hidden="true" />
            </div>
            <div className="ui-cp-row">
                <span className="ui-cp-preview" aria-hidden="true" />
                <Input
                    sizeVariant="sm"
                    aria-label="Hex colour"
                    className="ui-cp-hex"
                    value={text}
                    spellCheck={false}
                    rightElement={
                        <IconButton size="xs" aria-label={copied ? 'Copied' : 'Copy hex'} onClick={copyHex}>
                            {copied ? <Check /> : <Copy />}
                        </IconButton>
                    }
                    onChange={event => {
                        setText(event.target.value);
                        const next = normaliseHex(event.target.value);
                        if (next && next.length === 7 && event.target.value.replace('#', '').length === 6) set(hexToHsv(next));
                    }}
                    onBlur={() => {
                        const next = normaliseHex(text);
                        if (next) set(hexToHsv(next)); else setText(hex);
                    }}
                    onKeyDown={event => {
                        if (event.key !== 'Enter') return;
                        const next = normaliseHex(text);
                        if (next) set(hexToHsv(next));
                    }}
                />
                {canDrop && <IconButton size="sm" active={picking} aria-label="Pick a colour from the screen" onClick={pickFromScreen}><Pipette /></IconButton>}
            </div>
            {resolved.length > 0 && (
                <div className="ui-cp-swatches" role="group" aria-label="Theme colours">
                    {resolved.map(colour => (
                        <button
                            key={colour}
                            type="button"
                            className="ui-cp-swatch"
                            aria-label={colour}
                            aria-pressed={colour === hex}
                            style={{ ['--ui-cp-swatch' as string]: colour } as React.CSSProperties}
                            onClick={() => set(hexToHsv(colour))}
                        >
                            {colour === hex && <motion.span layoutId={ringId} className="ui-cp-ring" transition={{ type: 'spring', stiffness: 500, damping: 34 }} />}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

export interface ColorFieldProps extends ColorPickerProps {
    /** The name at the left of the field ("Accent"); also the accessible name. */
    label?: React.ReactNode;
    /** 'field': label left, hex and swatch right (the Dropdown field look). 'swatch': a round swatch only. */
    variant?: 'field' | 'swatch';
    /** Accessible name when the label is not text. */
    'aria-label'?: string;
    disabled?: boolean;
    /** Classes for the trigger. */
    triggerClassName?: string;
    /** Your own trigger element instead of the field or swatch (inside a button, use a span with role="button"). */
    trigger?: React.ReactElement;
}

/**
 * A colour control: a trigger that opens ColorPicker in the SDK Dropdown panel (same panel, motion and
 * placement as every dropdown). Use it wherever a colour is chosen; never `<input type="color">`.
 */
export function ColorField({ label, variant = 'field', 'aria-label': ariaLabel, disabled, triggerClassName = '', className = '', trigger: ownTrigger, ...picker }: ColorFieldProps) {
    const hex = normaliseHex(picker.value) ?? '#000000';
    const name = ariaLabel ?? (typeof label === 'string' ? label : 'Colour');
    const swatch = <span className="ui-cp-chip" style={{ ['--ui-cp-colour' as string]: hex } as React.CSSProperties} aria-hidden="true" />;
    const trigger = ownTrigger ?? (variant === 'swatch'
        ? <button type="button" disabled={disabled} aria-label={`${name}: ${hex}`} className={`ui-cp-swatch-trigger ${triggerClassName}`}>{swatch}</button>
        : (
            <button type="button" disabled={disabled} aria-label={`${name}: ${hex}`} className={`ui-dd-trigger ui-dd-md ui-dd-field ${triggerClassName}`}>
                {label != null && <span className="ui-dd-trigger-label">{label}</span>}
                <span className="ui-dd-trigger-value ui-cp-field-value">{hex}{swatch}</span>
            </button>
        ));
    return (
        <Dropdown trigger={trigger} popupRole="dialog" align="end" aria-label={name} className={`${variant === 'field' ? 'ui-cp-field' : ''} ${className}`}>
            <ColorPicker {...picker} />
        </Dropdown>
    );
}
