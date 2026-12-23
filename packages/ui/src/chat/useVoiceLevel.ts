import React from 'react';

/** Reads a loudness on every animation frame while `active`. It falls slowly, so speech does not flicker. */
export function useVoiceLevel(level: number | (() => number) | undefined, active: boolean): number | undefined {
    const [now, setNow] = React.useState(0);
    const latest = React.useRef(level);
    latest.current = level;
    const read = active && typeof level === 'function';
    React.useEffect(() => {
        if (!read) return;
        let shown = 0, frame = 0;
        const step = () => {
            const ask = latest.current;
            shown = Math.max(typeof ask === 'function' ? ask() : 0, shown * 0.88);
            // Steps of 2% are not seen, and equal values draw nothing
            setNow(Math.round(shown * 50) / 50);
            frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        return () => { cancelAnimationFrame(frame); setNow(0); };
    }, [read]);
    return typeof level === 'function' ? now : level;
}
