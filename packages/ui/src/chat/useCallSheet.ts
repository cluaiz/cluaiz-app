import React from 'react';
import { animate, useMotionValue, type MotionValue } from 'framer-motion';
import { motionDuration, motionEase } from '../motion/tokens';
import { useReducedMotion } from '../motion/useReducedMotion';

/** A pointer that moved less than this (px) was a click. */
const CLICK = 4;
/** Let go past this part of the way from the small form to the large one, it goes on; before it, it goes back. */
const NEAR = 0.4;

export interface CallSheet {
    form: 'small' | 'moving' | 'large';
    /** The height of the voice above the message box (px). */
    height: MotionValue<number>;
    /** Where the line leads: up to the large form or down to the small one. */
    way: 'up' | 'down';
    /** A finger or the mouse holds the line. */
    held: boolean;
    show(large: boolean): void;
    /** For the line that can be pulled. */
    grip: { onPointerDown: React.PointerEventHandler; onClick(): void; onKeyDown: React.KeyboardEventHandler };
}

/**
 * The height of the voice. It has two forms: small, right over the message box, and large, up to the middle of the chat. The line is clicked
 * or pulled from one to the other. Only a number moves, so nothing is rendered again on the way. `live`: a call that ends goes
 * back to small. `full`: the height of the large form now.
 */
export function useCallSheet({ live, small, full }: { live: boolean; small: number; full(): number }): CallSheet {
    const reduce = useReducedMotion(), height = useMotionValue(small), latest = React.useRef(full);
    latest.current = full;
    const [form, setForm] = React.useState<CallSheet['form']>('small'), [way, setWay] = React.useState<CallSheet['way']>('up'), [held, setHeld] = React.useState(false);
    const pulled = React.useRef(false), run = React.useRef<{ stop(): void } | null>(null), drop = React.useRef<() => void>(() => {});
    const now = React.useRef(form);
    const to = React.useCallback((next: CallSheet['form']) => { now.current = next; setForm(next); }, []);
    const go = React.useCallback((last: 'large' | 'small') => {
        const end = last === 'large' ? latest.current() : small;
        run.current?.stop();
        setWay(last === 'large' ? 'down' : 'up');
        if (Math.abs(height.get() - end) < 1) { height.set(end); to(last); return; }
        if (now.current !== 'small' || last === 'large') to('moving');
        run.current = animate(height, end, { duration: reduce ? 0 : motionDuration.slow, ease: motionEase.standard, onComplete: () => to(last) });
    }, [height, reduce, small, to]);
    const show = React.useCallback((large: boolean) => go(large ? 'large' : 'small'), [go]);
    React.useEffect(() => { if (!live) { drop.current(); if (now.current !== 'small') show(false); } }, [live, show]);
    React.useEffect(() => () => { run.current?.stop(); drop.current(); }, []);

    const onPointerDown = (event: React.PointerEvent) => {
        if (event.button !== 0 || !live) return;
        pulled.current = false;
        setHeld(true);
        const { pointerId, clientY } = event, top = latest.current(), large = now.current === 'large';
        let from = 0;
        const move = (next: PointerEvent) => {
            if (next.pointerId !== pointerId || (!pulled.current && Math.abs(next.clientY - clientY) < CLICK)) return;
            if (!pulled.current) { pulled.current = true; run.current?.stop(); from = height.get(); to('moving'); }
            setWay(next.clientY < clientY ? 'up' : 'down');
            height.set(Math.max(small, Math.min(top, from + clientY - next.clientY)));
        };
        const up = (next: PointerEvent) => {
            if (next.pointerId !== pointerId) return;
            drop.current();
            if (!pulled.current) return;
            // The click that ends the movement comes after this
            setTimeout(() => { pulled.current = false; });
            go(height.get() > small + (top - small) * (large ? 1 - NEAR / 2 : NEAR) ? 'large' : 'small');
        };
        drop.current = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
            setHeld(false);
            drop.current = () => {};
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
    };
    return { form, height, way, held, show, grip: { onPointerDown,
        onClick: () => { if (!pulled.current && live) show(now.current === 'small'); },
        onKeyDown: event => { if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return; event.preventDefault(); show(event.key === 'ArrowUp'); } } };
}
