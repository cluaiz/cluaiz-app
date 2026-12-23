import type { LauncherSoundPreset } from './types';

function shapeNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    startOffset: number,
    dur: number,
    gainPeak: number,
    type: OscillatorType = 'sine',
    detune = 0,
): void {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (detune) osc.detune.setValueAtTime(detune, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + dur + 0.04);
}

export function playNotificationSound(preset: LauncherSoundPreset): void {
    if (preset === 'none' || typeof window === 'undefined') return;
    try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2800, ctx.currentTime);
        filter.Q.setValueAtTime(0.6, ctx.currentTime);

        const master = ctx.createGain();
        master.gain.setValueAtTime(0.85, ctx.currentTime);
        filter.connect(master);
        master.connect(ctx.destination);

        if (preset === 'chime') {
            shapeNote(ctx, filter, 659.25, 0, 0.42, 0.09, 'sine');
            shapeNote(ctx, filter, 659.25, 0, 0.25, 0.025, 'triangle', 4);
            shapeNote(ctx, filter, 987.77, 0.11, 0.55, 0.075, 'sine');
            shapeNote(ctx, filter, 1318.5, 0.11, 0.35, 0.02, 'sine');
        } else if (preset === 'ripple') {
            shapeNote(ctx, filter, 523.25, 0, 0.32, 0.07, 'sine');
            shapeNote(ctx, filter, 659.25, 0.08, 0.38, 0.065, 'sine');
            shapeNote(ctx, filter, 783.99, 0.16, 0.46, 0.06, 'sine');
            shapeNote(ctx, filter, 987.77, 0.24, 0.52, 0.035, 'sine');
        } else if (preset === 'pop') {
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(290, now);
            osc.frequency.exponentialRampToValueAtTime(660, now + 0.075);
            osc.frequency.exponentialRampToValueAtTime(520, now + 0.13);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(0.11, now + 0.008);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
            osc.connect(gain);
            gain.connect(filter);
            osc.start(now);
            osc.stop(now + 0.19);
            shapeNote(ctx, filter, 1046.5, 0.02, 0.09, 0.02, 'triangle');
        } else if (preset === 'bell') {
            shapeNote(ctx, filter, 880, 0, 0.72, 0.075, 'sine');
            shapeNote(ctx, filter, 1760, 0, 0.44, 0.028, 'sine', 3);
            shapeNote(ctx, filter, 2637, 0, 0.22, 0.012, 'sine');
        } else if (preset === 'pulse') {
            shapeNote(ctx, filter, 392, 0, 0.14, 0.085, 'sine');
            shapeNote(ctx, filter, 392, 0, 0.1, 0.02, 'triangle');
            shapeNote(ctx, filter, 493.88, 0.13, 0.24, 0.09, 'sine');
            shapeNote(ctx, filter, 493.88, 0.13, 0.16, 0.02, 'triangle');
        } else if (preset === 'sparkle') {
            shapeNote(ctx, filter, 783.99, 0, 0.34, 0.06, 'sine');
            shapeNote(ctx, filter, 1174.66, 0.07, 0.42, 0.055, 'sine');
            shapeNote(ctx, filter, 1567.98, 0.14, 0.56, 0.032, 'sine');
        } else if (preset === 'note') {
            shapeNote(ctx, filter, 698.46, 0, 0.28, 0.08, 'triangle');
            shapeNote(ctx, filter, 698.46, 0, 0.38, 0.05, 'sine');
            shapeNote(ctx, filter, 880, 0.12, 0.48, 0.075, 'sine');
        } else if (preset === 'whisper') {
            shapeNote(ctx, filter, 523.25, 0, 0.45, 0.04, 'sine');
            shapeNote(ctx, filter, 783.99, 0, 0.4, 0.015, 'sine');
        }

        window.setTimeout(() => { void ctx.close().catch(() => {}); }, 1050);
    } catch {
        /* Headless / autoplay-blocked environments safely ignore audio */
    }
}
