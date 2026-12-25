/**
 * Sounds made in code with Web Audio: no audio file ships with the App, so each adds 0 bytes to the installer.
 * `at` and `len` are seconds; `to` slides the pitch to that frequency over the note.
 */
export interface SynthNote { freq: number; at: number; len: number; to?: number; wave?: OscillatorType; gain?: number }
export const SYNTH_NOTES: Record<string, SynthNote[]> = {
    'synth:pop': [{ freq: 520, to: 260, at: 0, len: 0.09, gain: 0.8 }],
    'synth:tick': [{ freq: 2400, at: 0, len: 0.03, wave: 'square', gain: 0.25 }],
    'synth:swoosh': [{ freq: 300, to: 1400, at: 0, len: 0.18, wave: 'triangle', gain: 0.35 }],
    'synth:droplet': [{ freq: 1400, to: 600, at: 0, len: 0.12, gain: 0.6 }, { freq: 900, at: 0.08, len: 0.1, gain: 0.25 }],
    'synth:soft-ping': [{ freq: 1046, at: 0, len: 0.5, gain: 0.5 }],
    'synth:two-note': [{ freq: 784, at: 0, len: 0.25, gain: 0.5 }, { freq: 1175, at: 0.12, len: 0.4, gain: 0.5 }],
    'synth:marimba': [{ freq: 659, at: 0, len: 0.25, wave: 'triangle' }, { freq: 784, at: 0.1, len: 0.25, wave: 'triangle' }, { freq: 1046, at: 0.2, len: 0.35, wave: 'triangle' }],
    'synth:glass': [{ freq: 2093, at: 0, len: 0.4, gain: 0.35 }, { freq: 3136, at: 0, len: 0.25, gain: 0.15 }],
    'synth:success': [{ freq: 523, at: 0, len: 0.5, gain: 0.4 }, { freq: 659, at: 0.07, len: 0.5, gain: 0.4 }, { freq: 784, at: 0.14, len: 0.6, gain: 0.4 }],
    'synth:knock': [{ freq: 180, to: 90, at: 0, len: 0.12, gain: 0.9 }, { freq: 180, to: 90, at: 0.16, len: 0.12, gain: 0.9 }],
    'synth:double-beep': [{ freq: 880, at: 0, len: 0.09, wave: 'square', gain: 0.25 }, { freq: 880, at: 0.14, len: 0.09, wave: 'square', gain: 0.25 }],
    'synth:descend': [{ freq: 660, at: 0, len: 0.2, wave: 'triangle' }, { freq: 440, at: 0.15, len: 0.35, wave: 'triangle' }],
};

/**
 * The sounds of a call and its agents: one soft plucked voice, each under 300 ms. Up: begins, on, done. Down: ends, off,
 * failed. The same note twice: a question. A note is loud for a moment only, shorter than what the call's TurnDetector takes
 * for a voice, so a microphone that hears it does not start a turn (test/call_sounds.test.ts).
 */
export const CALL_NOTES = {
    'call-start': [{ freq: 587, at: 0, len: 0.2, gain: 0.5 }, { freq: 880, at: 0.08, len: 0.2, gain: 0.5 }],
    'call-end': [{ freq: 880, at: 0, len: 0.2, gain: 0.45 }, { freq: 587, at: 0.08, len: 0.2, gain: 0.5 }],
    'microphone-off': [{ freq: 660, to: 440, at: 0, len: 0.16, gain: 0.45 }],
    'microphone-on': [{ freq: 440, to: 660, at: 0, len: 0.16, gain: 0.45 }],
    'agent-start': [{ freq: 784, at: 0, len: 0.18, gain: 0.35 }],
    'agent-done': [{ freq: 784, at: 0, len: 0.2, gain: 0.4 }, { freq: 1175, at: 0.08, len: 0.2, gain: 0.4 }],
    asks: [{ freq: 988, at: 0, len: 0.16, gain: 0.5 }, { freq: 988, at: 0.12, len: 0.16, gain: 0.5 }],
    failed: [{ freq: 392, at: 0, len: 0.18, gain: 0.6 }, { freq: 294, at: 0.09, len: 0.19, gain: 0.6 }],
} satisfies Record<string, SynthNote[]>;
/** Quieter than the sounds of the chat: these come while people talk. */
export const CALL_VOLUME = 0.5;

/** Puts notes on the clock of a sound output, from `now` on. */
export function scheduleNotes(ctx: BaseAudioContext, out: AudioNode, notes: SynthNote[], now: number): void {
    for (const note of notes) {
        const osc = ctx.createOscillator(), gain = ctx.createGain(), start = now + note.at;
        osc.type = note.wave ?? 'sine';
        osc.frequency.setValueAtTime(note.freq, start);
        if (note.to) osc.frequency.exponentialRampToValueAtTime(note.to, start + note.len);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(note.gain ?? 0.6, start + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + note.len);
        osc.connect(gain);
        gain.connect(out);
        osc.start(start);
        osc.stop(start + note.len + 0.02);
    }
}
