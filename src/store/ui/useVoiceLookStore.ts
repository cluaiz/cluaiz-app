import { create } from 'zustand';
import { voiceLook, type ChatVoiceLook } from '@cluaiz/ui/chat';

const STORAGE_KEY = 'cluaiz_voice_look';

const saved = (): ChatVoiceLook => {
    try { return voiceLook(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')); } catch { return voiceLook(null); }
};

interface VoiceLookState {
    /** How the voice of a call looks, the same in every chat. */
    look: ChatVoiceLook;
    setLook(look: ChatVoiceLook): void;
}

/** The look of the voice, kept on this computer. */
export const useVoiceLookStore = create<VoiceLookState>()(set => ({
    look: saved(),
    setLook: look => {
        set({ look });
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(look)); } catch { /* it stays for this window */ }
    },
}));
