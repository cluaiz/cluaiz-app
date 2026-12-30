import type { ChatCallNote } from '@cluaiz/ui/chat';

/** What a call needs, from the App's stores: the models chosen in Settings. The chat model may run in the cloud, the speech models may not. */
export interface CallSetup {
    privateChat: boolean;
    /** The model the chat uses, installed or in the cloud. */
    chatModel?: string | null;
    sttModel?: string | null;
    ttsModel?: string | null;
    isCloud(model: string): boolean;
    /** How to answer in this call and what it is about, in place of the Engine's own style. At most 2,048 characters. It is not written to the chat. */
    instruction?(): string;
}

export interface CallChecks {
    engineHasCalls(): Promise<boolean>;
    /** Opens the microphone and closes it again; throws as getUserMedia does. */
    openMicrophone(): Promise<void>;
}

/** A model of a call: the one chosen in Settings, else an installed one, as the Engine does for a message and for dictation. */
export const callModel = (chosen?: string | null, installed?: string[]) => chosen || installed?.[0];

/** Why a call cannot start. `retry`: trying again can help; `models`: the models screen helps. */
export type CallRefusal = Omit<ChatCallNote, 'action'> & { retry?: boolean; models?: boolean };

export function microphoneRefusal(error: unknown): CallRefusal {
    const name = (error as { name?: string } | null)?.name;
    if (name === 'NotAllowedError' || name === 'SecurityError') return { title: 'Microphone is blocked', hint: 'Allow it in the privacy settings of your system or browser.', failed: true, retry: true };
    if (name === 'NotFoundError') return { title: 'No microphone found', hint: 'Connect one and try again.', failed: true, retry: true };
    return { title: 'The microphone cannot be opened', hint: 'Another program may be using it.', failed: true, retry: true };
}

/**
 * Checks in the order that saves the user a second refusal: what no setting can change first (private chat, the
 * Engine), then the models, then the microphone, which is opened only when everything else is there. Null: nothing is missing.
 */
export async function callRefusal(setup: CallSetup, checks: CallChecks): Promise<CallRefusal | null> {
    if (setup.privateChat) return { title: 'No calls in a private chat', hint: 'A call is saved in its chat. Start a normal chat to talk.' };
    try {
        if (!await checks.engineHasCalls()) return { title: 'Calls need a newer Engine', hint: 'The connected Engine offers no voice calls.' };
    } catch (error) {
        return { title: 'The Engine could not be asked about calls', hint: error instanceof Error ? error.message : undefined, failed: true, retry: true };
    }
    if (!setup.chatModel) return { title: 'No chat model is chosen', hint: 'Choose the model that answers in the call.', models: true };
    const installed = (model?: string | null) => Boolean(model) && !setup.isCloud(model!);
    const missing = [!installed(setup.sttModel) && 'speech-to-text', !installed(setup.ttsModel) && 'text-to-speech'].filter(Boolean);
    if (missing.length) return { title: 'Calls need speech models', hint: `A call needs an installed ${missing.join(' and ')} model.`, models: true };
    try { await checks.openMicrophone(); }
    catch (error) { return microphoneRefusal(error); }
    return null;
}
