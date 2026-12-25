import { useEffect, useRef, useState } from 'react';

/** An answer writes many words a second; a visual follows them in steps, so the page stays smooth */
const STEP_MS = 160;
/** Quiet this long, the text is taken as it is, its last line too */
const PAUSE_MS = 500;
/** Quiet this long, the block is not being written any more */
const DONE_MS = 1500;
/** A block that is this long when it is first seen comes from a saved answer, or its start was missed */
const SAVED = 200;

export interface Written {
    /** Whole lines while the block grows, so a half number is never drawn; then all of it */
    text: string;
    /** Nothing has come for a while: what is not a visual by now is none */
    done: boolean;
}

/** The text of a block that a model may still be writing. */
export function useWritten(value: string): Written {
    const [written, setWritten] = useState<Written>(() => ({ text: value, done: value.length > SAVED }));
    const seen = useRef(value), latest = useRef(value), drawn = useRef(0);
    const step = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => {
        latest.current = value;
        if (seen.current !== value) {
            seen.current = value;
            step.current ??= setTimeout(() => {
                step.current = undefined;
                drawn.current = performance.now();
                setWritten({ text: latest.current.slice(0, latest.current.lastIndexOf('\n') + 1), done: false });
            }, Math.max(0, drawn.current + STEP_MS - performance.now()));
        }
        const pause = setTimeout(() => setWritten(now => now.text === value ? now : { text: value, done: false }), PAUSE_MS);
        const done = setTimeout(() => setWritten(now => now.done && now.text === value ? now : { text: value, done: true }), DONE_MS);
        return () => { clearTimeout(pause); clearTimeout(done); };
    }, [value]);
    useEffect(() => () => { clearTimeout(step.current); step.current = undefined; }, []);
    return written;
}
