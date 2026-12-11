import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { providersApi, type ModelProvider } from '../../api/engine/providers';
import { documentedProviderModel, providerCatalogue, type CloudProvider } from '../../api/catalogue/providers';
import { errorMessage } from '../../api/client/errors';
import { onToolkitHistory, setToolkitParams, toolkitParam } from '../../features/extensions/toolkitNavigation';

interface ProvidersState {
    providers: ModelProvider[];
    catalogue: CloudProvider[];
    loading: boolean;
    error: string | null;
    /** The provider open in the Toolkit's content pane; `NEW_PROVIDER` opens the add form */
    selected: string | null;
    /**
     * A provider's chat model chosen for chats (`<provider>/<model>`), sent as the request's model.
     * The Engine's saved chat slot holds installed models only, so this choice is kept by the App.
     */
    chatModel: string | null;
    refresh: () => Promise<void>;
    /** Opens a provider (and one of its models) in the content pane, recorded in the URL */
    select: (name: string | null, model?: string) => void;
    setChatModel: (model: string | null) => void;
}

export const NEW_PROVIDER = '\u0000new';
let reads = 0;
/** The open provider lives in the URL: provider=<name>, or provider=new for the custom form */
const selectedFromUrl = () => { const value = toolkitParam('provider'); return value === 'new' ? NEW_PROVIDER : value || null; };

/** The Engine's model providers; the Engine's providers.json is the only source of providers and keys. */
export const useProvidersStore = create<ProvidersState>()(persist((set) => ({
    providers: [],
    catalogue: [],
    loading: false,
    error: null,
    selected: selectedFromUrl(),
    chatModel: null,
    refresh: async () => {
        const read = ++reads;
        set({ loading: true, error: null });
        try {
            const providers = await providersApi.list();
            if (read !== reads) return;
            set({ providers, loading: false });
            if (providers.some(provider => provider.models.some(model => !model.kind || model.metadata?.inputs === undefined || model.metadata?.docs === undefined))) {
                void providerCatalogue.list().then(result => {
                    if (read === reads) set({ catalogue: result.data });
                }).catch(() => { /* Untyped entries stay out of the chat picker. */ });
            }
        } catch (failure) {
            if (read === reads) set({ error: errorMessage(failure), loading: false });
        }
    },
    select: (selected, model) => {
        setToolkitParams({ provider: selected === NEW_PROVIDER ? 'new' : selected, model: model ?? null });
        set({ selected });
    },
    setChatModel: (chatModel) => set({ chatModel }),
}), { name: 'cluaiz-provider-chat-model', partialize: state => ({ chatModel: state.chatModel }) }));

/** A chat model name that belongs to a saved provider (`<provider>/<model>`). */
export const isProviderModel = (id: string | null | undefined, providers: ModelProvider[]) =>
    Boolean(id && providers.some(item => id.startsWith(`${item.name}/`)));

/**
 * A provider's models of one kind (`chat`, `embedding`, `tts`, `stt`). Only the saved kind or an exact
 * catalogue match can identify it.
 */
export const providerModelsOfKind = (providers: ModelProvider[], catalogue: CloudProvider[], kind: string) =>
    providers.flatMap(provider => {
        const endpoint = provider.base_url.replace(/\/+$/, '');
        const known = catalogue.find(entry => entry.id === provider.name && entry.api === endpoint);
        return provider.models.flatMap(model => {
            const published = known?.models.find(entry => entry.id === model.id);
            const official = documentedProviderModel(provider.name, endpoint, model.id);
            if ((model.kind ?? official?.kind ?? published?.kind) !== kind) return [];
            return [{ ...model, provider: provider.name, metadata: { ...published, ...official, ...model.metadata } }];
        });
    });

export const providerChatModels = (providers: ModelProvider[], catalogue: CloudProvider[]) =>
    providerModelsOfKind(providers, catalogue, 'chat');

/** The model a chat request runs on: the chosen provider model while it is still listed, else the Engine's chat model. */
export function chatRequestModel(engineModel: string | null | undefined): string | undefined {
    const { chatModel, providers, catalogue } = useProvidersStore.getState();
    const listed = chatModel && providerChatModels(providers, catalogue).some(model => model.model === chatModel);
    return (listed ? chatModel : engineModel) || undefined;
}

onToolkitHistory(() => useProvidersStore.setState({ selected: selectedFromUrl() }));
