import type { ChatCallNote } from '@cluaiz/ui/chat';
import { ApiError } from '../../../api/client/errors';
import { CepError } from '../../../api/client/cep';
import { voiceApi, type VoiceLease, type VoiceOpened, type VoiceSettings } from '../../../api/engine/voice/voice.api';
import { getSpeakerLanguages } from '../../../services/audio/speakerLanguages';
import { getStoredTtsSettings, settingsForTtsModel } from '../../../services/audio/ttsSettings';

/** Why the Engine opened no call. `retry` and `models` as in `callRefusal`; `takeOver`: the user may move their call here. */
export type OpenRefusal = Omit<ChatCallNote, 'action'> & { retry?: boolean; models?: boolean; takeOver?: boolean };

/** The request did not reach the Engine, or its answer was lost: the same request may be sent again. */
export const isTransient = (error: unknown): boolean => error instanceof ApiError && !(error instanceof CepError)
    && (error.status === 0 || error.status >= 500) && error.statusText !== 'CANCELLED';

export const refusalOf = (error: unknown) => (error instanceof CepError ? (error.data ?? {}) : {}) as Record<string, unknown> & { type?: string };

/**
 * The models of the slots and the saved voice. A call has one language: the first one the user speaks (Settings), else
 * the language of the chosen voice, else the language of the App's system.
 */
export function callSettings(models: { chat: string; stt: string; tts: string }): VoiceSettings {
    const speech = settingsForTtsModel(models.tts, getStoredTtsSettings());
    const chosen = speech.selectedLanguage && speech.selectedLanguage !== 'auto' ? speech.selectedLanguage : undefined;
    return { ...models, voice: speech.selectedVoice || 'default',
        language: getSpeakerLanguages()[0] ?? chosen ?? (typeof navigator === 'undefined' ? 'en' : navigator.language || 'en') };
}

const ROLES: Record<string, string> = { stt: 'speech-to-text', chat: 'chat', tts: 'text-to-speech' };
const LANGUAGE = 'Choose another language in Settings, or another speech-to-text model.';

/** The Engine's reason in the user's words. What is not known here is shown as the Engine said it. */
export function openRefusal(error: unknown, settings: VoiceSettings): OpenRefusal {
    const data = refusalOf(error);
    switch (data.type) {
        case 'chat_has_call': return data.own
            ? { title: 'This chat has a call in another window', hint: 'Moving it here ends it there.', takeOver: true }
            : { title: 'Somebody else is in a call in this chat', hint: 'Try again when it has ended.', retry: true };
        case 'voice_limit': return { title: 'You have too many open calls', hint: 'End a call in another chat first.', retry: true };
        case 'voice_busy': return { title: 'The Engine has no room for another call', hint: 'Try again later.', retry: true };
        case 'model_not_found': return { title: `The ${ROLES[String(data.role)] ?? 'chosen'} model is not installed`, hint: 'Install it or choose another one.', models: true };
        case 'unknown_voice': return { title: 'The chosen voice is not there', hint: `${settings.tts} has no voice "${settings.voice}". Choose one in Settings.`, retry: true };
        case 'unsupported_language': return { title: `${settings.stt} does not know "${settings.language}"`, hint: LANGUAGE, models: true };
        case 'script_required': return { title: `"${settings.language}" is written in several scripts`, hint: LANGUAGE, retry: true };
        case 'other_model': return { title: 'A background task uses another chat model', hint: `Choose ${data.model ? String(data.model) : 'its model'} for the call, or wait until it ends.`, retry: true };
        case 'forbidden': return { title: 'This sign-in may not make calls', hint: 'Its key needs voice, chat, sessions and audio.', failed: true };
        default: return { title: 'The call could not be opened', hint: error instanceof Error ? error.message : undefined, failed: true, retry: true };
    }
}

/**
 * The page was closed in this call. Kept over a reload; a duplicated window gets a copy, so it is not there while a call
 * runs. With the call's own lease the reloaded page can end exactly this call, and no other one.
 */
const MARK = 'cluaiz_open_call';
export const openMark = {
    set: (chatId: string, lease: VoiceLease) => { try { sessionStorage.setItem(MARK, JSON.stringify({ chatId, lease })); } catch { /* blocked storage: the reloaded page asks before it takes the call over */ } },
    clear: () => { try { sessionStorage.removeItem(MARK); } catch { /* as above */ } },
    lease: (chatId: string): VoiceLease | null => {
        try { const mark = JSON.parse(sessionStorage.getItem(MARK) ?? 'null'); return mark?.chatId === chatId ? mark.lease : null; } catch { return null; }
    },
};

/**
 * Opens a call. A lost answer is asked for again with the same `request_id`, which returns the same call. An open call
 * of this user on the chat is taken over only when the user says so. The call this window had before a reload is ended
 * first, in case the closing page could not do it.
 */
export async function openCall(chat: { id: string; projectId?: string }, settings: VoiceSettings, takeOver = false): Promise<VoiceOpened> {
    const start = async (take_over: boolean) => {
        const request = { request_id: crypto.randomUUID(), session_id: chat.id, ...(chat.projectId ? { project_id: chat.projectId } : {}), settings, ...(take_over ? { take_over } : {}) };
        try { return await voiceApi.start(request); }
        catch (error) { if (!isTransient(error)) throw error; return voiceApi.start(request); }
    };
    try { return await start(takeOver); }
    catch (error) {
        const data = refusalOf(error);
        const before = openMark.lease(chat.id);
        if (takeOver || data.type !== 'chat_has_call' || !data.own || !before) throw error;
        await voiceApi.end(before).catch(() => { /* it is over already: the open call is another window's, and the user is asked */ });
        return start(false);
    }
}
