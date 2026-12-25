import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** A limit of the user's own for a screen recording, in seconds. Without one the chosen model alone decides. */
export const CLIP_SECONDS = [10, 15, 30, 60];

interface ClipSetting {
    longest: number | null;
    setLongest(seconds: number | null): void;
    /** As it was left the last time, also when it was switched during a recording. */
    microphone: boolean;
    setMicrophone(on: boolean): void;
}

export const useClipSetting = create<ClipSetting>()(persist(
    set => ({ longest: null, setLongest: longest => set({ longest }), microphone: true, setMicrophone: microphone => set({ microphone }) }),
    { name: 'cluaiz-screen-recording' },
));
