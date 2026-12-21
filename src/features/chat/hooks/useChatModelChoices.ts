import { useEffect } from 'react';
import { providerChatModels, useProvidersStore } from '../../../store/cloud/useProvidersStore';
import { useConnectionStore } from '../../../store/engine/useConnectionStore';
import { formatModelName } from '../components/chatInputHelpers';
import type { PickerCloudModel, PickerLocalModel } from '../components/ModelPickerList';
import { useChatModels } from './useChatModels';

/**
 * The chat models a form can choose from, as the chat picker lists them: the installed chat models and the cloud
 * providers' chat models (`<provider>/<model>`). It reads the same sources as the chat header, so a model installed or
 * a provider added shows here too. Choosing one changes nothing in the chat: the form keeps the value.
 */
export function useChatModelChoices(): { local: PickerLocalModel[]; cloud: PickerCloudModel[]; loading: boolean; error: string | null } {
    const chatModels = useChatModels();
    const providers = useProvidersStore(state => state.providers);
    const catalogue = useProvidersStore(state => state.catalogue);
    const connection = useConnectionStore(state => state.getBaseUrl());
    useEffect(() => { void useProvidersStore.getState().refresh(); }, [connection]);
    return {
        local: chatModels.models.map(entry => ({ id: entry.id, label: formatModelName(entry.id).fullName, entry })),
        cloud: providerChatModels(providers, catalogue).map(model => ({ model: model.model, id: model.id, provider: model.provider })),
        loading: chatModels.loading,
        error: chatModels.error,
    };
}
