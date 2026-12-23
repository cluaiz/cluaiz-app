import type { ChatCallNote } from '@cluaiz/ui/chat';

/** What a call needs, from the App's stores. Slots hold the Engine's chosen models; a cloud model cannot be in a call. */
export interface CallSetup {
    privateChat: boolean;
    chatModel?: string | null;
    /** Name of the chosen cloud chat model, when the chat uses one. */
    cloudChatModel?: string | null;
    sttModel?: string | null;
    ttsModel?: string | null;
    isCloud(model: string): boolean;
}

export interface CallChecks {
    engineHasCalls(): Promise<boolean>;
    /** Opens the microphone and closes it again; throws as getUserMedia does. */
    openMicrophone(): Promise<void>;
}

/** Why a call cannot start. `retry`: trying again can help; `models`: the models screen helps. */
export type CallRefusal = Omit<ChatCallNote, 'action'> & { retry?: boolean; models?: boolean };

function microphoneRefusal(error: unknown): CallRefusal {
    const name = (error as { name?: string } | null)?.name;
    if (name === 'NotAllowedError' || name === 'SecurityError') return { title: 'Microphone is blocked', hint: 'Allow it in the privacy settings of your system or browser.', failed: true, retry: true };
    if (name === 'NotFoundError') return { title: 'No microphone found', hint: 'Connect one and try again.', failed: true, retry: true };
    return { title: 'The microphone cannot be opened', hint: 'Another program may be using it.', failed: true, retry: true };
}

/**
 * Checks in the order that saves the user a second refusal: what no setting can change first (private chat, the
 * Engine), then the models, then the microphone, which is opened only when everything else is there.
 */
export async function callRefusal(setup: CallSetup, checks: CallChecks): Promise<CallRefusal> {
    if (setup.privateChat) return { title: 'No calls in a private chat', hint: 'A call is saved in its chat. Start a normal chat to talk.' };
    try {
        if (!await checks.engineHasCalls()) return { title: 'Calls need a newer Engine', hint: 'The connected Engine offers no voice calls.' };
    } catch (error) {
        return { title: 'The Engine could not be asked about calls', hint: error instanceof Error ? error.message : undefined, failed: true, retry: true };
    }
    if (setup.cloudChatModel) return { title: 'Calls need an installed chat model', hint: `${setup.cloudChatModel} runs in the cloud.`, models: true };
    if (!setup.chatModel) return { title: 'Calls need an installed chat model', hint: 'No chat model is chosen.', models: true };
    const installed = (model?: string | null) => Boolean(model) && !setup.isCloud(model!);
    const missing = [!installed(setup.sttModel) && 'speech-to-text', !installed(setup.ttsModel) && 'text-to-speech'].filter(Boolean);
    if (missing.length) return { title: 'Calls need speech models', hint: `Choose an installed ${missing.join(' and ')} model in Settings.`, models: true };
    try { await checks.openMicrophone(); }
    catch (error) { return microphoneRefusal(error); }
    return { title: 'This App cannot open calls yet', hint: 'The connected Engine can.' };
}
