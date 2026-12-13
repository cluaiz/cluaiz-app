import { motion, type HTMLMotionProps } from 'framer-motion';
import { useScrollReveal } from '../hooks/useScrollReveal';

export interface RevealProps extends HTMLMotionProps<'div'> {
    /** Show the element without the animation (for example while a list is streaming or in selection mode). */
    disabled?: boolean;
    /** How much of the element must be in view to show it. 'some' (default) avoids blinking at the list edge. */
    amount?: number | 'some' | 'all';
    /** Size while hidden; the element grows from it to 1. Default 0.8. */
    scale?: number;
}

/**
 * Scroll reveal as an element: its content grows and fades in when it scrolls into view and hides again when
 * it leaves. Same behaviour as the useScrollReveal hook (sidebar chat cards, chat messages), for code that
 * wants a wrapper instead of spreading props. Reduce motion shows it at once.
 */
export function Reveal({ disabled, amount, scale, ...rest }: RevealProps) {
    const reveal = useScrollReveal({ disabled, amount, scale });
    return <motion.div {...reveal} {...rest} />;
}
