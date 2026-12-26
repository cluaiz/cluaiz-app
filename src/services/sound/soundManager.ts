import { useNotificationStore } from '../../store/ui/useNotificationStore';
import { appSound } from '../audio/appSound';
import { CALL_NOTES, CALL_VOLUME, SYNTH_NOTES, scheduleNotes, type SynthNote } from './synthSounds';

class SoundManager {
    private audioCache: Map<string, HTMLAudioElement> = new Map();

    private getAudio(filename: string): HTMLAudioElement {
        const path = `/assets/lottie/${filename}`;
        let audio = this.audioCache.get(path);
        if (!audio) {
            audio = new Audio(path);
            audio.preload = 'auto';
            this.audioCache.set(path, audio);
        }
        return audio;
    }

    /**
     * Synthesizes pure Web Audio tones (e.g. crystal bell, warning pulse).
     */
    private playSynth(synthId: string, volumeScale: number = 1.0, own?: SynthNote[]): Promise<void> {
        try {
            if (typeof window === 'undefined') return Promise.resolve();
            const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext })?.webkitAudioContext;
            if (!AudioContextClass) return Promise.resolve();

            const ctx = new AudioContextClass();
            const store = useNotificationStore.getState();
            const finalVol = Math.max(0.01, Math.min(1, store.volume * volumeScale));

            const now = ctx.currentTime;
            const masterGain = ctx.createGain();
            masterGain.gain.setValueAtTime(finalVol * 0.35, now);
            masterGain.connect(ctx.destination);

            const notes = own ?? SYNTH_NOTES[synthId];
            appSound.signal(notes ? Math.max(...notes.map(note => note.at + note.len)) : 0.7);
            if (notes) {
                scheduleNotes(ctx, masterGain, notes, now);
                const total = Math.max(...notes.map(note => note.at + note.len)) + 0.2;
                window.setTimeout(() => { void ctx.close().catch(() => {}); }, total * 1000);
            } else if (synthId === 'synth:crystal-bell') {
                // High resonant bell chime
                const osc1 = ctx.createOscillator();
                const osc2 = ctx.createOscillator();
                const gain1 = ctx.createGain();
                const gain2 = ctx.createGain();

                osc1.type = 'sine';
                osc1.frequency.setValueAtTime(880, now);
                osc2.type = 'sine';
                osc2.frequency.setValueAtTime(1760, now);

                gain1.gain.setValueAtTime(0.7, now);
                gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
                gain2.gain.setValueAtTime(0.3, now);
                gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

                osc1.connect(gain1);
                osc2.connect(gain2);
                gain1.connect(masterGain);
                gain2.connect(masterGain);

                osc1.start(now);
                osc2.start(now);
                osc1.stop(now + 0.7);
                osc2.stop(now + 0.7);
            } else if (synthId === 'synth:warning-pulse') {
                // Dual-tone diagnostic warning pulse
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();

                osc.type = 'triangle';
                osc.frequency.setValueAtTime(440, now);
                osc.frequency.setValueAtTime(330, now + 0.12);

                gain.gain.setValueAtTime(0.6, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
                gain.gain.setValueAtTime(0.6, now + 0.12);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

                osc.connect(gain);
                gain.connect(masterGain);

                osc.start(now);
                osc.stop(now + 0.4);
            }

            return Promise.resolve();
        } catch (err) {
            console.warn('[SoundManager] Synth audio error:', err);
            return Promise.resolve();
        }
    }

    /**
     * Plays any sound file or synthesized tone with volume scaling and safe autoplay catch.
     */
    private playSound(soundId: string, volumeScale: number = 1.0): Promise<void> {
        try {
            if (typeof window === 'undefined') return Promise.resolve();

            if (soundId.startsWith('synth:')) {
                return this.playSynth(soundId, volumeScale);
            }

            const audio = this.getAudio(soundId);
            const store = useNotificationStore.getState();

            // Clone or reset to allow rapid sequential triggers
            audio.currentTime = 0;
            audio.volume = Math.max(0, Math.min(1, store.volume * volumeScale));

            const playPromise = audio.play();
            appSound.signal(Number.isFinite(audio.duration) ? audio.duration : 1);
            if (playPromise !== undefined) {
                return playPromise.catch((err) => {
                    // Autoplay blocked by browser before user interaction; ignore silently
                    if (err?.name !== 'NotAllowedError') {
                        console.warn('[SoundManager] Audio play failed:', err);
                    }
                });
            }
            return Promise.resolve();
        } catch (err) {
            console.warn('[SoundManager] Sound playback error:', err);
            return Promise.resolve();
        }
    }

    /**
     * Play message transmission sound (SMS send)
     */
    /** Quiet hours (22:00-07:00) and "background only" stop the event sounds; previews in Settings always play */
    private muted(): boolean {
        const store = useNotificationStore.getState();
        const hour = new Date().getHours();
        if (store.quietHours && (hour >= 22 || hour < 7)) return true;
        if (store.soundsInBackgroundOnly && typeof document !== 'undefined' && !document.hidden && document.hasFocus()) return true;
        return false;
    }

    playSend(): void {
        const store = useNotificationStore.getState();
        if (!store.soundEnabled || !store.soundOnSend || this.muted()) return;
        this.playSound(store.selectedSendSound, 0.85);
    }

    /**
     * Play response / workflow complete chime
     */
    playComplete(): void {
        const store = useNotificationStore.getState();
        if (!store.soundEnabled || !store.soundOnComplete || this.muted()) return;
        this.playSound(store.selectedCompleteSound, 1.0);
    }

    /**
     * Play error / warning alert
     */
    playError(): void {
        const store = useNotificationStore.getState();
        if (!store.soundEnabled || !store.soundOnError || this.muted()) return;
        this.playSound(store.selectedErrorSound, 1.0);
    }

    /**
     * Play a moment of a voice call or of its agents. `preview`: from Settings, so it always plays
     */
    playCall(moment: keyof typeof CALL_NOTES, preview = false): void {
        const store = useNotificationStore.getState();
        if (!preview && (!store.soundEnabled || !store.soundOnCall || this.muted())) return;
        void this.playSynth(moment, CALL_VOLUME, CALL_NOTES[moment]);
    }

    /**
     * An alert of a page, such as a visitor of the website who waits. The App's own switch for sounds, its quiet hours and "background only" count;
     * `urgent` is the one thing that comes through the last two
     */
    playAlert(soundId: string, urgent = false): void {
        if (!useNotificationStore.getState().soundEnabled || (!urgent && this.muted())) return;
        void this.playSound(soundId, 1.0);
    }

    /**
     * Play preview sound in Settings (audition any sound ID)
     */
    playPreview(soundId: string): void {
        this.playSound(soundId, 1.0);
    }

    /**
     * Request desktop notification permission from user
     */
    async requestPermission(): Promise<NotificationPermission | 'unsupported'> {
        if (typeof window === 'undefined' || !('Notification' in window)) {
            return 'unsupported';
        }
        try {
            const permission = await Notification.requestPermission();
            return permission;
        } catch {
            return 'denied';
        }
    }

    /**
     * Check if desktop notification permission is granted
     */
    getPermissionStatus(): NotificationPermission | 'unsupported' {
        if (typeof window === 'undefined' || !('Notification' in window)) {
            return 'unsupported';
        }
        return Notification.permission;
    }

    /** Settings "Send a test": shows a desktop notification now, even while the App is in front */
    async testNotification(): Promise<NotificationPermission | 'unsupported'> {
        if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
        if (Notification.permission !== 'granted') {
            try { await Notification.requestPermission(); } catch { /* reported below */ }
        }
        if (Notification.permission === 'granted') {
            try { new Notification('Cluaiz', { body: 'Notifications are working.', icon: '/logo/logo.png' }); } catch { /* shown as not working */ }
        }
        return Notification.permission;
    }

    /**
     * Dispatch OS / desktop notification when user is in another tab or window is minimized
     */
    notifyBackground(title: string, options?: { body?: string; icon?: string }): void {
        if (typeof window === 'undefined' || !('Notification' in window)) return;
        const store = useNotificationStore.getState();
        if (!store.desktopPush) return;

        // Only when the App is out of sight: another tab, minimised, or another window on top
        if (typeof document !== 'undefined' && !document.hidden && document.hasFocus()) return;

        if (Notification.permission === 'granted') {
            try {
                const n = new Notification(title, {
                    body: options?.body || 'Cluaiz assistant response is ready.',
                    icon: options?.icon || '/logo/logo.png',
                });
                n.onclick = () => {
                    window.focus();
                    n.close();
                };
            } catch (err) {
                console.warn('[SoundManager] Desktop push failed:', err);
            }
        }
    }
}

export const soundManager = new SoundManager();
