import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from '@cluaiz/ui/feedback';
import type { ChatWindowModels } from '@cluaiz/ui/chat';
import { providerChatModels, useProvidersStore } from '../../../store/cloud/useProvidersStore';
import { useModelCatalogueStore } from '../../extensions/modelCatalogueStore';
import { useEngineStore } from '../../../store/engine/useEngineStore';
import { useConnectionStore } from '../../../store/engine/useConnectionStore';
import { errorMessage } from '../../../api/client/errors';
import { modelsApi } from '../../../api/engine/models/models.api';
import { systemApi } from '../../../api/engine/system/system.api';
import { useChatModels } from './useChatModels';
import { useModelLogos } from '../components/ChatModelLogo';
import { formatModelName, openToolkitSection } from '../components/chatInputHelpers';

const LOADED_EVERY_MS = 4000;

/** The model loaded in memory now (`system.ps`), read every 4 s while the window is visible. */
function useLoadedModel() {
    const connection = useConnectionStore(state => `${state.protocol}:${state.getBaseUrl()}`);
    const [loaded, setLoaded] = useState<string | null>(null);
    const working = useRef(false);
    const refresh = useCallback(async (isCurrent: () => boolean = () => true) => {
        try {
            const ps = await systemApi.getProcesses();
            if (isCurrent()) setLoaded(ps.active_processes?.[0]?.model_id ?? null);
        } catch {
            if (isCurrent()) setLoaded(null); // Engine offline or unreadable: nothing to eject
        }
    }, []);
    useEffect(() => {
        let stopped = false, timer: ReturnType<typeof setTimeout> | undefined;
        const tick = async () => {
            if (document.visibilityState === 'visible' && !working.current) await refresh(() => !stopped);
            if (!stopped) timer = setTimeout(() => void tick(), LOADED_EVERY_MS);
        };
        void tick();
        return () => { stopped = true; clearTimeout(timer); };
    }, [connection, refresh]);
    // Eject (like `ollama stop`); the Engine's own error text is shown on failure
    const unload = async (model: string) => {
        working.current = true;
        try {
            const result = await modelsApi.unloadModel(model);
            if (result.busy.length) toast.error(`${model} is in use by a running request and stayed loaded. Try again when it ends.`);
            else toast.success(`Unloaded ${model}`);
        } catch (failure) {
            toast.error(errorMessage(failure));
        } finally {
            working.current = false;
            await refresh();
        }
    };
    return { loaded, unload };
}

/**
 * The data the SDK ChatWindow's header needs from the App: the local and cloud models with their logos, picking
 * one, the loaded model and Unload. It draws nothing itself.
 */
export function useChatHeaderProps() {
    const chatModels = useChatModels();
    const logos = useModelLogos();
    const permissions = useEngineStore(s => s.permissions);
    const initEngineSettings = useEngineStore(s => s.initEngineSettings);
    const fetchStatus = useEngineStore(s => s.fetchStatus);
    useEffect(() => { if (fetchStatus === 'idle') initEngineSettings(); }, [fetchStatus, initEngineSettings]);
    const providers = useProvidersStore(state => state.providers);
    const catalogue = useProvidersStore(state => state.catalogue);
    const chosenCloud = useProvidersStore(state => state.chatModel);
    const cloudModels = providerChatModels(providers, catalogue);
    const activeCloud = cloudModels.find(m => m.model === chosenCloud);
    const connectionKey = useConnectionStore(state => state.getBaseUrl());
    useEffect(() => { void useProvidersStore.getState().refresh(); }, [connectionKey]);
    const localId = permissions?.chat_models?.text || '';
    const localOptions = chatModels.models.map(entry => ({ id: entry.id, label: formatModelName(entry.id).fullName, entry }));
    const local = localOptions.find(m => m.id === localId);
    const currentModel = activeCloud
        ? { id: activeCloud.model, fullName: activeCloud.model, shortName: activeCloud.metadata?.name || activeCloud.id, isCloud: true }
        : local ? { id: local.id, fullName: local.label, shortName: local.label, isCloud: false }
            : { id: '', fullName: chatModels.error || 'Select a chat model', isCloud: false,
                shortName: chatModels.loading ? 'Loading models…' : chatModels.error ? 'Models unavailable' : 'Select model' };
    const loadedModel = useLoadedModel();

    const models: ChatWindowModels = {
        currentModel,
        currentLogo: currentModel.isCloud ? logos.cloud(currentModel.id, activeCloud?.provider ?? '') : logos.local(local?.entry),
        local: localOptions,
        cloud: cloudModels.map(model => ({ model: model.model, id: model.id, provider: model.provider })),
        logos,
        selecting: chatModels.selecting,
        loading: chatModels.loading,
        error: chatModels.error,
        onRetry: chatModels.retry,
        onPick: async (id, place) => {
            if (place === 'cloud') { useProvidersStore.getState().setChatModel(id); return; }
            try {
                useProvidersStore.getState().setChatModel(null);
                await chatModels.select(id);
            } catch (e) {
                toast.error(e instanceof Error ? e.message : 'Failed to select model');
            }
        },
        // Toolkit → AI Models, on the local catalogue (install) or the cloud providers (add a key)
        onOpenModelsPage: place => {
            useModelCatalogueStore.getState().setPlace(place); useModelCatalogueStore.getState().setListing('browse');
            openToolkitSection('models');
        },
    };
    return {
        models,
        loadedModel: loadedModel.loaded,
        onUnloadModel: loadedModel.unload,
        // Opening the list reads both lists again, so a model installed or a provider added a moment ago is there
        onModelMenuOpen: () => { void useProvidersStore.getState().refresh(); chatModels.reload(); },
    };
}
