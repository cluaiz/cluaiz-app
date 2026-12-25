import { systemApi } from '../../../api/engine/system/system.api';
import type { ChatMessage } from '../../../store/chat/types';
import { providerChatModels, useProvidersStore } from '../../../store/cloud/useProvidersStore';
import { clipFacts } from '../capture/clipPlan';
import { hasSound, type ChatContextOptions } from './chatRequest';
import { cloudInputs } from './cloudAttachments';

/** Whether a model takes sound: a connection must list it, an installed model's plan must say so. Not known means no. */
async function takesSound(model: string | undefined): Promise<boolean> {
    if (!model) return false;
    const { providers, catalogue } = useProvidersStore.getState();
    const cloud = providerChatModels(providers, catalogue).find(item => item.model === model);
    if (cloud) return Boolean(cloud.metadata && cloudInputs(cloud.metadata)?.includes('audio'));
    return systemApi.planExecution({ model }).then(plan => clipFacts(plan).sound, () => false);
}

/**
 * For a chat with sound that another model answers now: the Engine refuses the whole request when an old message has
 * sound the model does not take. `sending` is the message that is sent now; its form was chosen for this model already,
 * and an upload the model does not take must be refused, not dropped without a word. A chat without sound asks nothing.
 */
export async function soundOptions(messages: ChatMessage[], model: string | undefined, sending?: string): Promise<Pick<ChatContextOptions, 'withoutSound'>> {
    if (!messages.some(message => message.id !== sending && hasSound(message)) || await takesSound(model)) return {};
    return { withoutSound: { except: sending } };
}
