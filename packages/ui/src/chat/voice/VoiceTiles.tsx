import React from 'react';
import { Button } from '../../button';
import { useReducedMotion } from '../../motion/useReducedMotion';
import { VOICE_LIGHT, VOICE_STYLES, isDark, voiceColours, type ChatVoiceLook } from './look';
import { HISTORY, HISTORY_MS, WAVE, createVoice } from './renderer';
import { sharesOf, writeWave } from './wave';
import { readTheme } from './VoiceDrawing';

/** Time between two pictures of the tiles (ms). */
const EVERY = 32;
/** A sample voice: words of different length with short pauses. */
const speech = (seconds: number) => {
    const word = seconds * 2.6, at = Math.floor(word), some = (n: number) => { const y = Math.sin(n * 91.7) * 4375.5; return y - Math.floor(y); };
    return some(at) < .16 ? .03 : (.45 + .55 * some(at + 9)) * Math.sin(Math.PI * Math.min(1, (word - at) * 1.15)) ** .7;
};

/** The styles to choose from, each as a small moving picture in the colours of the look. One canvas lies behind all of them, so they all move at once. */
export function VoiceTiles({ look, onChange }: { look: ChatVoiceLook; onChange(style: string): void }) {
    const list = React.useRef<HTMLDivElement>(null), latest = React.useRef(look), calm = useReducedMotion(), [simple, setSimple] = React.useState(false);
    latest.current = look;
    React.useEffect(() => {
        const holder = list.current!, own = document.createElement('canvas'), voice = createVoice(own), tiles = [...holder.querySelectorAll<HTMLElement>('[data-tile]')], history = new Float32Array(HISTORY), wave = new Float32Array(WAVE), talking = sharesOf('out');
        if (!voice || voice.simple) { setSimple(true); return; }
        own.className = 'absolute inset-0 w-full h-full pointer-events-none';
        own.setAttribute('aria-hidden', 'true');
        holder.prepend(own);
        let width = 0, height = 0, places: { x: number; y: number; width: number; height: number }[] = [], theme = readTheme(holder), read = 0, frame = 0, drawn = 0;
        const measure = () => {
            ({ clientWidth: width, clientHeight: height } = holder);
            // The holder is the offset parent of every tile
            places = tiles.map(({ offsetLeft: x, offsetTop: y, offsetWidth, offsetHeight }) => ({ x, y, width: offsetWidth, height: offsetHeight }));
        };
        const draw = (now: number) => {
            if (!width || !height || document.hidden) return;
            if (now - read > 400) { theme = readTheme(holder); read = now; }
            const seconds = calm ? 1.2 : now / 1000, scale = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)), w = Math.round(width * scale), h = Math.round(height * scale), colours = voiceColours(latest.current, theme);
            if (own.width !== w || own.height !== h) { own.width = w; own.height = h; }
            for (let i = 0; i < HISTORY; i += 1) history[i] = speech(seconds - i * HISTORY_MS / 1000 + 100);
            places.forEach((place, i) => voice.draw({ style: VOICE_STYLES[i], width, height, scale, place: { ...place, box: place.width }, clip: { ...place, alone: true }, time: seconds, level: history[0], shine: 0, wave: writeWave(wave, VOICE_STYLES[i], talking, history, seconds), awake: 1, soft: VOICE_LIGHT, colours, background: theme.background, dark: isDark(theme.background), detail: 1 }));
        };
        const sizes = new ResizeObserver(() => { measure(); draw(performance.now()); });
        sizes.observe(holder);
        const step = (now: number) => { if (now - drawn >= (calm ? 400 : EVERY) - 2) { drawn = now; draw(now); } frame = requestAnimationFrame(step); };
        frame = requestAnimationFrame(step);
        return () => { cancelAnimationFrame(frame); sizes.disconnect(); voice.dispose(); own.remove(); };
    }, [calm]);
    if (simple) return <p className="text-sm text-[var(--text-secondary)]">This computer draws the voice as a soft light. Other styles need a graphics card.</p>;
    return <div ref={list} role="radiogroup" aria-label="Style" className="relative grid grid-cols-4 gap-xs">{VOICE_STYLES.map(style => <Button key={style} variant="bare" type="button" role="radio" aria-checked={look.style === style} onClick={() => onChange(style)}
        className="static min-w-0 flex flex-col items-center gap-0.5 px-1 pt-1 pb-1 rounded-[var(--radius-md)] cursor-pointer text-xs text-[var(--text-secondary)] hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)] aria-checked:bg-[var(--state-selected,var(--state-hover))] aria-checked:text-[var(--text-primary)]">
        <span data-tile aria-hidden="true" className="block w-full h-14" />{style}</Button>)}</div>;
}
