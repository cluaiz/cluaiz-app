import { useReducedMotion } from 'framer-motion';
import { motionSpring } from '../motion/tokens';

interface ScrollRevealOptions {
    disabled?: boolean;
    amount?: number | 'some' | 'all';
    scale?: number;
}

/**
 * Viewport-only animation; native scrolling and the element's layout stay unchanged.
 *
 * The hidden state only shrinks the element toward its centre and never moves it, and it hides only when no
 * part is in view ('some'). Before, the default was "half visible" plus a 12px slide down: an item cut by the
 * top edge of the chat list shrank, which changed how much of it was visible, which showed it again, in a loop
 * (the top chat in the sidebar blinked, owner 2026-11-29). Shrinking a fully hidden item cannot bring it back.
 */
export function useScrollReveal({ disabled = false, amount = 'some', scale = 0.8 }: ScrollRevealOptions = {}) {
    const reduceMotion = useReducedMotion();
    const visible = { scale: 1, opacity: 1 };
    return {
        initial: false as const,
        animate: disabled || reduceMotion ? visible : { scale, opacity: 0 },
        whileInView: visible,
        viewport: { amount, once: false },
        transition: { ...motionSpring.reveal, opacity: { duration: 0.18 } },
    };
}
