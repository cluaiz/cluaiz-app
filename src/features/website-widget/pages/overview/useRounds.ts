import { useEffect, useRef, useState } from 'react';
import type { WidgetSource } from '../../data/source.ts';
import { useNews } from '../inbox/useInbox.ts';

/** News comes with every message of every visitor. The work of now is read again after 3 seconds, the numbers of days at most once a minute. */
export const WORK_MS = 3_000, NUMBERS_MS = 60_000;
export function useRounds(source: WidgetSource): { work: number; numbers: number; live: boolean; again(): void } {
    const [work, setWork] = useState(0), [numbers, setNumbers] = useState(0), timers = useRef<{ work?: ReturnType<typeof setTimeout>; numbers?: ReturnType<typeof setTimeout> }>({});
    const later = (which: 'work' | 'numbers', ms: number, set: typeof setWork) => { timers.current[which] ??= setTimeout(() => { timers.current[which] = undefined; set(at => at + 1); }, ms); };
    const live = useNews(source, () => { later('work', WORK_MS, setWork); later('numbers', NUMBERS_MS, setNumbers); });
    useEffect(() => { const running = timers.current; return () => { clearTimeout(running.work); clearTimeout(running.numbers); running.work = running.numbers = undefined; }; }, []);
    return { work, numbers, live, again: () => { setWork(at => at + 1); setNumbers(at => at + 1); } };
}
