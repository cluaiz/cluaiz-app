import React from 'react';

/** Rough speaking pace for the time line: browsers report no total duration for speechSynthesis. */
const CHARS_PER_SECOND = 14;

export interface BrowserSpeech {
    /** The browser has speechSynthesis. */
    supported: boolean;
    id?: string;
    playing: boolean;
    progress: number;
    duration: number;
    level: number;
    speak(id: string, text: string): void;
    play(): void;
    pause(): void;
    seek(fraction: number): void;
    stop(): void;
}

/**
 * Reads text aloud with the browser's speechSynthesis. Progress comes from the utterance's boundary events
 * (charIndex), so the time line follows the words really spoken; seeking restarts from that character.
 */
export function useBrowserSpeech(): BrowserSpeech {
    const [id, setId] = React.useState<string>();
    const [playing, setPlaying] = React.useState(false);
    const [char, setChar] = React.useState(0);
    const [level, setLevel] = React.useState(0);
    const text = React.useRef('');
    const current = React.useRef<SpeechSynthesisUtterance | null>(null);
    const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

    const start = (from: number) => {
        if (!supported) return;
        const synth = window.speechSynthesis;
        synth.cancel();
        const u = new SpeechSynthesisUtterance(text.current.slice(from));
        u.onboundary = e => { setChar(from + e.charIndex); setLevel(0.6 + Math.random() * 0.4); };
        u.onend = () => { if (u === current.current) { setPlaying(false); setChar(text.current.length); setLevel(0); } };
        current.current = u;
        setChar(from);
        setPlaying(true);
        synth.speak(u);
    };
    const stop = () => { current.current = null; if (supported) window.speechSynthesis.cancel(); setPlaying(false); setId(undefined); setChar(0); setLevel(0); };
    React.useEffect(() => () => { if (supported) window.speechSynthesis.cancel(); }, [supported]);

    return {
        supported, id, playing, level, progress: char / CHARS_PER_SECOND, duration: text.current.length / CHARS_PER_SECOND,
        speak(next, words) { text.current = words.replace(/[*_`#>|~]+/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1'); setId(next); start(0); },
        play() {
            if (!supported) return;
            if (window.speechSynthesis.paused) { window.speechSynthesis.resume(); setPlaying(true); }
            else start(char >= text.current.length ? 0 : char);
        },
        pause() { if (supported) window.speechSynthesis.pause(); setPlaying(false); setLevel(0); },
        seek(fraction) { start(Math.floor(fraction * text.current.length)); },
        stop,
    };
}
