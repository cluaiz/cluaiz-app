import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@cluaiz/ui/button';

/** Long enough to read a name, a line and a reason */
const STAY_MS = 8_000;
const FIRST_MS = 2_000;
/** The system's setting, or the App's own */
export const lessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('reduce-motion');

export interface StoreSlide { key: string; name: string; content: ReactNode }

/**
 * One card of the grid that slides through several items. The row is a scroll row with snap points, so a finger moves it too.
 * It moves on by itself and waits while the pointer or the keyboard is on it, while the window is hidden, and while `stopped`.
 * `turn` puts its moves after those of the cards before it, so two cards never move at once.
 */
export function StoreSlides({ label, look, tone, slides, turn, stopped, children }: { label: string; look: 'large' | 'side' | 'small'; tone?: string; slides: StoreSlide[]; turn: number; stopped: boolean; children?: ReactNode }) {
    const row = useRef<HTMLDivElement>(null), [at, setAt] = useState(0), [held, setHeld] = useState(false), moved = useRef(false), count = slides.length;
    const show = useCallback((next: number) => {
        moved.current = true;
        row.current?.scrollTo({ left: next * row.current.clientWidth, behavior: lessMotion() ? 'auto' : 'smooth' });
    }, []);
    useEffect(() => {
        if (stopped || held || count < 2) return;
        let timer: ReturnType<typeof setTimeout>;
        const wait = (ms: number) => { timer = setTimeout(() => { if (document.hidden) wait(STAY_MS); else show((at + 1) % count); }, ms); };
        wait(STAY_MS + (moved.current ? 0 : turn * FIRST_MS));
        return () => clearTimeout(timer);
    }, [stopped, held, count, at, turn, show]);
    // Another width of the page keeps the slide that is shown
    const shown = useRef(at);
    shown.current = at;
    useEffect(() => {
        const element = row.current;
        if (!element) return;
        const watch = new ResizeObserver(() => { element.scrollLeft = shown.current * element.clientWidth; });
        watch.observe(element);
        return () => watch.disconnect();
    }, []);
    return <section className="store-slides" data-look={look} data-tone={tone} data-many={count > 1 || undefined} aria-roledescription="carousel" aria-label={label}
        onPointerEnter={event => { if (event.pointerType === 'mouse') setHeld(true); }} onPointerLeave={() => setHeld(false)}
        onFocus={event => { if (event.target.matches(':focus-visible')) setHeld(true); }} onBlur={() => setHeld(false)}>
        <div ref={row} className="store-slides-row" onScroll={event => { const { scrollLeft, clientWidth } = event.currentTarget; if (clientWidth) setAt(Math.min(count - 1, Math.round(scrollLeft / clientWidth))); }}>
            {slides.map((slide, index) => <div key={slide.key} className="store-slide" inert={index !== at}>{slide.content}</div>)}
        </div>
        {count > 1 && <div className="store-slides-bar">
            {slides.map((slide, index) => <Button key={slide.key} variant="bare" className="store-slide-dot" aria-label={`Show ${slide.name}`} aria-current={index === at || undefined} onClick={() => show(index)} />)}
            {children}
        </div>}
    </section>;
}
