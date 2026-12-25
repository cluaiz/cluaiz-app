import React from 'react';
import { useReducedMotion } from '../../motion/useReducedMotion';
import type { ChatVoiceLook } from './look';
import type { VoicePlace } from './renderer';
import { VoiceDrawing } from './VoiceDrawing';
import type { VoiceFlow } from './wave';

/** Time between two pictures (ms): 60 a second while somebody talks, 48 in silence where the screen allows it, and a look now and then while nobody can see it. */
const EVERY = { loud: 16, quiet: 22, hidden: 500 } as const;

/** Gives the light of the voice to the elements marked with `data-voice-light`. A CSS variable on their parent would make the browser work out the style of the whole message box for every picture; the opacity of a layer costs nothing. */
function shineOn(parent: HTMLElement, shine: number, shades: string): void {
    for (const element of parent.querySelectorAll<HTMLElement>('[data-voice-light]')) {
        const { style, dataset } = element;
        if (dataset.voiceLight !== 'edge') style.opacity = (dataset.voiceLight === 'around' ? .03 + shine * 1.4 : shine).toFixed(3);
        if (dataset.shades !== shades) { dataset.shades = shades; style.background = shades; }
    }
}

/** The voice of a call, for as long as this component lives. It is made when the first canvas is shown. */
export function useVoiceDrawing(): () => VoiceDrawing {
    const own = React.useRef<VoiceDrawing | null>(null);
    React.useEffect(() => () => { own.current?.dispose(); own.current = null; }, []);
    return React.useCallback(() => {
        // While the App is developed, a changed drawing takes the place of the old one in a call that runs
        if (own.current && !(own.current instanceof VoiceDrawing)) { (own.current as VoiceDrawing).dispose(); own.current = null; }
        return own.current ??= new VoiceDrawing();
    }, []);
}

export interface VoiceCanvasProps {
    voice: () => VoiceDrawing;
    look: ChatVoiceLook;
    flow: VoiceFlow;
    level?(): number;
    sign?: string | null;
    /** The part of the canvas that the voice fills now. Default: all of it. */
    place?(): VoicePlace;
    /** An element that shows the same light inside the message box. */
    light?: React.RefObject<HTMLElement | null>;
    className?: string;
}

/** The place of the voice's canvas: it is drawn only while it can be seen. The canvas itself goes from place to place. */
export function VoiceCanvas({ voice, className = '', ...rest }: VoiceCanvasProps) {
    const holder = React.useRef<HTMLDivElement>(null), latest = React.useRef(rest), calm = useReducedMotion();
    latest.current = rest;
    React.useLayoutEffect(() => {
        const drawing = voice(), own = holder.current!;
        drawing.canvas.className = 'block w-full h-full';
        own.append(drawing.canvas);
        let frame = 0, timer: ReturnType<typeof setTimeout> | undefined, drawn = 0, every: number = EVERY.loud, seen = true;
        const draw = (now: number) => {
            const { look, flow, level, sign, place, light } = latest.current;
            const next = drawing.draw({ look, flow, level: level?.() ?? 0, sign, calm, place: place?.() ?? { x: 0, y: 0, width: own.clientWidth, height: own.clientHeight } }, now, every);
            if (light?.current) shineOn(light.current, drawing.shine, drawing.shades);
            return next;
        };
        const step = (now: number) => {
            // A screen's pictures come a little early or late
            if (now - drawn < every - 3) { frame = requestAnimationFrame(step); return; }
            const state = seen ? draw(now) : 'hidden';
            drawn = now;
            every = EVERY[state];
            if (state === 'hidden') timer = setTimeout(() => { every = EVERY.loud; frame = requestAnimationFrame(step); }, EVERY.hidden);
            else frame = requestAnimationFrame(step);
        };
        const watch = new IntersectionObserver(list => { seen = list[list.length - 1].isIntersecting; });
        watch.observe(own);
        // At once, so the canvas is never empty in its new place
        draw(performance.now());
        frame = requestAnimationFrame(step);
        return () => { cancelAnimationFrame(frame); clearTimeout(timer); watch.disconnect(); if (drawing.canvas.parentElement === own) drawing.canvas.remove(); };
    }, [voice, calm]);
    return <div ref={holder} data-voice={rest.flow} aria-hidden="true" className={`pointer-events-none ${className}`} />;
}
