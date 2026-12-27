import { modelsApi } from '../../api/engine/models/models.api';
import type { ModelRegistryEntry } from '../../api/engine/models/models.types';
import { pushViewRoute } from '../../core/router';
import { useLayoutStore } from '../../store/ui/useLayoutStore';

/** Selects an installed model for chat and opens the chat */
export async function chatWithModel(entry: ModelRegistryEntry) {
    try {
        await modelsApi.selectChatModel(entry);
        useLayoutStore.getState().setActiveView('chat');
        pushViewRoute('chat');
    } catch { /* the chat picker shows the Engine's answer */ }
}
