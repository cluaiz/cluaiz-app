import React from 'react';
import { PlayIcon, PauseIcon } from '@animateicons/react/lucide';
import { Loader2, X } from '../icon';

/** Bar heights (px) of the waveform: an organic speech profile, 5px to 26px. */
export const CHAT_AUDIO_DECK_BARS = [
    6, 10, 14, 18, 12, 16, 22, 17, 23, 14,
    19, 25, 18, 11, 16, 22, 19, 14, 22, 26,
    19, 15, 23, 25, 18, 13, 20, 26, 21, 15,
    23, 17, 12, 19, 25, 18, 13, 21, 19, 15,
    23, 18, 12, 16, 22, 16, 19, 14, 18, 12,
    16, 10, 14, 18, 13, 9, 7, 5,
];

export interface ChatAudioDeckProps {
    playing: boolean;
    loading?: boolean;
    /** Seconds played and the total; duration 0 shows only the played time. */
    progress: number;
    duration: number;
    /** Sound level 0..1 for the whole bar, or one level per bar (CHAT_AUDIO_DECK_BARS.length). */
    level?: number | number[];
    /** Following an answer that is still being written: no seeking, pulsing bars. */
    live?: boolean;
    /** Tooltip of the time button. */
    title?: string;
    onPlay(): void;
    onPause(): void;
    /** Seek to a fraction 0..1; without it the waveform is not clickable. */
    onSeek?(fraction: number): void;
    onClose(): void;
    /** Click on the time (the App jumps to the word being spoken). */
    onTimeClick?(): void;
    /** Playback speed pill; hidden without onSpeedChange. */
    speed?: number;
    onSpeedChange?(): void;
    error?: string | null;
    className?: string;
}

export const formatDeckTime = (secs: number) => {
    if (!secs || isNaN(secs) || secs < 0) return '00:00';
    return `${Math.floor(secs / 60).toString().padStart(2, '0')}:${Math.floor(secs % 60).toString().padStart(2, '0')}`;
};

/** The sound bar of a message read aloud: play/pause, a seekable waveform, the time, speed and a close button. Pure: the host owns the audio. */
export function ChatAudioDeck({ playing, loading = false, progress, duration, level = 0, live = false, title = 'Click to jump to active spoken word in chat',
    onPlay, onPause, onSeek, onClose, onTimeClick, speed, onSpeedChange, error, className = '' }: ChatAudioDeckProps) {
    const wave = React.useRef<HTMLDivElement>(null);
    const [hover, setHover] = React.useState<number | null>(null);
    const [dragging, setDragging] = React.useState(false);
    const seekable = !live && Boolean(onSeek);
    const fractionAt = (clientX: number) => {
        const rect = wave.current?.getBoundingClientRect();
        return rect && rect.width > 0 ? Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)) : null;
    };
    const seek = (clientX: number) => { const f = fractionAt(clientX); if (f !== null) onSeek?.(f); };
    React.useEffect(() => {
        if (!dragging) return;
        const move = (e: MouseEvent) => seek(e.clientX);
        const up = () => setDragging(false);
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', up);
        return () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
    }, [dragging]); // eslint-disable-line react-hooks/exhaustive-deps
    const percent = duration > 0 ? Math.min(100, Math.max(0, (progress / duration) * 100)) : 0;
    const bars = CHAT_AUDIO_DECK_BARS.length;

    return <div className={`group/deck relative w-full max-w-full font-[family-name:var(--font-family)] select-none ${className}`} data-chat-audio-deck>
        <div className="relative">
            <div className="relative flex items-center justify-between gap-md px-3.5 py-sm rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] border border-[var(--border-color)]/70 shadow-[var(--shadow-lg)] backdrop-blur-md transition-all duration-normal overflow-hidden">
                <button type="button" onClick={() => (playing ? onPause() : onPlay())} title={playing ? 'Pause' : 'Play'}
                    className="flex items-center justify-center text-[var(--accent-color)] hover:text-[var(--text-primary)] transition-colors active:scale-90 cursor-pointer flex-shrink-0 z-sticky p-xs">
                    {loading ? <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-color)]" />
                        : playing ? <PauseIcon size={18} isAnimated /> : <PlayIcon size={18} isAnimated className="ml-0.5" />}
                </button>

                <div ref={wave} title={live ? 'Streaming audio…' : 'Click or drag across waveform to seek'}
                    onClick={e => { if (seekable) seek(e.clientX); }}
                    onMouseDown={e => { if (seekable) { setDragging(true); seek(e.clientX); } }}
                    onMouseMove={e => { if (seekable) { const f = fractionAt(e.clientX); if (f !== null) setHover(f); } }}
                    onMouseLeave={() => setHover(null)}
                    className={`flex-1 relative flex items-center justify-between gap-[2px] h-7 px-xs mx-sm select-none ${seekable ? 'cursor-pointer group/wave' : 'cursor-default'}`}>
                    {CHAT_AUDIO_DECK_BARS.map((base, idx) => {
                        const ratio = (idx + 0.5) / bars;
                        const played = !live && ratio <= percent / 100;
                        const hovered = seekable && hover !== null && ratio <= hover;
                        const freq = playing ? (Array.isArray(level) ? level[idx] ?? 0 : level * (0.55 + 0.45 * Math.sin(idx * 1.7 + progress * 9) ** 2)) : 0;
                        const height = playing ? Math.round(3.5 + freq * (base - 3.5)) : 3.5;
                        const delay = `${(idx / bars) * (loading ? 1.5 : 2.0)}s`;
                        return <span key={idx} style={{ height: loading ? undefined : `${height}px`, animationDelay: loading || live ? delay : undefined }}
                            className={`w-[2.5px] rounded-full transition-all duration-fast flex-shrink-0 ${loading ? 'cluaiz-loading-bar bg-[var(--accent-color)]/80'
                                : live ? (playing ? 'cluaiz-pulse-bar bg-[var(--accent-color)]/80' : 'bg-[var(--accent-color)]/40 opacity-40')
                                : played ? 'bg-[var(--accent-color)]/80 shadow-[0_0_4px_var(--accent-color)]/25'
                                : hovered ? 'bg-[var(--accent-color)]/50' : 'bg-[var(--text-muted)]/55'}`} />;
                    })}
                </div>

                <div className="flex items-center gap-sm flex-shrink-0 z-sticky">
                    <button type="button" onClick={onTimeClick} title={title}
                        className="text-px-10.5 font-mono font-medium text-[var(--text-muted)] hover:text-[var(--accent-color)] hover:underline whitespace-nowrap transition-colors cursor-pointer select-none">
                        {live ? (loading ? 'Preparing…' : formatDeckTime(progress)) : `${formatDeckTime(progress)} / ${formatDeckTime(duration)}`}
                    </button>
                    {onSpeedChange && <button type="button" onClick={onSpeedChange} title="Click to cycle playback speed"
                        className="px-1.5 py-0.5 text-px-10.5 font-mono font-semibold rounded-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-95 transition-all select-none cursor-pointer">
                        {speed ?? 1}x
                    </button>}
                </div>
            </div>

            {/* Close button centred on the bar's bottom border, shown on hover */}
            <button type="button" onClick={onClose} title="Close audio player"
                className="absolute left-1/2 -translate-x-1/2 -bottom-2.5 z-20 flex items-center justify-center w-5 h-5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--accent-color)] hover:scale-110 active:scale-95 shadow-[var(--shadow-md)] opacity-0 pointer-events-none group-hover/deck:opacity-100 group-hover/deck:pointer-events-auto transition-all duration-fast cursor-pointer">
                <X className="w-3 h-3" />
            </button>
        </div>
        {/* mt-md keeps the text clear of the close button on the bar's bottom edge */}
        {error && <p role="alert" className="mt-md px-xs text-sm text-[var(--text-secondary)]">{error.replace(/\.?\s*$/, '.')} Press Play to retry.</p>}
    </div>;
}
