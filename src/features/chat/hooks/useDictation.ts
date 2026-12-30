import { audioApi } from '../../../api/engine/audio/audio.api';
import { getSpeakerLanguages } from '../../../services/audio/speakerLanguages';

import { useDictation as useChatDictation, type MicMode, type DictationCallbacks } from '@cluaiz/ui/chat';

export type { MicMode, DictationCallbacks } from '@cluaiz/ui/chat';

export function useDictation(mode: MicMode, callbacks: DictationCallbacks) {
    return useChatDictation(mode, callbacks, async (file, signal) => {
        const languages = getSpeakerLanguages();
        const response = await audioApi.transcriptions({ file, stream: false, ...(languages.length === 1 ? { language: languages[0] } : languages.length ? { languages } : {}) }, signal);
        return response?.text || '';
    });
}
